<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Auth, Profile, Directory & History API Endpoints
 * Hardened against brute-force login, timing-based user enumeration, session fixation,
 * role spoofing, default POPIA consent, and cross-role data leakage.
 */

function sisonke_store_avatar(mixed $raw, int $userId): string
{
    $value = trim((string) $raw);
    if ($value === '') {
        return '';
    }
    if (preg_match('#^data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\r\n]+)$#i', $value, $m) !== 1) {
        json_response(['ok' => false, 'error' => 'Please upload a PNG, JPEG, or WEBP profile image.'], 422);
    }
    $binary = base64_decode(str_replace(["\r", "\n"], '', $m[2]), true);
    if ($binary === false || strlen($binary) > 2 * 1024 * 1024) {
        json_response(['ok' => false, 'error' => 'Profile image must be 2 MB or smaller.'], 422);
    }
    $info = @getimagesizefromstring($binary);
    if (!$info || empty($info['mime']) || !in_array(strtolower($info['mime']), ['image/png', 'image/jpeg', 'image/webp'], true)) {
        json_response(['ok' => false, 'error' => 'The uploaded file is not a valid image.'], 422);
    }
    $dir = SISONKE_ROOT . '/storage/uploads/profile';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_response(['ok' => false, 'error' => 'Profile image storage is unavailable.'], 503);
    }
    $ext = in_array(strtolower($m[1]), ['jpeg', 'jpg'], true) ? 'jpg' : strtolower($m[1]);
    $name = sprintf('user-%d-%s.%s', $userId, bin2hex(random_bytes(8)), $ext);
    if (@file_put_contents($dir . '/' . $name, $binary, LOCK_EX) === false) {
        json_response(['ok' => false, 'error' => 'Profile image could not be saved.'], 503);
    }
    return '/storage/uploads/profile/' . $name;
}

function api_handle_auth(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/auth/me') {
        $user = sisonke_current_user();
        $formatted = $user ? api_user_for_self($user) : null;
        $role = $formatted ? $formatted['role'] : 'community_member';
        json_response([
            'ok' => true,
            'authenticated' => $formatted !== null,
            'user' => $formatted,
            'permissions' => $formatted ? sisonke_role_permissions($role) : [],
            'allowedViews' => $formatted ? sisonke_allowed_views($role) : ['overview'],
            'switchableRoles' => $formatted ? api_switchable_roles($role) : [],
            'roleLabels' => api_role_labels_map(),
            'csrfToken' => sisonke_csrf_token(),
            'mapsApiKey' => env_val('GOOGLE_MAPS_API_KEY'),
            'demoMode' => env_bool('DEMO_MODE', true),
            'demoCustomPassword' => (static function (): bool {
                $p = env_val('DEMO_SEED_PASSWORD', env_val('DEMO_PASSWORD'));
                return $p !== '' && $p !== 'Machete@15';
            })(),
        ]);
    }

    if ($method === 'POST' && $path === '/auth/login') {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $ip = sisonke_client_ip();

        if ($email === '' || $password === '') {
            json_response(['ok' => false, 'error' => 'Email and password are required.'], 400);
        }

        $pdo = sisonke_pdo();
        $db = SisonkeStore::read();

        if (sisonke_login_too_many_attempts($pdo, $db, $email, $ip)) {
            json_response([
                'ok' => false,
                'error' => 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.',
            ], 429);
        }

        $found = sisonke_find_user_by_email($db, $email);
        if (!$found) {
            // Equalize timing so attackers cannot enumerate registered emails
            sisonke_dummy_password_verify($password);
            SisonkeStore::update(static function (array &$d) use ($pdo, $email, $ip): void {
                sisonke_login_record_failure($pdo, $d, $email, $ip);
            });
            json_response(['ok' => false, 'error' => 'Invalid email or password.'], 401);
        }

        $storedHash = (string) ($found['passwordHash'] ?? '');
        if (!sisonke_verify_password($password, $storedHash)) {
            SisonkeStore::update(static function (array &$d) use ($pdo, $email, $ip): void {
                sisonke_login_record_failure($pdo, $d, $email, $ip);
            });
            json_response(['ok' => false, 'error' => 'Invalid email or password.'], 401);
        }

        if (($found['status'] ?? 'active') === 'suspended') {
            json_response([
                'ok' => false,
                'error' => 'Account suspended. Use Account Appeal to request review.',
                'suspended' => true,
            ], 403);
        }

        // Clear failed login attempts & transparently rehash password if cost/algorithm upgraded
        $needsRehash = sisonke_password_needs_rehash($storedHash);
        SisonkeStore::update(static function (array &$d) use ($pdo, $found, $email, $password, $needsRehash): void {
            sisonke_login_clear_attempts($pdo, $d, $email);
            if ($needsRehash) {
                foreach ($d['users'] as &$u) {
                    if ((int) ($u['id'] ?? 0) === (int) ($found['id'] ?? 0)) {
                        $u['passwordHash'] = sisonke_hash_password($password);
                        break;
                    }
                }
            }
            sisonke_append_audit($d, $found, 'USER_LOGIN', 'auth', $found['id'] ?? null, 'Signed in successfully.');
        });

        // Rotate session ID to prevent session fixation
        sisonke_login_user_record($found);
        $formatted = api_user_for_self($found);
        $role = $formatted['role'];
        json_response([
            'ok' => true,
            'user' => $formatted,
            'permissions' => sisonke_role_permissions($role),
            'allowedViews' => sisonke_allowed_views($role),
            'switchableRoles' => api_switchable_roles($role),
            'csrfToken' => sisonke_csrf_token(),
            'portalUrl' => app_url(SISONKE_ROLES[$role]['portal'] ?? '/'),
        ]);
    }

    if ($method === 'POST' && $path === '/auth/register') {
        $fullName = sisonke_clean_text($body['fullName'] ?? ($body['full_name'] ?? ($body['name'] ?? '')), 140);
        if ($fullName === '' && (!empty($body['first_name']) || !empty($body['surname']))) {
            $fullName = trim(implode(' ', array_filter([
                sisonke_clean_text($body['first_name'] ?? '', 60),
                sisonke_clean_text($body['middle_name'] ?? '', 60),
                sisonke_clean_text($body['surname'] ?? '', 60),
            ])));
        }
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $role = normalize_role_slug((string) ($body['role'] ?? ($body['role_slug'] ?? ($body['account_type'] ?? 'community_member'))));
        // Never trust client-supplied admin role
        if ($role === 'platform_admin') {
            $role = 'community_member';
        }
        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            json_response(['ok' => false, 'error' => 'Provide full name, valid email, and a password of at least 8 characters.'], 400);
        }

        // Strict POPIA consent — NEVER default to true
        $rawConsent = $body['popiaConsent'] ?? ($body['popia_consent'] ?? false);
        $hasConsent = $rawConsent === true || $rawConsent === 1 || $rawConsent === '1' || $rawConsent === 'true' || $rawConsent === 'on';
        if (!$hasConsent) {
            json_response(['ok' => false, 'error' => 'Explicit POPIA consent is required to create an account.'], 400);
        }

        $consentAt = now_iso();
        $policyVersion = SISONKE_POPIA_POLICY_VERSION;

        $created = SisonkeStore::update(static function (array &$db) use ($body, $fullName, $email, $password, $role, $consentAt, $policyVersion): ?array {
            if (sisonke_find_user_by_email($db, $email) !== null) {
                return null;
            }
            $skills = is_array($body['skills'] ?? null) ? array_values($body['skills']) : [];
            $interests = is_array($body['interests'] ?? null) ? array_values($body['interests']) : [];
            $user = [
                'id' => SisonkeStore::nextId($db['users']),
                'fullName' => $fullName,
                'displayName' => sisonke_clean_text($body['display_name'] ?? $fullName, 140),
                'email' => $email,
                'passwordHash' => sisonke_hash_password($password),
                'role' => $role,
                'country' => sisonke_clean_text($body['country'] ?? ($body['country_name'] ?? 'South Africa'), 80),
                'province' => sisonke_clean_text($body['province'] ?? ($body['province_name'] ?? 'Gauteng'), 80),
                'city' => sisonke_clean_text($body['city'] ?? ($body['district_name'] ?? ''), 80),
                'district' => sisonke_clean_text($body['district_name'] ?? ($body['city'] ?? ''), 80),
                'ward' => sisonke_clean_text($body['ward'] ?? ($body['ward_name'] ?? 'Ward 1'), 80),
                'township' => sisonke_clean_text($body['township'] ?? ($body['township_name'] ?? ''), 80),
                'village' => sisonke_clean_text($body['village_name'] ?? '', 80),
                'phone' => sisonke_clean_text($body['phone'] ?? '', 40),
                'ageBand' => sisonke_clean_text($body['age_band'] ?? '21-35', 20),
                'lat' => (float) ($body['lat'] ?? ($body['latitude'] ?? -26.2041)),
                'lng' => (float) ($body['lng'] ?? ($body['longitude'] ?? 28.0473)),
                'avatarUrl' => sisonke_store_avatar($body['avatar_url'] ?? '', SisonkeStore::nextId($db['users'])),
                'verified' => false,
                'verificationStatus' => 'pending_review',
                'status' => 'active',
                'biography' => sisonke_clean_text($body['biography'] ?? ($body['bio'] ?? ''), 1000),
                'organisation' => sisonke_clean_text($body['organisation'] ?? ($body['organisation_name'] ?? ''), 140),
                'skills' => $skills,
                'interests' => $interests,
                'popiaConsent' => true,
                'popiaConsentAt' => $consentAt,
                'popiaPolicyVersion' => $policyVersion,
                'createdAt' => $consentAt,
            ];
            if (!empty($body['idNumber']) || !empty($body['id_number'])) {
                $user['idHash'] = sisonke_hash_id((string) ($body['idNumber'] ?? $body['id_number']));
            }
            $db['users'][] = $user;
            $householdInput = is_array($body['household'] ?? null) ? $body['household'] : [];
            if ($householdInput !== []) {
                $supportNeed = strtolower(trim((string) ($householdInput['support_needs'] ?? 'prefer_not_to_say')));
                if (!in_array($supportNeed, ['food', 'clothing', 'other', 'prefer_not_to_say'], true)) {
                    $supportNeed = 'prefer_not_to_say';
                }
                $db['households'][(string) $user['id']] = [
                    'householdSize' => max(1, min(30, (int) ($householdInput['household_size'] ?? 1))),
                    'adultsCount' => max(1, min(20, (int) ($householdInput['adults_count'] ?? 1))),
                    'childrenCount' => max(0, min(20, (int) ($householdInput['children_count'] ?? 0))),
                    'unemployedMembers' => max(0, min(20, (int) ($householdInput['unemployed_members'] ?? 0))),
                    'studentsInHousehold' => max(0, min(20, (int) ($householdInput['students_in_household'] ?? 0))),
                    'supportNeeds' => $supportNeed,
                    'needs_food_assistance' => $supportNeed === 'food' ? true : ($supportNeed === 'prefer_not_to_say' ? null : false),
                    'children' => [],
                    'releaseRequests' => [],
                ];
            }
            sisonke_append_audit($db, $user, 'USER_REGISTERED', 'user', $user['id'], "Registered {$role} (POPIA v{$policyVersion})");
            return $user;
        });

        if ($created === null) {
            json_response(['ok' => false, 'error' => 'An account with this email already exists.'], 409);
        }
        sisonke_login_user_record($created);
        $formatted = api_user_for_self($created);
        json_response([
            'ok' => true,
            'user' => $formatted,
            'permissions' => sisonke_role_permissions($formatted['role']),
            'allowedViews' => sisonke_allowed_views($formatted['role']),
            'switchableRoles' => api_switchable_roles($formatted['role']),
            'csrfToken' => sisonke_csrf_token(),
        ], 201);
    }

    if ($method === 'POST' && $path === '/auth/logout') {
        sisonke_logout_current_user();
        sisonke_start_session();
        json_response(['ok' => true, 'csrfToken' => sisonke_csrf_token()]);
    }

    if ($method === 'POST' && $path === '/account/appeal') {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $reason = sisonke_clean_text($body['reason'] ?? '', 1500);
        if ($email === '' || $reason === '') {
            json_response(['ok' => false, 'error' => 'Email and appeal reason are required.'], 400);
        }
        $appeal = SisonkeStore::update(static function (array &$db) use ($email, $reason): array {
            if (!isset($db['appeals']) || !is_array($db['appeals'])) {
                $db['appeals'] = [];
            }
            $id = SisonkeStore::nextId($db['appeals']);
            $item = [
                'id' => $id,
                'reference' => sprintf('APL-%s-%03d', gmdate('Y'), $id),
                'requestReference' => 'ACCOUNT-APPEAL',
                'userId' => null,
                'email' => $email,
                'appealType' => 'account_reinstatement',
                'reason' => $reason,
                'status' => 'pending_review',
                'adminResponse' => null,
                'createdAt' => now_iso(),
            ];
            $db['appeals'][] = $item;
            return $item;
        });
        json_response(['ok' => true, 'appeal' => $appeal], 201);
    }

    if (in_array($method, ['PUT', 'PATCH'], true) && $path === '/profile') {
        $user = sisonke_require_api_user();
        $updated = SisonkeStore::update(static function (array &$db) use ($user, $body): ?array {
            foreach ($db['users'] as &$u) {
                if ((int) ($u['id'] ?? 0) !== (int) $user['id']) {
                    continue;
                }
                $fieldMap = [
                    'fullName' => ['fullName', 'full_name', 'name'],
                    'displayName' => ['display_name', 'displayName'],
                    'country' => ['country', 'country_name', 'country_manual'],
                    'province' => ['province', 'province_name'],
                    'city' => ['city'],
                    'district' => ['district', 'district_name'],
                    'ward' => ['ward', 'ward_name', 'community_or_ward'],
                    'township' => ['township', 'township_name'],
                    'village' => ['village', 'village_name'],
                    'phone' => ['phone'],
                    'biography' => ['biography', 'bio'],
                    'organisation' => ['organisation', 'organisation_name', 'organisation_affiliation'],
                    'preferredLanguage' => ['preferred_language', 'preferredLanguage'],
                    'ageBand' => ['age_band', 'ageBand'],
                    'settlement_name' => ['settlement_name', 'settlementName'],
                    'settlement_type' => ['settlement_type', 'settlementType'],
                ];
                foreach ($fieldMap as $target => $keys) {
                    foreach ($keys as $k) {
                        if (array_key_exists($k, $body)) {
                            $val = sisonke_clean_text($body[$k], 1000);
                            if ($k !== 'country_manual' || $val !== '') {
                                $u[$target] = $val;
                                break;
                            }
                        }
                    }
                }
                if (isset($body['lat'], $body['lng'])) {
                    $u['lat'] = (float) $body['lat'];
                    $u['lng'] = (float) $body['lng'];
                }
                if (array_key_exists('avatar_data', $body) && trim((string) $body['avatar_data']) !== '') {
                    $u['avatarUrl'] = sisonke_store_avatar($body['avatar_data'], (int) $user['id']);
                }
                foreach (['skills', 'skills_list'] as $sk) {
                    if (array_key_exists($sk, $body)) {
                        $u['skills'] = is_array($body[$sk])
                            ? array_values(array_filter(array_map('trim', $body[$sk])))
                            : array_values(array_filter(array_map('trim', explode(',', (string) $body[$sk]))));
                    }
                }
                foreach (['interests', 'focus_sector'] as $ik) {
                    if (array_key_exists($ik, $body)) {
                        $u['interests'] = is_array($body[$ik])
                            ? array_values(array_filter(array_map('trim', $body[$ik])))
                            : array_values(array_filter(array_map('trim', explode(',', (string) $body[$ik]))));
                    }
                }
                sisonke_append_audit($db, $u, 'PROFILE_UPDATED', 'user', $u['id'], 'Updated profile details.');
                return $u;
            }
            return null;
        });
        json_response(['ok' => true, 'user' => api_user_for_self($updated ?? $user)]);
    }

    if ($method === 'POST' && $path === '/profile/switch-role') {
        $user = sisonke_require_api_user();
        SisonkeStore::update(static function (array &$db) use ($user): void {
            sisonke_append_audit($db, $user, 'ROLE_SWITCH_BLOCKED', 'auth', $user['id'] ?? null, 'Attempted client-side role switch rejected by strict actor isolation.');
        });
        json_response([
            'ok' => false,
            'error' => 'Role switching is disabled. Please sign out and sign in with the dedicated account for that role.',
        ], 403);
    }

    if ($method === 'POST' && $path === '/profile/verification') {
        $user = sisonke_require_api_user();
        $updated = SisonkeStore::update(static function (array &$db) use ($user, $body): ?array {
            foreach ($db['users'] as &$u) {
                if ((int) ($u['id'] ?? 0) === (int) $user['id']) {
                    $u['verificationStatus'] = 'pending_review';
                    $u['verified'] = false;
                    $u['verificationDetails'] = [
                        'id_type' => sisonke_clean_text($body['id_type'] ?? 'sa_id', 40),
                        'id_last4' => sisonke_clean_text($body['id_last4'] ?? '', 8),
                        'physical_area' => sisonke_clean_text($body['physical_area'] ?? ($u['ward'] ?? ''), 120),
                        'reference_name' => sisonke_clean_text($body['reference_name'] ?? '', 120),
                        'reference_phone' => sisonke_clean_text($body['reference_phone'] ?? '', 40),
                        'verification_note' => sisonke_clean_text($body['verification_note'] ?? ($body['notes'] ?? ''), 500),
                        'submitted_at' => now_iso(),
                    ];
                    return $u;
                }
            }
            return null;
        });
        json_response(['ok' => true, 'message' => 'Verification submission received for admin review.', 'user' => api_user_for_self($updated ?? $user)]);
    }

    if ($method === 'POST' && $path === '/profile/password') {
        $user = sisonke_require_api_user();
        $current = (string) ($body['currentPassword'] ?? ($body['current_password'] ?? ''));
        $next = (string) ($body['newPassword'] ?? ($body['new_password'] ?? ''));
        $confirm = (string) ($body['confirm_password'] ?? ($body['confirmPassword'] ?? $next));
        if (strlen($next) < 8) {
            json_response(['ok' => false, 'error' => 'New password must be at least 8 characters.'], 400);
        }
        if ($next !== $confirm) {
            json_response(['ok' => false, 'error' => 'New passwords do not match.'], 400);
        }
        if (!sisonke_verify_password($current, (string) ($user['passwordHash'] ?? ''))) {
            json_response(['ok' => false, 'error' => 'Current password does not match.'], 400);
        }
        SisonkeStore::update(static function (array &$db) use ($user, $next): void {
            foreach ($db['users'] as &$u) {
                if ((int) ($u['id'] ?? 0) === (int) $user['id']) {
                    $u['passwordHash'] = sisonke_hash_password($next);
                }
            }
        });
        if (session_status() === PHP_SESSION_ACTIVE) {
            @session_regenerate_id(true);
        }
        json_response(['ok' => true, 'message' => 'Password updated.']);
    }

    // Audience-scoped whitelist DTO: prevents leaking email, phone, GPS, hashes between roles
    if ($method === 'GET' && preg_match('#^/users/(\d+)$#', $path, $m)) {
        $viewer = sisonke_require_api_user();
        $targetId = (int) $m[1];
        $target = sisonke_find_user_by_id(SisonkeStore::read(), $targetId);
        if (!$target) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        if ((int) $viewer['id'] === $targetId) {
            json_response(['ok' => true, 'user' => api_user_for_self($target)]);
        }
        if (sisonke_is_admin($viewer)) {
            json_response(['ok' => true, 'user' => api_user_for_admin($target)]);
        }
        if (normalize_role_slug((string) ($viewer['role'] ?? '')) === 'donor') {
            json_response(['ok' => true, 'user' => api_user_for_donor($target)]);
        }
        if (in_array((string) ($target['ageBand'] ?? '21-35'), ['6-12', 'under_18'], true)) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'user' => api_user_for_directory($target)]);
    }

    // Public adult directory — strict whitelist DTO only (zero email, phone, GPS, DOB, or hashes)
    if ($method === 'GET' && $path === '/directory/members') {
        sisonke_require_api_user();
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $members = [];
        foreach ((SisonkeStore::read()['users'] ?? []) as $u) {
            $dto = api_user_for_directory($u);
            if ($dto['is_minor'] || !$dto['verified']) {
                continue;
            }
            if ($q !== '' && !sisonke_str_contains_ci($dto['display_name'] . ' ' . $dto['province_name'] . ' ' . $dto['country_name'], $q)) {
                continue;
            }
            unset($dto['is_minor']);
            $members[] = $dto;
        }
        json_response(['ok' => true, 'members' => $members]);
    }

    if ($method === 'GET' && $path === '/my/history') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $db = SisonkeStore::read();
        $myReqs = array_values(array_map(
            static fn (array $r): array => api_format_request($r, $uid, $isAdmin),
            array_filter($db['requests'] ?? [], static fn (array $r): bool => (int) ($r['userId'] ?? 0) === $uid)
        ));
        $myDons = array_values(array_map(
            static fn (array $d): array => api_format_donation($d, $uid, $isAdmin),
            array_filter($db['donations'] ?? [], static fn (array $d): bool => (int) ($d['donorUserId'] ?? 0) === $uid)
        ));
        $myPledges = array_values(array_filter($db['pledges'] ?? [], static fn (array $p): bool => (int) ($p['donorUserId'] ?? 0) === $uid));
        $myDelivs = array_values(array_filter($db['deliveries'] ?? [], static fn (array $dv): bool => (int) ($dv['volunteerUserId'] ?? 0) === $uid));

        $history = [];
        foreach ($myReqs as $r) {
            $history[] = ['title' => $r['title'] ?: $r['reference_number'], 'type' => 'request', 'status' => $r['status'], 'date' => substr($r['created_at'], 0, 10)];
        }
        foreach ($myDons as $d) {
            $history[] = ['title' => $d['item_name'] . ' (' . $d['reference_number'] . ')', 'type' => 'donation', 'status' => $d['status'], 'date' => substr($d['created_at'], 0, 10)];
        }
        foreach ($myPledges as $p) {
            $history[] = ['title' => (string) ($p['itemDescription'] ?? ($p['reference'] ?? 'Pledge')), 'type' => 'pledge', 'status' => (string) ($p['status'] ?? 'pending_admin'), 'date' => substr((string) ($p['createdAt'] ?? now_iso()), 0, 10)];
        }
        foreach ($myDelivs as $dv) {
            $history[] = ['title' => 'Delivery · ' . ($dv['ward'] ?? ($dv['reference'] ?? '')), 'type' => 'delivery', 'status' => strtolower((string) ($dv['status'] ?? 'completed')), 'date' => substr((string) ($dv['deliveredAt'] ?? now_iso()), 0, 10)];
        }
        usort($history, static fn (array $a, array $b): int => strcmp($b['date'], $a['date']));

        json_response([
            'ok' => true,
            'history' => $history,
            'total' => count($history),
            'requests' => $myReqs,
            'donations' => $myDons,
            'pledges' => $myPledges,
            'deliveries' => $myDelivs,
        ]);
    }

    return false;
}
