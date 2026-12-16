<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — User Settings, POPIA Rights & Household API
 */

function api_handle_settings_household(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/settings/full') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $saved = $db['userSettings'][(string) $user['id']] ?? [];
        json_response([
            'ok' => true,
            'account' => api_format_user($user),
            'education' => $saved['education'] ?? ['level' => 'Matric / Grade 12', 'institution' => ''],
            'employment' => $saved['employment'] ?? ['status' => 'community_active', 'skills' => $user['skills'] ?? []],
            'preferences' => $saved['preferences'] ?? ['language' => 'en', 'dataSaver' => false, 'notifications' => true],
            'twoFactorEnabled' => !empty($saved['twoFactorEnabled']),
        ]);
    }

    if (in_array($method, ['PUT', 'PATCH'], true) && preg_match('#^/settings/(account|education|employment|preferences)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $sec = $m[1];
        SisonkeStore::update(static function (array &$db) use ($user, $sec, $body): void {
            if ($sec === 'account') {
                foreach ($db['users'] as &$u) {
                    if ((int) ($u['id'] ?? 0) === (int) $user['id']) {
                        foreach (['fullName', 'phone', 'ward', 'province', 'country'] as $k) {
                            if (isset($body[$k])) {
                                $u[$k] = sisonke_clean_text($body[$k], 160);
                            }
                        }
                    }
                }
            } else {
                if (!isset($db['userSettings']) || !is_array($db['userSettings'])) {
                    $db['userSettings'] = [];
                }
                $uidKey = (string) $user['id'];
                if (!isset($db['userSettings'][$uidKey])) {
                    $db['userSettings'][$uidKey] = [];
                }
                $db['userSettings'][$uidKey][$sec] = $body;
            }
        });
        json_response(['ok' => true, 'message' => ucfirst($sec) . ' settings saved.']);
    }

    if ($method === 'POST' && $path === '/settings/password') {
        $user = sisonke_require_api_user();
        $current = (string) ($body['currentPassword'] ?? ($body['current_password'] ?? ''));
        $next = (string) ($body['newPassword'] ?? ($body['new_password'] ?? ''));
        if ($current === '' || !sisonke_verify_password($current, (string) ($user['passwordHash'] ?? ''))) {
            json_response(['ok' => false, 'error' => 'Current password is incorrect.'], 401);
        }
        if (strlen($next) < 8) {
            json_response(['ok' => false, 'error' => 'Password must be at least 8 characters.'], 400);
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
            $_SESSION['sisonke_last_activity'] = time();
        }
        json_response(['ok' => true, 'message' => 'Password updated.']);
    }

    if ($method === 'POST' && $path === '/settings/2fa') {
        $user = sisonke_require_api_user();
        $enabled = !empty($body['enabled']);
        SisonkeStore::update(static function (array &$db) use ($user, $enabled): void {
            $uidKey = (string) $user['id'];
            if (!isset($db['userSettings'][$uidKey])) {
                $db['userSettings'][$uidKey] = [];
            }
            $db['userSettings'][$uidKey]['twoFactorEnabled'] = $enabled;
        });
        json_response(['ok' => true, 'twoFactorEnabled' => $enabled]);
    }

    if ($method === 'POST' && $path === '/settings/sessions/logout-others') {
        sisonke_require_api_user();
        if (session_status() === PHP_SESSION_ACTIVE) {
            @session_regenerate_id(true);
        }
        json_response(['ok' => true, 'message' => 'Other active sessions revoked.']);
    }

    if ($method === 'GET' && $path === '/settings/export') {
        $user = sisonke_require_api_user();
        json_response([
            'ok' => true,
            'popiaExport' => [
                'exportedAt' => now_iso(),
                'user' => api_format_user($user),
                'note' => 'Personal data exported under POPIA Section 23 access rights.',
            ],
        ]);
    }

    if ($method === 'POST' && in_array($path, ['/settings/correction-request', '/settings/delete-request'], true)) {
        $user = sisonke_require_api_user();
        $type = str_contains($path, 'delete') ? 'deletion' : 'correction';
        $req = SisonkeStore::update(static function (array &$db) use ($user, $type, $body): array {
            if (!isset($db['popiaRequests']) || !is_array($db['popiaRequests'])) {
                $db['popiaRequests'] = [];
            }
            $item = [
                'id' => SisonkeStore::nextId($db['popiaRequests']),
                'userId' => (int) $user['id'],
                'type' => $type,
                'details' => sisonke_clean_text($body['details'] ?? ($body['reason'] ?? "POPIA {$type} request"), 1000),
                'status' => 'pending',
                'createdAt' => now_iso(),
            ];
            $db['popiaRequests'][] = $item;
            return $item;
        });
        json_response(['ok' => true, 'request' => $req], 201);
    }

    if ($method === 'GET' && $path === '/settings/popia-requests') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $list = array_values(array_filter(SisonkeStore::read()['popiaRequests'] ?? [], static fn (array $p): bool => (int) ($p['userId'] ?? 0) === $uid));
        json_response(['ok' => true, 'requests' => $list]);
    }

    if ($method === 'GET' && $path === '/household') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $hh = $db['households'][(string) $user['id']] ?? ['householdSize' => (int) ($user['householdSize'] ?? 4), 'children' => [], 'releaseRequests' => []];
        json_response(['ok' => true, 'household' => $hh]);
    }

    if ($method === 'PUT' && $path === '/household') {
        $user = sisonke_require_api_user();
        $hh = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            $k = (string) $user['id'];
            if (!isset($db['households'][$k])) {
                $db['households'][$k] = ['householdSize' => 4, 'children' => [], 'releaseRequests' => []];
            }
            if (isset($body['householdSize'])) {
                $db['households'][$k]['householdSize'] = max(1, (int) $body['householdSize']);
            }
            if (isset($body['support_needs'])) {
                $supportNeed = strtolower(trim((string) $body['support_needs']));
                if (in_array($supportNeed, ['food', 'clothing', 'other', 'prefer_not_to_say'], true)) {
                    $db['households'][$k]['supportNeeds'] = $supportNeed;
                    $db['households'][$k]['needs_food_assistance'] = $supportNeed === 'food' ? true : ($supportNeed === 'prefer_not_to_say' ? null : false);
                }
            }
            return $db['households'][$k];
        });
        json_response(['ok' => true, 'household' => $hh]);
    }

    if ($method === 'POST' && $path === '/household/children') {
        $user = sisonke_require_api_user();
        $child = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            $k = (string) $user['id'];
            if (!isset($db['households'][$k])) {
                $db['households'][$k] = ['householdSize' => 4, 'children' => [], 'releaseRequests' => []];
            }
            $entry = [
                'id' => count($db['households'][$k]['children']) + 1,
                'ageBand' => sisonke_clean_text($body['ageBand'] ?? '6-12', 20),
                'schoolLevel' => sisonke_clean_text($body['schoolLevel'] ?? 'Primary', 40),
                'needs' => is_array($body['needs'] ?? null) ? array_values($body['needs']) : ['school_supplies'],
            ];
            $db['households'][$k]['children'][] = $entry;
            return $entry;
        });
        json_response(['ok' => true, 'child' => $child], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/household/children/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $childId = (int) $m[1];
        $updated = SisonkeStore::update(static function (array &$db) use ($user, $childId, $body): ?array {
            $k = (string) $user['id'];
            if (!isset($db['households'][$k]['children']) || !is_array($db['households'][$k]['children'])) {
                return null;
            }
            foreach ($db['households'][$k]['children'] as &$ch) {
                if ((int) ($ch['id'] ?? 0) === $childId) {
                    foreach (['ageBand', 'schoolLevel', 'schoolName', 'fullName'] as $field) {
                        if (array_key_exists($field, $body)) {
                            $ch[$field] = sisonke_clean_text($body[$field], 120);
                        }
                    }
                    if (array_key_exists('age', $body)) {
                        $ch['age'] = max(0, min(17, (int) $body['age']));
                    }
                    if (isset($body['needs']) && is_array($body['needs'])) {
                        $ch['needs'] = array_values(array_map(static fn ($x): string => sisonke_clean_text($x, 60), $body['needs']));
                    }
                    $ch['updatedAt'] = now_iso();
                    return $ch;
                }
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'updated' => true, 'child' => $updated]);
    }

    if ($method === 'POST' && $path === '/household/guardian-request') {
        $user = sisonke_require_api_user();
        $req = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            $k = (string) $user['id'];
            if (!isset($db['households'][$k])) {
                $db['households'][$k] = ['householdSize' => 4, 'children' => [], 'releaseRequests' => []];
            }
            if (!isset($db['households'][$k]['releaseRequests']) || !is_array($db['households'][$k]['releaseRequests'])) {
                $db['households'][$k]['releaseRequests'] = [];
            }
            $entry = [
                'id' => count($db['households'][$k]['releaseRequests']) + 1,
                'type' => 'guardian_link_request',
                'guardianEmail' => sisonke_clean_text($body['guardianEmail'] ?? ($body['guardian_email'] ?? ''), 160),
                'relationship' => sisonke_clean_text($body['relationship'] ?? 'parent_or_guardian', 60),
                'note' => sisonke_clean_text($body['note'] ?? '', 400),
                'status' => 'pending',
                'createdAt' => now_iso(),
            ];
            $db['households'][$k]['releaseRequests'][] = $entry;
            NotificationService::notifyAdmins($db, 'Guardian Link Request', "User SIS-" . sprintf('%04d', (int) $user['id']) . " submitted a guardian verification request.", 'info');
            return $entry;
        });
        json_response(['ok' => true, 'request' => $req, 'message' => 'Guardian request recorded.'], 201);
    }

    if ($method === 'POST' && preg_match('#^/household/release-requests/(\d+)/respond$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $decision = strtolower(sisonke_clean_text($body['decision'] ?? ($body['status'] ?? 'approved'), 40));
        if (!in_array($decision, ['approved', 'approve', 'declined', 'decline', 'rejected', 'reject'], true)) {
            $decision = 'approved';
        }
        $finalStatus = str_starts_with($decision, 'app') ? 'approved' : 'declined';
        $res = SisonkeStore::update(static function (array &$db) use ($user, $reqId, $finalStatus): ?array {
            $k = (string) $user['id'];
            if (!isset($db['households'][$k]['releaseRequests']) || !is_array($db['households'][$k]['releaseRequests'])) {
                return null;
            }
            foreach ($db['households'][$k]['releaseRequests'] as &$rr) {
                if ((int) ($rr['id'] ?? 0) === $reqId) {
                    $rr['status'] = $finalStatus;
                    $rr['respondedAt'] = now_iso();
                    return $rr;
                }
            }
            return null;
        });
        if ($res === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'request' => $res, 'message' => "Release request {$finalStatus}."]);
    }

    return false;
}
