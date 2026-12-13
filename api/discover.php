<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Schemes, Discover Matching, Saved Searches, Pledges & Appeals API
 */

function api_handle_discover(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/schemes') {
        $db = SisonkeStore::read();
        $user = sisonke_current_user();
        $uid = $user ? (int) $user['id'] : 0;
        $savedIds = [];
        foreach (($db['savedSchemes'] ?? []) as $ss) {
            if ((int) ($ss['userId'] ?? 0) === $uid) {
                $savedIds[(int) ($ss['schemeId'] ?? 0)] = true;
            }
        }
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $cat = strtolower(trim((string) ($_GET['category'] ?? '')));
        $out = [];
        foreach (($db['schemes'] ?? []) as $s) {
            if ($cat !== '' && strtolower((string) ($s['category'] ?? '')) !== $cat) {
                continue;
            }
            if ($q !== '' && !sisonke_str_contains_ci(($s['name'] ?? '') . ' ' . ($s['summary'] ?? '') . ' ' . ($s['provider'] ?? ''), $q)) {
                continue;
            }
            $out[] = array_merge($s, ['saved' => isset($savedIds[(int) ($s['id'] ?? 0)])]);
        }
        json_response(['ok' => true, 'schemes' => $out, 'regionalOffices' => SISONKE_REGIONAL_OFFICES]);
    }

    if ($method === 'POST' && $path === '/schemes/check-eligibility') {
        $age = (int) ($body['age'] ?? 25);
        $income = (float) ($body['monthlyIncomeZar'] ?? ($body['income'] ?? 0));
        $unemployed = !empty($body['unemployed']);
        $dependants = !empty($body['hasDependants']) || !empty($body['dependants']);
        $student = !empty($body['isStudent']) || !empty($body['student']);
        $results = [];
        foreach ((SisonkeStore::read()['schemes'] ?? []) as $s) {
            $reasons = [];
            $ok = true;
            if (isset($s['minAge']) && $s['minAge'] !== null && $age < (int) $s['minAge']) {
                $ok = false;
                $reasons[] = 'Minimum age ' . $s['minAge'];
            }
            if (isset($s['maxAge']) && $s['maxAge'] !== null && $age > (int) $s['maxAge']) {
                $ok = false;
                $reasons[] = 'Maximum age ' . $s['maxAge'];
            }
            if (isset($s['maxIncomeZar']) && $s['maxIncomeZar'] !== null && $income > (float) $s['maxIncomeZar']) {
                $ok = false;
                $reasons[] = 'Income ceiling R' . $s['maxIncomeZar'] . '/mo';
            }
            if (!empty($s['requiresUnemployed']) && !$unemployed) {
                $ok = false;
                $reasons[] = 'Requires unemployed status';
            }
            if (!empty($s['requiresDependants']) && !$dependants) {
                $ok = false;
                $reasons[] = 'For caregivers with dependants';
            }
            if (!empty($s['requiresStudent']) && !$student) {
                $ok = false;
                $reasons[] = 'Requires student/TVET enrolment';
            }
            $results[] = array_merge($s, [
                'eligible' => $ok,
                'reasons' => $ok ? ['Meets all criteria! Always free to apply.'] : $reasons,
            ]);
        }
        json_response(['ok' => true, 'results' => $results]);
    }

    if ($method === 'POST' && preg_match('#^/schemes/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $schemeId = (int) $m[1];
        $action = $m[2];
        if ($action === 'verify') {
            sisonke_require_admin();
            SisonkeStore::update(static function (array &$db) use ($schemeId): void {
                foreach ($db['schemes'] as &$s) {
                    if ((int) ($s['id'] ?? 0) === $schemeId) {
                        $s['verified'] = true;
                        $s['lastVerifiedAt'] = gmdate('Y-m-d');
                    }
                }
            });
            json_response(['ok' => true, 'message' => 'Scheme re-verified.']);
        }
        if ($action === 'save') {
            $saved = SisonkeStore::update(static function (array &$db) use ($user, $schemeId): bool {
                if (!isset($db['savedSchemes']) || !is_array($db['savedSchemes'])) {
                    $db['savedSchemes'] = [];
                }
                foreach ($db['savedSchemes'] as $idx => $ss) {
                    if ((int) ($ss['userId'] ?? 0) === (int) $user['id'] && (int) ($ss['schemeId'] ?? 0) === $schemeId) {
                        array_splice($db['savedSchemes'], $idx, 1);
                        return false;
                    }
                }
                $db['savedSchemes'][] = ['userId' => (int) $user['id'], 'schemeId' => $schemeId];
                return true;
            });
            json_response(['ok' => true, 'saved' => $saved]);
        }
        if ($action === 'report') {
            SisonkeStore::update(static function (array &$db) use ($user, $schemeId, $body): void {
                if (!isset($db['schemeReports']) || !is_array($db['schemeReports'])) {
                    $db['schemeReports'] = [];
                }
                $db['schemeReports'][] = [
                    'id' => SisonkeStore::nextId($db['schemeReports']),
                    'schemeId' => $schemeId,
                    'userId' => (int) $user['id'],
                    'reason' => sisonke_clean_text($body['reason'] ?? 'Suspicious fee or outdated link', 500),
                    'status' => 'pending',
                    'createdAt' => now_iso(),
                ];
                NotificationService::notifyAdmins($db, 'Scheme Flagged', "Scheme #{$schemeId} reported for review.", 'warning');
            });
            json_response(['ok' => true, 'message' => 'Thank you. Flagged for admin review.']);
        }
        json_response(['ok' => false, 'error' => 'Unsupported scheme action.'], 400);
    }

    if ($method === 'GET' && in_array($path, ['/discover/search', '/discover/recommendations'], true)) {
        sisonke_require_api_user();
        $out = MatchingService::search(SisonkeStore::read(), (string) ($_GET['q'] ?? ''), [
            'category' => (string) ($_GET['category'] ?? ''),
            'province' => (string) ($_GET['province'] ?? ''),
            'beneficiaryGroup' => (string) ($_GET['group'] ?? ''),
        ]);
        json_response(array_merge(['ok' => true, 'campaigns' => $out['results']], $out));
    }

    if ($method === 'GET' && $path === '/discover/saved-searches') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $list = array_values(array_filter(SisonkeStore::read()['savedSearches'] ?? [], static fn (array $s): bool => (int) ($s['userId'] ?? 0) === $uid));
        json_response(['ok' => true, 'savedSearches' => $list]);
    }

    if ($method === 'POST' && $path === '/discover/saved-searches') {
        $user = sisonke_require_api_user();
        $item = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            if (!isset($db['savedSearches']) || !is_array($db['savedSearches'])) {
                $db['savedSearches'] = [];
            }
            $row = [
                'id' => SisonkeStore::nextId($db['savedSearches']),
                'userId' => (int) $user['id'],
                'label' => sisonke_clean_text($body['label'] ?? ($body['query'] ?? 'Saved Filter'), 140),
                'query' => sisonke_clean_text($body['query'] ?? '', 300),
                'filters' => is_array($body['filters'] ?? null) ? $body['filters'] : [],
                'createdAt' => now_iso(),
            ];
            $db['savedSearches'][] = $row;
            return $row;
        });
        json_response(['ok' => true, 'savedSearch' => $item], 201);
    }

    if ($method === 'DELETE' && preg_match('#^/discover/saved-searches/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $ssId = (int) $m[1];
        SisonkeStore::update(static function (array &$db) use ($user, $ssId): void {
            $db['savedSearches'] = array_values(array_filter(
                $db['savedSearches'] ?? [],
                static fn (array $s): bool => !((int) ($s['id'] ?? 0) === $ssId && (int) ($s['userId'] ?? 0) === (int) $user['id'])
            ));
        });
        json_response(['ok' => true]);
    }

    if ($method === 'POST' && preg_match('#^/discover/follow/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $campId = (int) $m[1];
        $following = SisonkeStore::update(static function (array &$db) use ($user, $campId): bool {
            if (!isset($db['followedCampaigns']) || !is_array($db['followedCampaigns'])) {
                $db['followedCampaigns'] = [];
            }
            foreach ($db['followedCampaigns'] as $idx => $fc) {
                if ((int) ($fc['userId'] ?? 0) === (int) $user['id'] && (int) ($fc['campaignId'] ?? 0) === $campId) {
                    array_splice($db['followedCampaigns'], $idx, 1);
                    return false;
                }
            }
            $db['followedCampaigns'][] = ['userId' => (int) $user['id'], 'campaignId' => $campId];
            return true;
        });
        json_response(['ok' => true, 'following' => $following]);
    }

    if ($method === 'GET' && $path === '/discover/pledges') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $list = sisonke_is_admin($user)
            ? ($db['pledges'] ?? [])
            : array_values(array_filter($db['pledges'] ?? [], static fn (array $p): bool => (int) ($p['donorUserId'] ?? 0) === (int) $user['id']));
        json_response(['ok' => true, 'pledges' => $list]);
    }

    if ($method === 'POST' && $path === '/discover/pledge') {
        $user = sisonke_require_api_user();
        $qty = max(1, (int) ($body['quantity'] ?? 10));
        $pledge = SisonkeStore::update(static function (array &$db) use ($user, $body, $qty): array {
            $id = SisonkeStore::nextId($db['pledges']);
            $item = [
                'id' => $id,
                'reference' => sprintf('PLG-%s-%04d', gmdate('Y'), $id),
                'donorUserId' => (int) $user['id'],
                'donorName' => (string) $user['fullName'],
                'campaignId' => isset($body['campaignId']) ? (int) $body['campaignId'] : null,
                'requestId' => isset($body['requestId']) ? (int) $body['requestId'] : null,
                'category' => normalize_category_slug((string) ($body['category'] ?? 'food')),
                'pledgeType' => sisonke_clean_text($body['pledgeType'] ?? 'physical_goods', 40),
                'itemDescription' => sisonke_clean_text($body['itemDescription'] ?? ($body['description'] ?? 'Community Relief Pledge'), 300),
                'quantity' => $qty,
                'monetaryAmount' => isset($body['monetaryAmount']) ? (float) $body['monetaryAmount'] : null,
                'currency' => 'ZAR',
                'deliveryMethod' => sisonke_clean_text($body['deliveryMethod'] ?? 'Hub Drop-Off', 120),
                'notes' => sisonke_clean_text($body['notes'] ?? '', 500),
                'status' => 'pending_admin',
                'createdAt' => now_iso(),
            ];
            array_unshift($db['pledges'], $item);
            NotificationService::notifyAdmins($db, 'New Pledge ' . $item['reference'], $user['fullName'] . " pledged {$qty} units.", 'info');
            return $item;
        });
        json_response(['ok' => true, 'pledge' => $pledge], 201);
    }

    if ($method === 'POST' && preg_match('#^/discover/pledges/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $pId = (int) $m[1];
        $action = $m[2];
        $res = SisonkeStore::update(static function (array &$db) use ($uid, $isAdmin, $pId, $action, $body): array {
            foreach ($db['pledges'] as &$p) {
                if ((int) ($p['id'] ?? 0) !== $pId) {
                    continue;
                }
                if ($action === 'decide') {
                    if (!$isAdmin) {
                        return ['error' => 'Admin privilege required.', 'code' => 403];
                    }
                    $p['status'] = strtolower((string) ($body['decision'] ?? 'approve')) === 'reject' ? 'rejected' : 'confirmed';
                    $p['adminReason'] = sisonke_clean_text($body['reason'] ?? '', 400);
                    return ['pledge' => $p];
                }
                if ($action === 'plan-change') {
                    if ((int) ($p['donorUserId'] ?? 0) !== $uid && !$isAdmin) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $p['planChangeNote'] = sisonke_clean_text($body['note'] ?? 'Updated plan', 400);
                    NotificationService::notifyAdmins($db, 'Pledge Plan Change ' . $p['reference'], $p['planChangeNote'], 'warning');
                    return ['pledge' => $p];
                }
                return ['error' => 'Unsupported pledge action.', 'code' => 400];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'pledge' => $res['pledge']]);
    }

    if ($method === 'GET' && $path === '/appeals') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $list = sisonke_is_admin($user)
            ? ($db['appeals'] ?? [])
            : array_values(array_filter($db['appeals'] ?? [], static fn (array $a): bool => (int) ($a['userId'] ?? 0) === (int) $user['id']));
        json_response(['ok' => true, 'appeals' => $list]);
    }

    if ($method === 'POST' && $path === '/appeals') {
        $user = sisonke_require_api_user();
        $appeal = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            if (!isset($db['appeals']) || !is_array($db['appeals'])) {
                $db['appeals'] = [];
            }
            $id = SisonkeStore::nextId($db['appeals']);
            $item = [
                'id' => $id,
                'reference' => sprintf('APL-%s-%03d', gmdate('Y'), $id),
                'requestReference' => sisonke_clean_text($body['requestReference'] ?? ($body['request_reference'] ?? 'GENERAL'), 80),
                'userId' => (int) $user['id'],
                'appealType' => sisonke_clean_text($body['appealType'] ?? ($body['appeal_type'] ?? 'priority_review'), 60),
                'reason' => sisonke_clean_text($body['reason'] ?? '', 1200),
                'status' => 'pending_review',
                'adminResponse' => null,
                'createdAt' => now_iso(),
            ];
            array_unshift($db['appeals'], $item);
            NotificationService::notifyAdmins($db, 'New Appeal ' . $item['reference'], $item['reason'], 'warning');
            return $item;
        });
        json_response(['ok' => true, 'appeal' => $appeal], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/appeals/(\d+)/resolve$#', $path, $m)) {
        $user = sisonke_require_admin();
        $aId = (int) $m[1];
        $appeal = SisonkeStore::update(static function (array &$db) use ($user, $aId, $body): ?array {
            foreach ($db['appeals'] as &$a) {
                if ((int) ($a['id'] ?? 0) === $aId) {
                    $a['status'] = sisonke_clean_text($body['status'] ?? 'upheld', 40);
                    $a['adminResponse'] = sisonke_clean_text($body['admin_response'] ?? ($body['adminResponse'] ?? 'Reviewed by admin oversight.'), 800);
                    $a['reviewedBy'] = (int) $user['id'];
                    if (!empty($a['userId'])) {
                        NotificationService::notifyUser($db, (int) $a['userId'], 'Appeal ' . $a['reference'] . ' Resolved', $a['adminResponse'], 'info');
                    }
                    return $a;
                }
            }
            return null;
        });
        json_response(['ok' => true, 'appeal' => $appeal]);
    }

    return false;
}
