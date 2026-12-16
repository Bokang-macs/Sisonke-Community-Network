<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Core Dashboard, Communities, Requests, Donations & Matching API
 */

function api_handle_core(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/dashboard') {
        $user = sisonke_require_api_user();
        $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
        $uid = (int) $user['id'];
        $db = SisonkeStore::read();

        $isAdmin = ($role === 'platform_admin');
        $db = sisonke_gate_db($db, (int) $uid, $isAdmin);
        $comms = array_map('api_format_community', $db['communities'] ?? []);
        $reqs = array_map(static fn (array $r): array => api_format_request($r, $uid, $isAdmin), $db['requests'] ?? []);
        $dons = array_map(static fn (array $d): array => api_format_donation($d, $uid, $isAdmin), $db['donations'] ?? []);

        $householdsNeed = 0;
        $foodNeedTotal = 0;
        foreach ($comms as $c) {
            $householdsNeed += $c['food_need_households'] + $c['clothing_need_households'];
            $foodNeedTotal += $c['food_need_households'];
        }
        $availFood = 0;
        $availUnits = 0;
        foreach ($dons as $d) {
            $availUnits += $d['quantity_available'];
            if ($d['category'] === 'food') {
                $availFood += $d['quantity_available'];
            }
        }
        $deliveries = $db['deliveries'] ?? [];
        $householdsAssisted = 0;
        $turnSum = 0.0;
        foreach ($deliveries as $dv) {
            $householdsAssisted += (int) ($dv['householdsReached'] ?? 0);
            $turnSum += (float) ($dv['turnaroundHours'] ?? 12.0);
        }
        $avgTurnaround = count($deliveries) > 0 ? round($turnSum / count($deliveries), 1) : 14.5;
        $pendingCount = count(array_filter($reqs, static fn (array $r): bool => $r['status'] === 'pending_admin_review'));

        $struggling = [];
        foreach ($comms as $c) {
            $need = $c['food_need_households'] + $c['clothing_need_households'] + $c['school_need_households'];
            $covPct = max(10, min(95, 100 - $c['urgency_score'] + 12));
            $struggling[] = array_merge($c, [
                'community' => $c['name'],
                'shortfall_units' => max(15, (int) round($need * (1 - $covPct / 100))),
                'primary_need_category' => $c['food_need_households'] >= $c['clothing_need_households'] ? 'Food Parcels' : 'Clothing & Uniforms',
                'coverage_pct' => $covPct,
                'days_since_support' => max(3, (int) round((100 - $covPct) / 3)),
            ]);
        }
        usort($struggling, static fn (array $a, array $b): int => $b['urgency_score'] <=> $a['urgency_score']);

        // Recommendations come from the allocation plan (like-for-like categories, priority order,
        // and no double-allocation of the same stock across several requests).
        $plan = MatchingService::buildAllocationPlan($db);
        $recs = array_map(static function (array $m): array {
            unset($m['request_reference'], $m['urgency'], $m['unit']);
            return $m;
        }, $plan['matches']);

        $allocations = array_map(static function (array $p): array {
            $pSt = strtolower((string) ($p['status'] ?? 'pending_admin'));
            return [
                'id' => (int) ($p['id'] ?? 0),
                'reference_number' => (string) ($p['reference'] ?? ''),
                'donation_reference' => (string) ($p['reference'] ?? 'DON-2026-0001'),
                'community_id' => (int) ($p['communityId'] ?? 1),
                'community_name' => (string) ($p['communityName'] ?? 'Soweto Ward 33 (Orlando East)'),
                'item_name' => (string) ($p['itemDescription'] ?? 'Community Relief Stock'),
                'quantity_allocated' => (int) ($p['quantity'] ?? 0),
                'status' => in_array($pSt, ['confirmed', 'approved', 'accepted'], true) ? 'approved' : $pSt,
                'created_at' => (string) ($p['createdAt'] ?? now_iso()),
            ];
        }, $db['pledges'] ?? []);

        $distributions = array_map(static fn (array $dv): array => [
            'id' => (int) ($dv['id'] ?? 0),
            'reference_number' => (string) ($dv['reference'] ?? ''),
            'donation_reference' => (string) ($dv['donationReference'] ?? ($dv['reference'] ?? 'DON-2026-0001')),
            'community_name' => (string) ($dv['ward'] ?? 'Community Ward'),
            'item_name' => sisonke_category_label((string) ($dv['category'] ?? 'food')) . ' Parcels',
            'delivered_quantity' => (int) ($dv['delivered'] ?? 0),
            'households_reached' => (int) ($dv['householdsReached'] ?? 0),
            'confirmed_by_name' => (string) ($dv['volunteerName'] ?? 'Verified Volunteer'),
            'status' => strtolower((string) ($dv['status'] ?? 'completed')),
            'delivered_at' => (string) ($dv['deliveredAt'] ?? now_iso()),
            'notes' => (string) ($dv['notes'] ?? ''),
        ], $deliveries);

        $userNameById = [];
        $volunteers = [];
        foreach (($db['users'] ?? []) as $u) {
            $userNameById[(int) ($u['id'] ?? 0)] = (string) ($u['fullName'] ?? '');
            if (normalize_role_slug((string) ($u['role'] ?? '')) === 'volunteer') {
                $volunteers[] = api_volunteer_summary($u, $isAdmin);
            }
        }

        $volAssigns = array_map(static function (array $a) use ($uid, $userNameById): array {
            $vuid = (int) ($a['volunteerUserId'] ?? 0);
            $rawSt = strtolower((string) ($a['status'] ?? 'open'));
            $st = in_array($rawSt, ['claimed_pending_admin', 'pending_admin_review'], true) ? 'pending_admin_review' : $rawSt;
            $assignedName = $userNameById[$vuid] ?? '';
            return array_merge($a, [
                'id' => (int) ($a['id'] ?? 0),
                'title' => (string) ($a['title'] ?? 'Community Relief Task'),
                'community_name' => (string) ($a['communityName'] ?? 'Community Ward'),
                'required_skill' => (string) ($a['requiredSkill'] ?? 'Logistics'),
                'status' => $st,
                'assigned_to' => $assignedName,
                'claimed_by_name' => $assignedName,
                'is_mine' => $vuid === $uid,
                'my_claim_status' => $vuid === $uid ? $st : '',
            ]);
        }, $db['volunteerAssignments'] ?? []);

        $auditLogs = [];
        if ($role === 'platform_admin') {
            $rawLogs = array_reverse($db['auditLogs'] ?? []);
            foreach (array_slice($rawLogs, 0, 50) as $al) {
                $auditLogs[] = [
                    'id' => (int) ($al['id'] ?? 0),
                    'created_at' => (string) ($al['createdAt'] ?? now_iso()),
                    'actor_name' => (string) ($al['actorName'] ?? 'System'),
                    'actor_role' => (string) ($al['actorRole'] ?? 'platform_admin'),
                    'action' => (string) ($al['action'] ?? 'EVENT'),
                    'details' => (string) ($al['summary'] ?? ($al['details'] ?? '')),
                    'prev_hash' => (string) ($al['prevHash'] ?? ($al['prev_hash'] ?? '')),
                    'row_hash' => (string) ($al['rowHash'] ?? ($al['row_hash'] ?? '')),
                ];
            }
        }

        $myReqs = array_values(array_filter($reqs, static fn (array $r): bool => !empty($r['is_mine'])));
        $myDons = array_values(array_filter($dons, static fn (array $d): bool => !empty($d['is_mine'])));
        $myAssigns = array_values(array_filter($volAssigns, static fn (array $a): bool => $a['is_mine'] || $a['status'] === 'open'));

        json_response([
            'ok' => true,
            'summary' => [
                'registered_communities' => count($comms),
                'households_in_need' => $householdsNeed,
                'households_requiring_assistance' => $householdsNeed,
                'available_food_parcels' => $availFood,
                'food_shortage_gap' => max(0, $foodNeedTotal - $availFood),
                'available_donations_units' => $availUnits,
                'households_assisted' => $householdsAssisted,
                'active_requests' => count($reqs),
                'pending_requests' => $pendingCount,
                'total_pledges' => count($db['pledges'] ?? []),
                'total_deliveries' => count($deliveries),
                'avg_turnaround_hours' => $avgTurnaround,
                'verified_orgs' => count($db['locations'] ?? []),
            ],
            'needs_timeline' => sisonke_build_real_timeline($db),
            'communities' => $comms,
            'requests' => $reqs,
            'donations' => $dons,
            'pledges' => $db['pledges'] ?? [],
            'comments' => sisonke_cs_dashboard_comments($db, $user),
            'help_offers' => sisonke_cs_dashboard_offers($db, $user),
            'allocations' => $allocations,
            'distributions' => $distributions,
            'recommendations' => $recs,
            'struggling_communities' => $struggling,
            'opportunities' => $db['opportunities'] ?? [],
            'volunteers' => $volunteers,
            'volunteer_assignments' => $volAssigns,
            'audit_logs' => $auditLogs,
            'registered_stakeholders' => $isAdmin ? array_map('api_user_for_admin', $db['users'] ?? []) : [],
            'my_workspace' => ['requests' => $myReqs, 'donations' => $myDons, 'applications' => [], 'assignments' => $myAssigns],
            'allowed_views' => sisonke_allowed_views($role),
            'demo_notice' => 'PHP ' . PHP_VERSION . ' · ' . sisonke_db_mode(),
        ]);
    }

    if ($method === 'GET' && $path === '/communities') {
        sisonke_require_api_user();
        json_response(['ok' => true, 'communities' => array_map('api_format_community', SisonkeStore::read()['communities'] ?? [])]);
    }

    if ($method === 'POST' && $path === '/communities') {
        $user = sisonke_require_api_user();
        $name = sisonke_clean_text($body['name'] ?? ($body['ward_name'] ?? ''), 160);
        if ($name === '') {
            json_response(['ok' => false, 'error' => 'Community name is required.'], 400);
        }
        $created = SisonkeStore::update(static function (array &$db) use ($user, $body, $name): array {
            $row = [
                'id' => SisonkeStore::nextId($db['communities']),
                'name' => $name,
                'country' => sisonke_clean_text($body['country'] ?? 'South Africa', 80),
                'province' => sisonke_clean_text($body['province'] ?? 'Gauteng', 80),
                'district' => sisonke_clean_text($body['district'] ?? '', 80),
                'ward' => sisonke_clean_text($body['ward_name'] ?? ($body['ward'] ?? $name), 80),
                'township' => sisonke_clean_text($body['township_name'] ?? ($body['township'] ?? ''), 80),
                'village' => sisonke_clean_text($body['village_name'] ?? '', 80),
                'settlementType' => sisonke_clean_text($body['settlement_type'] ?? 'township', 40),
                'lat' => (float) ($body['lat'] ?? -26.2041),
                'lng' => (float) ($body['lng'] ?? 28.0473),
                'population' => (int) ($body['population_estimate'] ?? 15000),
                'households' => (int) ($body['household_estimate'] ?? 3500),
                'foodNeed' => (int) ($body['food_need_households'] ?? 120),
                'clothingNeed' => (int) ($body['clothing_need_households'] ?? 80),
                'schoolNeed' => (int) ($body['school_supply_need'] ?? 90),
                'waterNeed' => (int) ($body['water_need_households'] ?? 60),
                'unemploymentScore' => (int) ($body['unemployment_severity'] ?? 3),
                'urgencyScore' => (int) ($body['urgency_score'] ?? 75),
                'status' => sisonke_clean_text($body['support_status'] ?? 'moderate', 40),
                'facilities' => sisonke_clean_text($body['facilities_summary'] ?? '', 300),
                'verified' => sisonke_is_admin($user),
                'notes' => sisonke_clean_text($body['notes'] ?? '', 500),
            ];
            $db['communities'][] = $row;
            sisonke_append_audit($db, $user, 'COMMUNITY_REGISTERED', 'community', $row['id'], "Registered {$name}");
            return $row;
        });
        json_response(['ok' => true, 'community' => api_format_community($created)], 201);
    }

    if ($method === 'GET' && $path === '/requests') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
        $rows = array_values(array_filter(SisonkeStore::read()['requests'] ?? [], static function (array $r) use ($uid, $isAdmin, $role): bool {
            if ($isAdmin) return true;
            if ((int) ($r['userId'] ?? 0) === $uid) return true;
            if (!in_array($role, ['donor', 'volunteer'], true)) return false;
            return !empty($r['verified']) && in_array(strtoupper((string) ($r['status'] ?? '')), ['APPROVED_OPEN_FOR_SUPPORT', 'APPROVED', 'PARTIALLY_PLEDGED', 'ALLOCATED', 'IN_TRANSIT', 'AWAITING_CONFIRMATION'], true);
        }));
        json_response(['ok' => true, 'requests' => array_map(static fn (array $r): array => api_format_request($r, $uid, $isAdmin), $rows)]);
    }

    if ($method === 'POST' && $path === '/requests') {
        $user = sisonke_require_api_user();
        if (sisonke_is_admin($user)) {
            json_response(['ok' => false, 'error' => 'Administrators review and approve assistance requests; they cannot submit them.'], 403);
        }
        $title = sisonke_clean_text($body['title'] ?? '', 180);
        $details = sisonke_clean_text($body['details'] ?? ($body['description'] ?? ''), 2000);
        $cat = normalize_category_slug((string) ($body['category'] ?? 'food'));
        $qty = max(1, (int) ($body['quantity_requested'] ?? ($body['quantity'] ?? 10)));
        if ($title === '' && $details === '') {
            json_response(['ok' => false, 'error' => 'Please enter a request title or description.'], 400);
        }
        $created = SisonkeStore::update(static function (array &$db) use ($user, $body, $title, $details, $cat, $qty): array {
            $id = SisonkeStore::nextId($db['requests']);
            $commId = (int) ($body['community_id'] ?? ($body['communityId'] ?? 1));
            $comm = null;
            foreach (($db['communities'] ?? []) as $c) {
                if ((int) ($c['id'] ?? 0) === $commId) {
                    $comm = $c;
                    break;
                }
            }
            $row = [
                'id' => $id,
                'reference' => sprintf('REQ-%s-%d', gmdate('Y'), 1000 + $id),
                'communityId' => $commId,
                'communityName' => (string) ($comm['name'] ?? ($user['ward'] ?? 'Ward Support')),
                'userId' => (int) $user['id'],
                'memberName' => (string) ($user['fullName'] ?? 'Community Member'),
                'title' => $title !== '' ? $title : sisonke_category_label($cat) . ' support',
                'category' => $cat,
                'beneficiaryGroup' => sisonke_clean_text($body['beneficiary_group'] ?? ($body['beneficiaryGroup'] ?? 'families'), 40),
                'ageBand' => sisonke_clean_text($body['age_band'] ?? ($body['ageBand'] ?? 'all_ages'), 20),
                'ward' => sisonke_clean_text($body['ward_name'] ?? ($user['ward'] ?? ''), 120),
                'province' => sisonke_clean_text($body['province'] ?? ($user['province'] ?? 'Gauteng'), 80),
                'country' => sisonke_clean_text($body['country'] ?? ($user['country'] ?? 'South Africa'), 80),
                'urgency' => sisonke_clean_text($body['urgency'] ?? (!empty($body['urgent']) ? 'critical' : 'high'), 20),
                'urgent' => !empty($body['urgent']) || ($body['urgency'] ?? '') === 'critical',
                'householdsAffected' => max(1, (int) ($body['households_affected'] ?? $qty)),
                'targetQuantity' => $qty,
                'pledgedQuantity' => 0,
                'fulfilledQuantity' => 0,
                'unit' => sisonke_category_unit($cat),
                'details' => $details !== '' ? $details : $title,
                'status' => 'PENDING_ADMIN_REVIEW',
                'verified' => false,
                'lat' => (float) ($comm['lat'] ?? ($user['lat'] ?? -26.2041)),
                'lng' => (float) ($comm['lng'] ?? ($user['lng'] ?? 28.0473)),
                'assignedVolunteerId' => null,
                'createdAt' => now_iso(),
            ];
            array_unshift($db['requests'], $row);
            NotificationService::notifyAdmins($db, 'New Request ' . $row['reference'], $user['fullName'] . " requested {$qty} {$row['unit']} ({$cat}).", 'info');
            sisonke_append_audit($db, $user, 'REQUEST_CREATED', 'request', $id, "Submitted {$row['reference']}");
            return $row;
        });
        json_response(['ok' => true, 'request' => api_format_request($created, (int) $user['id'])], 201);
    }

    if ($method === 'GET' && preg_match('#^/requests/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        foreach ((SisonkeStore::read()['requests'] ?? []) as $r) {
            if ((int) ($r['id'] ?? 0) === $reqId) {
                // Return 404 (not 403) so callers cannot enumerate other users' request IDs
                if (!$isAdmin && (int) ($r['userId'] ?? 0) !== $uid && empty($r['verified'])) {
                    json_response(['ok' => false, 'error' => 'Not found.'], 404);
                }
                json_response(['ok' => true, 'request' => api_format_request($r, $uid, $isAdmin)]);
            }
        }
        json_response(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method === 'PATCH' && preg_match('#^/requests/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $isAdmin = sisonke_is_admin($user);
        $res = SisonkeStore::update(static function (array &$db) use ($user, $reqId, $body, $isAdmin): array {
            foreach ($db['requests'] as &$r) {
                if ((int) ($r['id'] ?? 0) !== $reqId) {
                    continue;
                }
                if ((int) ($r['userId'] ?? 0) !== (int) $user['id'] && !$isAdmin) {
                    return ['error' => 'Not found.', 'code' => 404];
                }
                if (isset($body['title'])) {
                    $r['title'] = sisonke_clean_text($body['title'], 180);
                }
                if (isset($body['details'])) {
                    $r['details'] = sisonke_clean_text($body['details'], 2000);
                }
                if (isset($body['category'])) {
                    $r['category'] = normalize_category_slug((string) $body['category']);
                }
                if (isset($body['quantity_requested'])) {
                    $r['targetQuantity'] = max(1, (int) $body['quantity_requested']);
                }
                return ['request' => $r];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'request' => api_format_request($res['request'], (int) $user['id'], $isAdmin)]);
    }

    if ($method === 'POST' && preg_match('#^/requests/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $action = $m[2];
        $isAdmin = sisonke_is_admin($user);
        $res = SisonkeStore::update(static function (array &$db) use ($user, $reqId, $action, $body, $isAdmin): array {
            foreach ($db['requests'] as &$r) {
                if ((int) ($r['id'] ?? 0) !== $reqId) {
                    continue;
                }
                if ($action === 'withdraw') {
                    if ((int) ($r['userId'] ?? 0) !== (int) $user['id']) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $r['status'] = 'WITHDRAWN';
                    return ['request' => $r];
                }
                if ($action === 'decide') {
                    if (!$isAdmin) {
                        return ['error' => 'Admin privilege required.', 'code' => 403];
                    }
                    $isReject = in_array(strtolower((string) ($body['decision'] ?? 'approve')), ['reject', 'decline'], true);
                    if ((int) ($r['userId'] ?? 0) === (int) $user['id']) {
                        return ['error' => 'You cannot decide your own submission.', 'code' => 403];
                    }
                    if ($isReject && mb_strlen(trim((string) ($body['reason'] ?? ($body['note'] ?? '')))) < 10) {
                        return ['error' => 'A rejection reason of at least 10 characters is required.', 'code' => 422];
                    }
                    $r['reviewedBy'] = (int) $user['id'];
                    $r['reviewedAt'] = now_iso();
                    $r['status'] = $isReject ? 'REJECTED' : 'APPROVED_OPEN_FOR_SUPPORT';
                    $r['verified'] = !$isReject;
                    $r['adminNote'] = sisonke_clean_text($body['reason'] ?? ($body['note'] ?? ''), 500);
                    NotificationService::notifyUser($db, (int) ($r['userId'] ?? 0), 'Request ' . $r['reference'] . ' Updated', $isReject ? 'Rejected' : 'Approved for support', $isReject ? 'warning' : 'success');
                    sisonke_append_audit($db, $user, 'REQUEST_DECISION', 'request', $reqId, ($isReject ? 'Rejected ' : 'Approved ') . $r['reference']);
                    return ['request' => $r];
                }
                if ($action === 'confirm-receipt') {
                    if ((int) ($r['userId'] ?? 0) !== (int) $user['id'] && !$isAdmin) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $outcome = strtolower((string) ($body['outcome'] ?? 'all'));
                    $deliveryIndex = null;
                    foreach (($db['deliveries'] ?? []) as $deliveryIdx => $delivery) {
                        if ((int) ($delivery['requestId'] ?? 0) === $reqId && ($delivery['confirmationStatus'] ?? '') === 'PENDING') {
                            $deliveryIndex = $deliveryIdx;
                            break;
                        }
                    }
                    if ($deliveryIndex === null) return ['error' => 'There is no unconfirmed delivery for this request.', 'code' => 409];
                    $r['receiptConfirmedAt'] = now_iso();
                    if (!in_array($outcome, ['all', 'some', 'nothing'], true)) return ['error' => 'Invalid receipt response.', 'code' => 400];
                    $expectedDelivery = max(1, (int) ($db['deliveries'][$deliveryIndex]['expectedQuantity'] ?? $db['deliveries'][$deliveryIndex]['dispatched'] ?? 1));
                    $receivedDelivery = max(0, (int) ($body['quantity_received'] ?? 0));
                    if ($outcome === 'some' && ($receivedDelivery < 1 || $receivedDelivery >= $expectedDelivery)) return ['error' => 'Enter a partial quantity below the expected quantity.', 'code' => 400];
                    if ($outcome === 'nothing') {
                        $r['status'] = 'DISPUTED';
                        $r['receiptNote'] = sisonke_clean_text($body['note'] ?? 'Nothing arrived yet — escalated to Admin.', 500);
                        NotificationService::notifyAdmins($db, 'Receipt Discrepancy (' . $r['reference'] . ')', $r['receiptNote'], 'warning');
                    } elseif ($outcome === 'some') {
                        $r['fulfilledQuantity'] = $receivedDelivery;
                        $r['status'] = 'PARTIALLY_RECEIVED';
                        $r['receiptNote'] = sisonke_clean_text($body['note'] ?? 'Partial receipt confirmed.', 500);
                    } else {
                        $r['status'] = 'CONFIRMED';
                        $r['fulfilledQuantity'] = (int) ($body['quantity_received'] ?? $r['targetQuantity']);
                        $r['receiptNote'] = sisonke_clean_text($body['note'] ?? 'Confirmed all items received.', 500);
                    }
                    $delivery = &$db['deliveries'][$deliveryIndex];
                    $expected = max(0, (int) ($delivery['expectedQuantity'] ?? $delivery['dispatched'] ?? 0));
                    $actual = $outcome === 'all' ? $expected : ($outcome === 'nothing' ? 0 : max(0, (int) ($body['quantity_received'] ?? 0)));
                    $delivery['confirmationStatus'] = $outcome === 'all' ? 'YES' : ($outcome === 'some' ? 'PARTIALLY' : 'NO');
                    $delivery['confirmedBy'] = (int) $user['id'];
                    $delivery['confirmedAt'] = $r['receiptConfirmedAt'];
                    $delivery['actualQuantityReceived'] = $actual;
                    $delivery['feedback'] = $r['receiptNote'];
                    $delivery['memberConfirmed'] = $outcome === 'all';
                    $delivery['status'] = $outcome === 'all' ? 'CONFIRMED' : ($outcome === 'some' ? 'PARTIALLY_RECEIVED' : 'DISPUTED');
                    return ['request' => $r];
                }
                return ['error' => 'Unsupported action.', 'code' => 400];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'request' => api_format_request($res['request'], (int) $user['id'], $isAdmin)]);
    }

    if ($method === 'GET' && $path === '/donations') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        json_response(['ok' => true, 'donations' => array_map(static fn (array $d): array => api_format_donation($d, $uid, $isAdmin), SisonkeStore::read()['donations'] ?? [])]);
    }

    if ($method === 'GET' && preg_match('#^/donations/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $donId = (int) $m[1];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        foreach ((SisonkeStore::read()['donations'] ?? []) as $d) {
            if ((int) ($d['id'] ?? 0) === $donId) {
                if (!$isAdmin && (int) ($d['donorUserId'] ?? 0) !== $uid && empty($d['verified'])) {
                    json_response(['ok' => false, 'error' => 'Not found.'], 404);
                }
                json_response(['ok' => true, 'donation' => api_format_donation($d, $uid, $isAdmin)]);
            }
        }
        json_response(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method === 'POST' && $path === '/donations') {
        $user = sisonke_require_api_user();
        $cat = normalize_category_slug((string) ($body['category'] ?? 'food'));
        $qty = max(1, (int) ($body['quantity'] ?? ($body['quantity_total'] ?? 10)));
        $itemName = sisonke_clean_text($body['item_name'] ?? ($body['itemName'] ?? ''), 160);
        if ($itemName === '') {
            $itemName = sisonke_category_label($cat);
        }
        $created = SisonkeStore::update(static function (array &$db) use ($user, $body, $cat, $qty, $itemName): array {
            $id = SisonkeStore::nextId($db['donations']);
            $row = [
                'id' => $id,
                'reference' => sprintf('DON-%s-%04d', gmdate('Y'), $id),
                'donorUserId' => (int) $user['id'],
                'donorName' => (string) ($user['fullName'] ?? 'Donor'),
                'communityId' => (int) ($body['community_id'] ?? 1),
                'communityName' => sisonke_clean_text($body['community_name'] ?? 'Soweto Ward 33 (Orlando East)', 140),
                'category' => $cat,
                'itemName' => $itemName,
                'quantityTotal' => $qty,
                'quantityAvailable' => $qty,
                'unit' => sisonke_category_unit($cat),
                'status' => 'pending_admin',
                'verified' => false,
                'notes' => sisonke_clean_text($body['notes'] ?? '', 1000),
                'createdAt' => now_iso(),
            ];
            array_unshift($db['donations'], $row);
            NotificationService::notifyAdmins($db, 'New Donation Offer ' . $row['reference'], $user['fullName'] . " offered {$qty} {$itemName}.", 'info');
            return $row;
        });
        json_response(['ok' => true, 'donation' => api_format_donation($created, (int) $user['id'])], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/donations/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $donId = (int) $m[1];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $res = SisonkeStore::update(static function (array &$db) use ($donId, $uid, $isAdmin, $body): array {
            foreach ($db['donations'] as &$d) {
                if ((int) ($d['id'] ?? 0) !== $donId) {
                    continue;
                }
                if ((int) ($d['donorUserId'] ?? 0) !== $uid && !$isAdmin) {
                    return ['error' => 'Not found.', 'code' => 404];
                }
                if (isset($body['notes'])) {
                    $d['notes'] = sisonke_clean_text($body['notes'], 1000);
                }
                return ['donation' => $d];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'donation' => api_format_donation($res['donation'], $uid, $isAdmin)]);
    }

    if ($method === 'POST' && preg_match('#^/donations/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $donId = (int) $m[1];
        $action = $m[2];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $res = SisonkeStore::update(static function (array &$db) use ($user, $donId, $action, $uid, $isAdmin, $body): array {
            foreach ($db['donations'] as &$d) {
                if ((int) ($d['id'] ?? 0) !== $donId) {
                    continue;
                }
                if ($action === 'verify' || $action === 'reject') {
                    if (!$isAdmin) {
                        return ['error' => 'Admin privilege required.', 'code' => 403];
                    }
                    $d['verified'] = ($action === 'verify');
                    $d['status'] = $action === 'verify' ? 'verified' : 'rejected';
                    $d['adminReason'] = sisonke_clean_text($body['reason'] ?? '', 500);
                    sisonke_append_audit($db, $user, 'DONATION_' . strtoupper($action), 'donation', $donId, "Marked {$d['reference']} as {$d['status']}");
                    return ['donation' => $d];
                }
                if ($action === 'plan-change') {
                    if ((int) ($d['donorUserId'] ?? 0) !== $uid && !$isAdmin) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $d['planChangeNote'] = sisonke_clean_text($body['note'] ?? 'Plan change submitted', 500);
                    $d['status'] = 'plan_changed';
                    NotificationService::notifyAdmins($db, 'Donor Plan Change (' . $d['reference'] . ')', $d['planChangeNote'], 'warning');
                    return ['donation' => $d];
                }
                return ['error' => 'Unsupported action.', 'code' => 400];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'donation' => api_format_donation($res['donation'], $uid, $isAdmin)]);
    }

    if ($method === 'GET' && $path === '/matching/formula') {
        json_response([
            'ok' => true,
            'formula' => [
                'fairness_note' => 'Priority scores are explainable, weighted strictly on verified household urgency, shortfall gap, and waiting duration.',
                'weights' => [
                    ['factor' => 'Household Urgency & Critical Deficit', 'max_points' => 40, 'detail' => 'Higher priority for critical food, water, and uniform deficits.'],
                    ['factor' => 'Days Waiting Without Support', 'max_points' => 25, 'detail' => 'Underserved wards waiting longest rise automatically.'],
                    ['factor' => 'Unmet Resource Gap Ratio', 'max_points' => 20, 'detail' => 'Measures unfulfilled units relative to total ward need.'],
                    ['factor' => 'Local Hub Proximity & Logistics', 'max_points' => 15, 'detail' => 'Reduces spoilage and transport delay.'],
                ],
                'supportedCategories' => array_keys(SISONKE_CATEGORIES),
            ],
        ]);
    }

    if ($method === 'POST' && $path === '/matching/decide') {
        $user = sisonke_require_admin();
        $decision = strtolower(trim((string) ($body['decision'] ?? 'approve')));
        $decision = ['approved' => 'approve', 'rejected' => 'reject'][$decision] ?? $decision; // the form sends past tense
        if (!in_array($decision, ['approve', 'reject'], true)) {
            json_response(['ok' => false, 'error' => 'Decision must be approve or reject.'], 400);
        }
        $donId = (int) ($body['donation_id'] ?? 0);
        $reqId = (int) ($body['assistance_request_id'] ?? 0);
        $commId = (int) ($body['community_id'] ?? 0);
        $qty = (int) ($body['quantity_allocated'] ?? ($body['quantity'] ?? 0)); // the form sends "quantity"
        if ($decision === 'reject') {
            $qty = max(1, $qty);
        }
        if ($donId <= 0) {
            json_response(['ok' => false, 'error' => 'A valid donation_id is required.'], 400);
        }
        if ($qty <= 0) {
            json_response(['ok' => false, 'error' => 'quantity_allocated must be a positive integer.'], 400);
        }

        $res = SisonkeStore::update(static function (array &$db) use ($user, $decision, $donId, $reqId, $commId, $qty): array {
            $matchedDonIdx = null;
            foreach ($db['donations'] as $idx => $don) {
                if ((int) ($don['id'] ?? 0) === $donId) {
                    $matchedDonIdx = $idx;
                    break;
                }
            }
            if ($matchedDonIdx === null) {
                return ['error' => 'Donation not found.', 'code' => 404];
            }
            $don = &$db['donations'][$matchedDonIdx];
            $donRef = (string) ($don['reference'] ?? ('DON-' . $donId));
            $itemDesc = (string) ($don['itemName'] ?? sisonke_category_label((string) ($don['category'] ?? 'food')));
            $category = normalize_category_slug((string) ($don['category'] ?? 'food'));
            $avail = (int) ($don['quantityAvailable'] ?? 0);

            if ($decision === 'approve' && $avail < $qty) {
                return ['error' => "Insufficient available quantity ({$avail} remaining on {$donRef}).", 'code' => 400];
            }

            $matchedReqIdx = null;
            if ($reqId > 0) {
                foreach ($db['requests'] as $rIdx => $r) {
                    if ((int) ($r['id'] ?? 0) === $reqId) {
                        $matchedReqIdx = $rIdx;
                        break;
                    }
                }
                if ($matchedReqIdx === null) {
                    return ['error' => 'Assistance request not found.', 'code' => 404];
                }
            }

            $targetCommId = $commId > 0
                ? $commId
                : ($matchedReqIdx !== null
                    ? (int) ($db['requests'][$matchedReqIdx]['communityId'] ?? 0)
                    : (int) ($don['communityId'] ?? 0));

            $commName = null;
            foreach (($db['communities'] ?? []) as $c) {
                if ((int) ($c['id'] ?? 0) === $targetCommId) {
                    $commName = (string) $c['name'];
                    break;
                }
            }
            if ($commName === null) {
                return ['error' => 'Community ward not found.', 'code' => 404];
            }

            if ($decision === 'approve') {
                $don['quantityAvailable'] = $avail - $qty;
                $don['status'] = ($don['quantityAvailable'] === 0) ? 'matched' : 'partially_matched';
                if ($matchedReqIdx !== null) {
                    $req = &$db['requests'][$matchedReqIdx];
                    $req['pledgedQuantity'] = (int) ($req['pledgedQuantity'] ?? 0) + $qty;
                    $targetQty = max(1, (int) ($req['targetQuantity'] ?? 1));
                    $req['status'] = ($req['pledgedQuantity'] >= $targetQty) ? 'ALLOCATED' : 'PARTIALLY_PLEDGED';
                }
            }

            $item = [
                'id' => SisonkeStore::nextId($db['pledges']),
                'reference' => $donRef,
                'donationId' => $donId,
                'donorUserId' => (int) ($don['donorUserId'] ?? $user['id']),
                'donorName' => (string) ($don['donorName'] ?? $user['fullName']),
                'communityId' => $targetCommId,
                'communityName' => $commName,
                'requestId' => $reqId > 0 ? $reqId : null,
                'category' => $category,
                'itemDescription' => $itemDesc,
                'quantity' => $qty,
                'status' => $decision === 'reject' ? 'rejected' : 'approved',
                'decidedBy' => (int) $user['id'],
                'createdAt' => now_iso(),
            ];
            array_unshift($db['pledges'], $item);
            sisonke_append_audit($db, $user, 'MATCH_DECIDED', 'pledge', $item['id'], "{$decision} allocation {$donRef} ({$qty} {$category}) to {$commName}");
            return ['allocation' => $item];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'message' => 'Allocation decision recorded.', 'allocation' => $res['allocation']]);
    }

    if ($method === 'POST' && preg_match('#^/distributions/(\d+)/deliver$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $role = normalize_role_slug((string) ($user['role'] ?? ''));
        if (!in_array($role, ['volunteer', 'platform_admin'], true)) {
            json_response(['ok' => false, 'error' => 'Only verified volunteers or administrators can record deliveries.'], 403);
        }
        $allocId = (int) $m[1];
        $deliv = SisonkeStore::update(static function (array &$db) use ($user, $allocId, $body): ?array {
            foreach ($db['pledges'] as &$p) {
                if ((int) ($p['id'] ?? 0) === $allocId) {
                    $p['status'] = 'delivered';
                    $id = SisonkeStore::nextId($db['deliveries']);
                    $entry = [
                        'id' => $id,
                        'reference' => sprintf('DEL-%s-%03d', gmdate('Y'), $id),
                        'donationReference' => (string) ($p['reference'] ?? 'DON-2026-0001'),
                        'requestId' => $p['requestId'] ?? null,
                        'communityId' => (int) ($p['communityId'] ?? 1),
                        'ward' => (string) ($p['communityName'] ?? 'Community Ward'),
                        'category' => (string) ($p['category'] ?? 'food'),
                        'volunteerUserId' => (int) $user['id'],
                        'volunteerName' => (string) $user['fullName'],
                        'dispatched' => (int) ($p['quantity'] ?? 20),
                        'delivered' => (int) ($body['delivered_quantity'] ?? ($p['quantity'] ?? 20)),
                        'householdsReached' => max(1, (int) ($body['households_reached'] ?? 15)),
                        'turnaroundHours' => 11.5,
                        // A delivery declaration is not beneficiary verification.
                        'status' => 'AWAITING_BENEFICIARY_CONFIRMATION',
                        'memberConfirmed' => false,
                        'confirmationStatus' => 'PENDING',
                        'expectedQuantity' => (int) ($p['quantity'] ?? 20),
                        'actualQuantityReceived' => null,
                        'notes' => sisonke_clean_text($body['notes'] ?? 'Delivery verified by field team.', 500),
                        'thankYouMessage' => 'Verified community ward drop completed safely.',
                        'deliveredAt' => now_iso(),
                    ];
                    array_unshift($db['deliveries'], $entry);
                    foreach ($db['requests'] as &$request) {
                        if ((int) ($request['id'] ?? 0) === (int) ($p['requestId'] ?? 0)) {
                            $request['status'] = 'AWAITING_CONFIRMATION';
                            NotificationService::notifyUser($db, (int) ($request['userId'] ?? 0), 'Please confirm your assistance delivery', 'A delivery for ' . ($request['reference'] ?? 'your request') . ' was recorded. Please confirm what you received.', 'info');
                            break;
                        }
                    }
                    unset($request);
                    return $entry;
                }
            }
            return null;
        });
        if ($deliv === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'delivery' => $deliv]);
    }

    if ($method === 'POST' && preg_match('#^/deliveries/(\d+)/confirm$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $deliveryId = (int) $m[1];
        $answer = strtoupper(trim((string) ($body['response'] ?? '')));
        if (!in_array($answer, ['YES', 'PARTIALLY', 'NO'], true)) {
            json_response(['ok' => false, 'error' => 'Choose YES, PARTIALLY, or NO.'], 400);
        }
        $result = SisonkeStore::update(static function (array &$db) use ($user, $deliveryId, $answer, $body): array {
            foreach ($db['deliveries'] as &$delivery) {
                if ((int) ($delivery['id'] ?? 0) !== $deliveryId) continue;
                $requestId = (int) ($delivery['requestId'] ?? 0);
                $requestIndex = null;
                foreach (($db['requests'] ?? []) as $idx => $request) {
                    if ((int) ($request['id'] ?? 0) === $requestId) { $requestIndex = $idx; break; }
                }
                if ($requestIndex === null || (int) ($db['requests'][$requestIndex]['userId'] ?? 0) !== (int) $user['id']) {
                    return ['error' => 'Not found.', 'code' => 404];
                }
                if (!empty($delivery['memberConfirmed']) || ($delivery['confirmationStatus'] ?? '') !== 'PENDING') {
                    return ['error' => 'This delivery has already been confirmed.', 'code' => 409];
                }
                $expected = max(0, (int) ($delivery['expectedQuantity'] ?? $delivery['dispatched'] ?? 0));
                $received = $answer === 'YES' ? $expected : ($answer === 'NO' ? 0 : max(0, min($expected, (int) ($body['actual_quantity_received'] ?? 0))));
                if ($answer === 'PARTIALLY' && $received >= $expected) return ['error' => 'Enter a received quantity below the expected quantity.', 'code' => 400];
                $delivery['confirmationStatus'] = $answer;
                $delivery['confirmedBy'] = (int) $user['id'];
                $delivery['confirmedAt'] = now_iso();
                $delivery['actualQuantityReceived'] = $received;
                $delivery['feedback'] = sisonke_clean_text($body['feedback'] ?? '', 1000);
                $delivery['status'] = $answer === 'YES' ? 'CONFIRMED' : ($answer === 'PARTIALLY' ? 'PARTIALLY_RECEIVED' : 'DISPUTED');
                $db['requests'][$requestIndex]['status'] = $delivery['status'];
                if ($answer !== 'YES') {
                    NotificationService::notifyAdmins($db, 'Delivery follow-up ' . ($delivery['reference'] ?? $deliveryId), $answer === 'NO' ? 'Beneficiary reports non-receipt; investigate delivery.' : 'Beneficiary reports partial receipt; follow up.', 'warning');
                }
                sisonke_append_audit($db, $user, 'BENEFICIARY_DELIVERY_CONFIRMATION', 'delivery', $deliveryId, $answer . ' response recorded');
                return ['delivery' => $delivery];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($result['error'])) json_response(['ok' => false, 'error' => $result['error']], $result['code']);
        json_response(['ok' => true, 'delivery' => $result['delivery']]);
    }

    if ($method === 'GET' && $path === '/donor/dashboard-stats') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $uid = (int) $user['id'];
        $myDons = array_filter($db['donations'] ?? [], static fn (array $d): bool => (int) ($d['donorUserId'] ?? 0) === $uid);
        $myPledges = array_filter($db['pledges'] ?? [], static fn (array $p): bool => (int) ($p['donorUserId'] ?? 0) === $uid);
        $pledgedSum = array_sum(array_map(static fn (array $p): int => (int) ($p['quantity'] ?? 0), $myPledges));
        $delivCount = count($db['deliveries'] ?? []);
        json_response([
            'ok' => true,
            'stats' => [
                'totalDonations' => count($myDons),
                'activePledges' => count($myPledges),
                'itemsPledged' => $pledgedSum,
                'deliveriesCompleted' => $delivCount,
            ],
            'status_breakdown' => [
                'pending_admin' => count(array_filter($myDons, static fn (array $d): bool => empty($d['verified']) && ($d['status'] ?? '') !== 'rejected')),
                'verified_matched' => count(array_filter($myDons, static fn (array $d): bool => !empty($d['verified']))),
                'delivered' => max(count(array_filter($myDons, static fn (array $d): bool => ($d['status'] ?? '') === 'delivered')), $delivCount),
                'rejected' => count(array_filter($myDons, static fn (array $d): bool => ($d['status'] ?? '') === 'rejected')),
            ],
            'timeline' => (static function () use ($myDons, $db, $uid): array {
                $buckets = [];
                foreach ($myDons as $d) {
                    $ts = strtotime((string) ($d['createdAt'] ?? ''));
                    $ym = $ts !== false ? gmdate('Y-m', $ts) : gmdate('Y-m');
                    $buckets[$ym] = $buckets[$ym] ?? ['period' => $ym, 'pledged' => 0, 'delivered' => 0];
                    $buckets[$ym]['pledged'] += (int) ($d['quantityTotal'] ?? 0);
                }
                $myPledgeIds = array_map(static fn (array $p): int => (int) ($p['id'] ?? 0), array_filter($db['pledges'] ?? [], static fn (array $p): bool => (int) ($p['donorUserId'] ?? 0) === $uid));
                foreach (($db['deliveries'] ?? []) as $del) {
                    if (in_array((int) ($del['pledgeId'] ?? 0), $myPledgeIds, true)) {
                        $ts = strtotime((string) ($del['deliveredAt'] ?? ''));
                        $ym = $ts !== false ? gmdate('Y-m', $ts) : gmdate('Y-m');
                        $buckets[$ym] = $buckets[$ym] ?? ['period' => $ym, 'pledged' => 0, 'delivered' => 0];
                        $buckets[$ym]['delivered'] += (int) ($del['delivered'] ?? 0);
                    }
                }
                if ($buckets === []) {
                    $ym = gmdate('Y-m');
                    $buckets[$ym] = ['period' => $ym, 'pledged' => 0, 'delivered' => 0];
                }
                ksort($buckets);
                return array_values($buckets);
            })(),
        ]);
    }

    if ($method === 'GET' && $path === '/donor/impact-stories') {
        sisonke_require_api_user();
        $db = SisonkeStore::read();
        $commById = [];
        foreach (($db['communities'] ?? []) as $c) {
            $commById[(int) ($c['id'] ?? 0)] = $c;
        }
        $stories = [];
        foreach (($db['deliveries'] ?? []) as $d) {
            $hh = (int) ($d['householdsReached'] ?? 0);
            $comm = $commById[(int) ($d['communityId'] ?? 0)] ?? null;
            $ward = (string) ($d['ward'] ?? 'Community Ward');
            $stories[] = [
                'id' => (int) ($d['id'] ?? 0),
                'reference' => (string) ($d['reference'] ?? ''),
                'ward' => $ward,
                'ward_name' => $ward,
                'province' => (string) ($comm['province'] ?? 'South Africa'),
                'category' => (string) ($d['category'] ?? 'food'),
                'headline' => "{$hh} households supported with " . sisonke_category_label((string) ($d['category'] ?? 'food')),
                'householdsReached' => $hh,
                'thankYouMessage' => (string) ($d['thankYouMessage'] ?? 'Verified ward delivery complete.'),
                'turnaroundHours' => (float) ($d['turnaroundHours'] ?? 12.0),
                'zeroPii' => true,
            ];
        }
        json_response(['ok' => true, 'stories' => $stories]);
    }

    if ($method === 'GET' && $path === '/volunteer/dashboard-stats') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $uid = (int) $user['id'];
        $mine = array_filter($db['volunteerAssignments'] ?? [], static fn (array $a): bool => (int) ($a['volunteerUserId'] ?? 0) === $uid);
        $open = array_filter($db['volunteerAssignments'] ?? [], static fn (array $a): bool => ($a['status'] ?? '') === 'open');
        $delivs = array_filter($db['deliveries'] ?? [], static fn (array $d): bool => (int) ($d['volunteerUserId'] ?? 0) === $uid);
        $deliveredSum = array_sum(array_map(static fn (array $d): int => (int) ($d['delivered'] ?? 0), $delivs));
        $hhSum = array_sum(array_map(static fn (array $d): int => (int) ($d['householdsReached'] ?? 0), $delivs));
        json_response([
            'ok' => true,
            'stats' => [
                'assignedTasks' => count($mine),
                'openNearbyTasks' => count($open),
                'completedDeliveries' => count($delivs),
                'householdsServed' => $hhSum,
            ],
            'status_breakdown' => ['open' => count($open), 'assigned' => count($mine), 'completed' => count($delivs)],
            'timeline' => (static function () use ($delivs): array {
                $buckets = [];
                foreach ($delivs as $d) {
                    $ts = strtotime((string) ($d['deliveredAt'] ?? ''));
                    $ym = $ts !== false ? gmdate('Y-m', $ts) : gmdate('Y-m');
                    $buckets[$ym] = $buckets[$ym] ?? ['period' => $ym, 'delivered_units' => 0, 'households' => 0];
                    $buckets[$ym]['delivered_units'] += (int) ($d['delivered'] ?? 0);
                    $buckets[$ym]['households'] += (int) ($d['householdsReached'] ?? 0);
                }
                if ($buckets === []) {
                    $ym = gmdate('Y-m');
                    $buckets[$ym] = ['period' => $ym, 'delivered_units' => 0, 'households' => 0];
                }
                ksort($buckets);
                return array_values($buckets);
            })(),
        ]);
    }

    return false;
}
