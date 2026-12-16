<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Schemes, Discover Matching, Saved Searches, Pledges & Appeals API
 */

function api_format_discover_pledge(array $pledge): array
{
    return array_merge($pledge, [
        'reference_number' => (string) ($pledge['reference'] ?? $pledge['reference_number'] ?? ''),
        'campaign_title' => (string) ($pledge['campaignTitle'] ?? $pledge['campaign_title'] ?? ''),
        'campaign_id' => (int) ($pledge['campaignId'] ?? $pledge['campaign_id'] ?? 0),
        'pledge_type' => (string) ($pledge['pledgeType'] ?? $pledge['pledge_type'] ?? 'physical_goods'),
        'item_description' => (string) ($pledge['itemDescription'] ?? $pledge['item_description'] ?? ''),
        'monetary_amount' => $pledge['monetaryAmount'] ?? $pledge['monetary_amount'] ?? null,
        'created_at' => (string) ($pledge['createdAt'] ?? $pledge['created_at'] ?? ''),
        'rejection_reason' => (string) ($pledge['adminReason'] ?? $pledge['rejection_reason'] ?? ''),
        'plan_change_note' => (string) ($pledge['planChangeNote'] ?? $pledge['plan_change_note'] ?? ''),
    ]);
}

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
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $out = MatchingService::search($db, (string) ($_GET['q'] ?? ''), [
            'category' => (string) ($_GET['category'] ?? ''),
            'province' => (string) ($_GET['province'] ?? ''),
            'beneficiaryGroup' => (string) ($_GET['group'] ?? ''),
            'ageBand' => (string) ($_GET['age_band'] ?? ''),
            'urgency' => (string) ($_GET['urgency'] ?? ''),
            'verifiedOnly' => $path === '/discover/recommendations' || in_array(strtolower((string) ($_GET['verified_only'] ?? '0')), ['1', 'true', 'yes'], true),
            'radiusKm' => (float) ($_GET['radius_km'] ?? 0),
            'lat' => $_GET['lat'] ?? null,
            'lng' => $_GET['lng'] ?? null,
        ]);
        $followed = [];
        foreach (($db['followedCampaigns'] ?? []) as $row) {
            if ((int) ($row['userId'] ?? 0) === (int) $user['id']) $followed[(int) ($row['campaignId'] ?? 0)] = true;
        }
        $reservedByCampaign = [];
        foreach (($db['pledges'] ?? []) as $row) {
            $campaignId = (int) ($row['campaignId'] ?? $row['campaign_id'] ?? 0);
            if ($campaignId > 0 && in_array(strtolower((string) ($row['status'] ?? '')), ['pending_admin', 'pending_admin_review', 'pending_review'], true)) {
                $reservedByCampaign[$campaignId] = ($reservedByCampaign[$campaignId] ?? 0) + max(0, (int) ($row['quantity'] ?? 0));
            }
        }
        $campaigns = [];
        foreach ($out['results'] as $item) {
            if (($item['matchType'] ?? '') !== 'campaign') continue;
            $id = (int) ($item['id'] ?? 0);
            $target = max(0, (int) ($item['targetQuantity'] ?? $item['target_quantity'] ?? 0));
            $pledged = (int) ($item['pledgedQuantity'] ?? $item['pledged_quantity'] ?? 0) + (int) ($reservedByCampaign[$id] ?? 0);
            $outstanding = max(0, $target - $pledged);
            if ($outstanding === 0 || !in_array(strtolower((string) ($item['status'] ?? 'active')), ['active', 'funded'], true)) continue;
            $score = (int) ($item['matchScore'] ?? 0);
            $campaigns[] = [
                'id' => $id,
                'title' => (string) ($item['title'] ?? ''),
                'description' => (string) ($item['description'] ?? ''),
                'verified_org_name' => (string) ($item['organisationName'] ?? $item['verified_org_name'] ?? 'Verified Community Partner'),
                'municipality' => (string) ($item['municipality'] ?? ''),
                'province' => (string) ($item['province'] ?? ''),
                'country' => (string) ($item['country'] ?? 'South Africa'),
                'distance_km' => $item['distanceKm'] ?? null,
                'match_score' => $score,
                'match_strength' => $score >= 70 ? 'Strong match' : ($score >= 40 ? 'Good match' : 'Related'),
                'match_explanation' => implode(' · ', $item['matchReasons'] ?? []) ?: 'Available verified campaign matching your filters.',
                'urgency' => (string) ($item['urgency'] ?? 'moderate'),
                'urgency_level' => (string) ($item['urgency'] ?? 'moderate'),
                'seasonal_drive' => (bool) ($item['seasonalDrive'] ?? false),
                'season_tag' => (string) ($item['seasonTag'] ?? ''),
                'is_verified' => !empty($item['verified']),
                'beneficiary_group' => (string) ($item['beneficiaryGroup'] ?? 'families'),
                'age_band' => (string) ($item['ageBand'] ?? 'all_ages'),
                'category' => (string) ($item['category'] ?? 'other'),
                'minor_privacy_protected' => true,
                'pledged_quantity' => $pledged,
                'target_quantity' => $target,
                'progress_pct' => $target > 0 ? min(100, (int) round(($pledged / $target) * 100)) : 0,
                'outstanding_quantity' => $outstanding,
                'beneficiary_count' => (int) ($item['beneficiaryCount'] ?? $item['beneficiary_count'] ?? 0),
                'collection_point' => (string) ($item['collectionPoint'] ?? $item['municipality'] ?? 'Authorised partner collection point'),
                'lat' => $item['lat'] ?? null,
                'lng' => $item['lng'] ?? null,
                'is_followed' => isset($followed[$id]),
                'request_id' => (int) ($item['requestId'] ?? 0),
            ];
        }
        $total = count($campaigns);
        if ($path === '/discover/recommendations') {
            $recommendations = array_map(static function (array $campaign): array {
                $campaign['recommendation_reason'] = $campaign['match_explanation'];
                return $campaign;
            }, array_slice($campaigns, 0, 5));
            json_response(['ok' => true, 'recommendations' => $recommendations, 'total' => $total, 'privacy_notice' => 'Search uses approved campaign records and does not expose beneficiary contact details.']);
        }
        json_response(['ok' => true, 'results' => $campaigns, 'campaigns' => $campaigns, 'total' => $total, 'privacy_notice' => 'Search uses approved campaign records and does not expose beneficiary contact details.']);
    }

    if ($method === 'GET' && $path === '/discover/saved-searches') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $list = array_values(array_filter(SisonkeStore::read()['savedSearches'] ?? [], static fn (array $s): bool => (int) ($s['userId'] ?? 0) === $uid));
        $list = array_map(static function (array $s): array {
            $s['query_text'] = (string) ($s['query'] ?? $s['query_text'] ?? '');
            return $s;
        }, $list);
        json_response(['ok' => true, 'savedSearches' => $list, 'saved_searches' => $list]);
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
                'label' => sisonke_clean_text($body['label'] ?? ($body['query'] ?? $body['query_text'] ?? 'Saved Filter'), 140),
                'query' => sisonke_clean_text($body['query'] ?? $body['query_text'] ?? '', 300),
                'filters' => is_array($body['filters'] ?? null) ? $body['filters'] : [],
                'createdAt' => now_iso(),
            ];
            $db['savedSearches'][] = $row;
            return $row;
        });
        $item['query_text'] = (string) ($item['query'] ?? '');
        json_response(['ok' => true, 'savedSearch' => $item, 'saved_search' => $item], 201);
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
        $list = array_map('api_format_discover_pledge', $list);
        json_response(['ok' => true, 'pledges' => $list]);
    }

    if ($method === 'POST' && $path === '/discover/pledge') {
        $user = sisonke_require_api_user();
        if (normalize_role_slug((string) ($user['role'] ?? '')) !== 'donor') {
            json_response(['ok' => false, 'error' => 'Only donor accounts can submit campaign pledges.'], 403);
        }
        $campaignId = (int) ($body['campaign_id'] ?? $body['campaignId'] ?? 0);
        $qty = (int) ($body['quantity'] ?? 0);
        if ($campaignId <= 0 || $qty <= 0 || $qty > 5000) json_response(['ok' => false, 'error' => 'Choose a campaign and enter a valid pledge quantity.'], 400);
        $pledgeType = (string) ($body['pledge_type'] ?? $body['pledgeType'] ?? 'physical_goods');
        $amount = (float) ($body['monetary_amount'] ?? $body['monetaryAmount'] ?? 0);
        if (!in_array($pledgeType, ['physical_goods', 'monetary'], true) || ($pledgeType === 'monetary' && $amount < 10)) {
            json_response(['ok' => false, 'error' => 'Choose a valid pledge type and enter a monetary amount of at least R10.'], 400);
        }
        $pledge = SisonkeStore::update(static function (array &$db) use ($user, $body, $qty, $campaignId): array {
            $campaignIndex = null;
            foreach (($db['campaigns'] ?? []) as $idx => $campaign) {
                if ((int) ($campaign['id'] ?? 0) === $campaignId) { $campaignIndex = $idx; break; }
            }
            if ($campaignIndex === null) return ['error' => 'Campaign is no longer available. Refresh search results.', 'code' => 404];
            $campaign = &$db['campaigns'][$campaignIndex];
            if (strtolower((string) ($campaign['status'] ?? '')) !== 'active' || empty($campaign['verified'])) return ['error' => 'Only active, verified campaigns can receive pledges.', 'code' => 409];
            $reserved = 0;
            foreach (($db['pledges'] ?? []) as $existing) {
                if ((int) ($existing['campaignId'] ?? 0) === $campaignId && in_array(strtolower((string) ($existing['status'] ?? '')), ['pending_admin', 'pending_admin_review', 'pending_review'], true)) {
                    $reserved += max(0, (int) ($existing['quantity'] ?? 0));
                }
            }
            $available = max(0, (int) ($campaign['targetQuantity'] ?? 0) - (int) ($campaign['pledgedQuantity'] ?? 0) - $reserved);
            if ($qty > $available) return ['error' => "Only {$available} units remain available. Refresh search results.", 'code' => 409];
            $id = SisonkeStore::nextId($db['pledges']);
            $item = [
                'id' => $id,
                'reference' => sprintf('PLG-%s-%04d', gmdate('Y'), $id),
                'donorUserId' => (int) $user['id'],
                'donorName' => (string) $user['fullName'],
                'campaignId' => $campaignId,
                'campaignTitle' => (string) ($campaign['title'] ?? 'Community Assistance Campaign'),
                'requestId' => isset($campaign['requestId']) ? (int) $campaign['requestId'] : null,
                'category' => normalize_category_slug((string) ($campaign['category'] ?? 'other')),
                'pledgeType' => sisonke_clean_text($body['pledge_type'] ?? $body['pledgeType'] ?? 'physical_goods', 40),
                'itemDescription' => sisonke_clean_text($body['item_description'] ?? $body['itemDescription'] ?? 'Community Relief Pledge', 300),
                'quantity' => $qty,
                'monetaryAmount' => isset($body['monetary_amount']) ? (float) $body['monetary_amount'] : (isset($body['monetaryAmount']) ? (float) $body['monetaryAmount'] : null),
                'currency' => 'ZAR',
                'deliveryMethod' => sisonke_clean_text($body['delivery_method'] ?? $body['deliveryMethod'] ?? 'Hub Drop-Off', 120),
                'notes' => sisonke_clean_text($body['notes'] ?? '', 500),
                'status' => 'pending_admin',
                'createdAt' => now_iso(),
            ];
            array_unshift($db['pledges'], $item);
            NotificationService::notifyAdmins($db, 'New Pledge ' . $item['reference'], $user['fullName'] . " pledged {$qty} units.", 'info');
            return $item;
        });
        if (isset($pledge['error'])) json_response(['ok' => false, 'error' => $pledge['error']], (int) ($pledge['code'] ?? 400));
        json_response(['ok' => true, 'pledge' => api_format_discover_pledge($pledge)], 201);
    }

    if ($method === 'POST' && preg_match('#^/discover/pledges/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $pId = (int) $m[1];
        $action = $m[2];
        $res = SisonkeStore::update(static function (array &$db) use ($uid, $isAdmin, $pId, $action, $body, $user): array {
            foreach ($db['pledges'] as &$p) {
                if ((int) ($p['id'] ?? 0) !== $pId) {
                    continue;
                }
                if ($action === 'decide') {
                    if (!$isAdmin) {
                        return ['error' => 'Admin privilege required.', 'code' => 403];
                    }
                    if (!in_array(strtolower((string) ($p['status'] ?? '')), ['pending_admin', 'pending_admin_review', 'pending_review'], true)) {
                        return ['error' => 'This pledge has already been decided.', 'code' => 409];
                    }
                    $reject = in_array(strtolower((string) ($body['decision'] ?? 'approve')), ['reject', 'decline'], true);
                    $reason = sisonke_clean_text($body['reason'] ?? '', 400);
                    if ($reject && mb_strlen(trim($reason)) < 10) return ['error' => 'Enter a rejection reason of at least 10 characters.', 'code' => 422];
                    if (!$reject) {
                        $campaignId = (int) ($p['campaignId'] ?? 0);
                        $campaignFound = false;
                        $db['campaigns'] ??= [];
                        foreach ($db['campaigns'] as &$campaign) {
                            if ((int) ($campaign['id'] ?? 0) !== $campaignId) continue;
                            $campaignFound = true;
                            $remaining = max(0, (int) ($campaign['targetQuantity'] ?? 0) - (int) ($campaign['pledgedQuantity'] ?? 0));
                            if ((int) ($p['quantity'] ?? 0) > $remaining) return ['error' => 'Campaign quantity changed; adjust or reject this pledge.', 'code' => 409];
                            $campaign['pledgedQuantity'] = (int) ($campaign['pledgedQuantity'] ?? 0) + (int) ($p['quantity'] ?? 0);
                            if ($campaign['pledgedQuantity'] >= (int) ($campaign['targetQuantity'] ?? PHP_INT_MAX)) $campaign['status'] = 'funded';
                            break;
                        }
                        unset($campaign);
                        if (!$campaignFound) return ['error' => 'The linked campaign no longer exists.', 'code' => 409];
                    }
                    $p['status'] = $reject ? 'rejected' : 'confirmed';
                    $p['adminReason'] = $reason;
                    NotificationService::notifyUser($db, (int) ($p['donorUserId'] ?? 0), 'Pledge ' . ($p['reference'] ?? '') . ' reviewed', $reject ? 'The administrator rejected this pledge: ' . $reason : 'Your pledge was approved and matched to its campaign.', $reject ? 'warning' : 'success');
                    sisonke_append_audit($db, $user, $reject ? 'DISCOVER_PLEDGE_REJECTED' : 'DISCOVER_PLEDGE_APPROVED', 'pledge', $pId, $reject ? $reason : 'Pledge approved for campaign.');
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
        json_response(['ok' => true, 'pledge' => api_format_discover_pledge($res['pledge'])]);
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
