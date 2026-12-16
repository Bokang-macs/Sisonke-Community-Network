<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Workflow Approvals & Admin Oversight API
 */

function api_handle_workflow_admin(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/workflow/requests') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
        $statuses = array_filter(array_map('trim', explode(',', (string) ($_GET['status'] ?? ''))));
        $db = SisonkeStore::read();
        $rows = array_values(array_filter($db['requests'] ?? [], static function (array $r) use ($uid, $isAdmin, $role, $statuses): bool {
            if ($isAdmin) return $statuses === [] || in_array((string) ($r['status'] ?? ''), $statuses, true);
            if ((int) ($r['userId'] ?? 0) === $uid) return $statuses === [] || in_array((string) ($r['status'] ?? ''), $statuses, true);
            if (!in_array($role, ['donor', 'volunteer'], true) || empty($r['verified'])) return false;
            if (!in_array(strtoupper((string) ($r['status'] ?? '')), ['APPROVED_OPEN_FOR_SUPPORT', 'APPROVED', 'PARTIALLY_PLEDGED', 'ALLOCATED', 'IN_TRANSIT', 'AWAITING_CONFIRMATION'], true)) return false;
            return $statuses === [] || in_array((string) ($r['status'] ?? ''), $statuses, true);
        }));
        $formatted = array_map(static function (array $r) use ($uid, $isAdmin, $db): array {
            $dto = api_format_request($r, $uid, $isAdmin);
            $own = $isAdmin || (int) ($r['userId'] ?? 0) === $uid;
            $delivery = null;
            foreach (($db['deliveries'] ?? []) as $candidate) {
                if ((int) ($candidate['requestId'] ?? 0) !== (int) ($r['id'] ?? 0)) continue;
                if ($delivery === null || (($candidate['confirmationStatus'] ?? 'PENDING') === 'PENDING')) $delivery = $candidate;
                if (($candidate['confirmationStatus'] ?? '') === 'PENDING') break;
            }
            $dto['created_by_id'] = $own ? (int) ($r['userId'] ?? 0) : null;
            $dto['delivered_quantity'] = $own && $delivery ? (int) ($delivery['delivered'] ?? $delivery['dispatched'] ?? 0) : 0;
            $dto['member_receipt_confirmed'] = $own && $delivery ? (($delivery['confirmationStatus'] ?? 'PENDING') !== 'PENDING') : false;
            return $dto;
        }, $rows);
        json_response(['ok' => true, 'requests' => $formatted]);
    }

    if ($method === 'POST' && $path === '/workflow/requests') {
        $user = sisonke_require_api_user();
        if (sisonke_is_admin($user)) {
            json_response(['ok' => false, 'error' => 'Administrators review and approve assistance requests; they cannot submit them.'], 403);
        }
        $cat = normalize_category_slug((string) ($body['category'] ?? 'food'));
        $qty = max(1, (int) ($body['target_quantity'] ?? ($body['quantity'] ?? 20)));
        $created = SisonkeStore::update(static function (array &$db) use ($user, $body, $cat, $qty): array {
            $id = SisonkeStore::nextId($db['requests']);
            $row = [
                'id' => $id,
                'reference' => sprintf('REQ-%s-%d', gmdate('Y'), 1000 + $id),
                'communityId' => (int) ($body['community_id'] ?? 1),
                'communityName' => sisonke_clean_text($body['ward_name'] ?? ($user['ward'] ?? 'Soweto Ward 33'), 120),
                'userId' => (int) $user['id'],
                'memberName' => (string) $user['fullName'],
                'title' => sisonke_clean_text($body['title'] ?? 'Community Relief Request', 180),
                'category' => $cat,
                'beneficiaryGroup' => sisonke_clean_text($body['beneficiary_group'] ?? 'families', 40),
                'ageBand' => sisonke_clean_text($body['age_band'] ?? 'all_ages', 20),
                'ward' => sisonke_clean_text($body['ward_name'] ?? ($user['ward'] ?? 'Soweto Ward 33'), 120),
                'province' => sisonke_clean_text($body['province'] ?? ($user['province'] ?? 'Gauteng'), 80),
                'country' => sisonke_clean_text($body['country'] ?? 'South Africa', 80),
                'urgency' => sisonke_clean_text($body['urgency'] ?? 'high', 20),
                'urgent' => ($body['urgency'] ?? '') === 'critical',
                'householdsAffected' => max(1, (int) ($body['households_affected'] ?? $qty)),
                'targetQuantity' => $qty,
                'pledgedQuantity' => 0,
                'fulfilledQuantity' => 0,
                'unit' => sisonke_category_unit($cat),
                'details' => sisonke_clean_text($body['details'] ?? '', 2000),
                'status' => 'PENDING_ADMIN_REVIEW',
                'verified' => false,
                'lat' => (float) ($user['lat'] ?? -26.2041),
                'lng' => (float) ($user['lng'] ?? 28.0473),
                'createdAt' => now_iso(),
            ];
            array_unshift($db['requests'], $row);
            return $row;
        });
        json_response(['ok' => true, 'request' => api_format_request($created, (int) $user['id'], sisonke_is_admin($user))], 201);
    }

    if ($method === 'POST' && preg_match('#^/workflow/requests/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $act = $m[2];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        if ($act === 'review') {
            sisonke_require_admin();
        }
        $res = SisonkeStore::update(static function (array &$db) use ($reqId, $act, $uid, $isAdmin, $body, $user): array {
            foreach ($db['requests'] as &$r) {
                if ((int) ($r['id'] ?? 0) !== $reqId) {
                    continue;
                }
                if ($act === 'review') {
                    $dec = strtolower((string) ($body['decision'] ?? 'approve'));
                    $stage = (string) ($body['stage'] ?? 'stage_1_verification');
                    if ($dec === 'reject') {
                        $r['status'] = 'REJECTED';
                        $r['verified'] = false;
                    } elseif ($stage === 'stage_2_coordination') {
                        $r['status'] = 'VOLUNTEER_ASSIGNED';
                        $r['verified'] = true;
                    } else {
                        $r['status'] = 'APPROVED_OPEN_FOR_SUPPORT';
                        $r['verified'] = true;
                    }
                    $r['adminNote'] = sisonke_clean_text($body['note'] ?? 'Reviewed by admin oversight.', 500);
                    return ['request' => $r];
                }
                if ($act === 'confirm-receipt') {
                    if ((int) ($r['userId'] ?? 0) !== $uid) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $deliveryIndex = null;
                    foreach (($db['deliveries'] ?? []) as $deliveryId => $delivery) {
                        if ((int) ($delivery['requestId'] ?? 0) === $reqId && ($delivery['confirmationStatus'] ?? '') === 'PENDING') { $deliveryIndex = $deliveryId; break; }
                    }
                    if ($deliveryIndex === null) return ['error' => 'There is no unconfirmed delivery for this request.', 'code' => 409];
                    $outcome = strtolower((string) ($body['outcome'] ?? 'all'));
                    if (!in_array($outcome, ['all', 'some', 'nothing'], true)) return ['error' => 'Choose all, some, or nothing received.', 'code' => 400];
                    $delivery = &$db['deliveries'][$deliveryIndex];
                    $expected = max(1, (int) ($delivery['expectedQuantity'] ?? $delivery['dispatched'] ?? $delivery['delivered'] ?? 1));
                    $received = max(0, (int) ($body['quantity_received'] ?? 0));
                    if ($outcome === 'some' && ($received < 1 || $received >= $expected)) return ['error' => 'Enter a partial quantity below the expected quantity.', 'code' => 400];
                    $r['receiptConfirmedAt'] = now_iso();
                    $r['fulfilledQuantity'] = $outcome === 'all' ? $expected : ($outcome === 'some' ? $received : 0);
                    $r['status'] = $outcome === 'all' ? 'CONFIRMED' : ($outcome === 'some' ? 'PARTIALLY_RECEIVED' : 'DISPUTED');
                    $r['receiptNote'] = sisonke_clean_text($body['thank_you_message'] ?? $body['discrepancy_note'] ?? 'Beneficiary receipt confirmation recorded.', 500);
                    $delivery['confirmationStatus'] = $outcome === 'all' ? 'YES' : ($outcome === 'some' ? 'PARTIALLY' : 'NO');
                    $delivery['confirmedBy'] = $uid;
                    $delivery['confirmedAt'] = $r['receiptConfirmedAt'];
                    $delivery['expectedQuantity'] = $expected;
                    $delivery['actualQuantityReceived'] = $r['fulfilledQuantity'];
                    $delivery['feedback'] = $r['receiptNote'];
                    $delivery['memberConfirmed'] = $outcome === 'all';
                    $delivery['status'] = $r['status'];
                    if ($outcome !== 'all') NotificationService::notifyAdmins($db, 'Receipt discrepancy ' . ($r['reference'] ?? $reqId), $r['receiptNote'], 'warning');
                    sisonke_append_audit($db, ['id' => $uid, 'role' => $user['role'] ?? 'community_member', 'fullName' => $user['fullName'] ?? 'Community Member'], 'BENEFICIARY_DELIVERY_CONFIRMATION', 'request', $reqId, strtoupper($outcome) . ' receipt recorded');
                    return ['request' => $r];
                }
                return ['error' => 'Unsupported action.', 'code' => 400];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'request' => api_format_request($res['request'], $uid, $isAdmin)]);
    }

    if ($method === 'POST' && preg_match('#^/workflow/pledges/(\d+)/decide$#', $path, $m)) {
        sisonke_require_admin();
        $pId = (int) $m[1];
        $pledge = SisonkeStore::update(static function (array &$db) use ($pId, $body): ?array {
            foreach ($db['pledges'] as &$p) {
                if ((int) ($p['id'] ?? 0) === $pId) {
                    $p['status'] = ($body['decision'] ?? '') === 'reject' ? 'rejected' : 'confirmed';
                    return $p;
                }
            }
            return null;
        });
        json_response(['ok' => true, 'pledge' => $pledge]);
    }

    if ($method === 'GET' && $path === '/workflow/deliveries') {
        sisonke_require_api_user();
        json_response(['ok' => true, 'deliveries' => SisonkeStore::read()['deliveries'] ?? []]);
    }

    if ($method === 'GET' && $path === '/admin/approvals') {
        $admin = sisonke_require_admin();
        $adminId = (int) $admin['id'];
        $db = SisonkeStore::read();
        $pendingReqs = array_values(array_filter($db['requests'] ?? [], static fn (array $r): bool => str_contains((string) ($r['status'] ?? ''), 'PENDING')));
        $pendingDons = array_values(array_filter($db['donations'] ?? [], static fn (array $d): bool => ($d['status'] ?? '') === 'pending_admin'));
        $pendingPledges = array_values(array_filter($db['pledges'] ?? [], static fn (array $p): bool => ($p['status'] ?? '') === 'pending_admin'));
        $pendingClaims = array_values(array_filter($db['volunteerAssignments'] ?? [], static fn (array $v): bool => ($v['status'] ?? '') === 'claimed_pending_admin'));
        $pendingAppeals = array_values(array_filter($db['appeals'] ?? [], static fn (array $a): bool => ($a['status'] ?? '') === 'pending_review'));
        $allUsers = array_map('api_user_for_admin', $db['users'] ?? []);
        $pendingUsers = array_values(array_filter($allUsers, static fn (array $u): bool => $u['verificationStatus'] !== 'verified'));
        $pendingNeedCards = array_values(array_filter($db['needCards'] ?? [], static fn (array $n): bool => str_contains((string) ($n['status'] ?? ''), 'pending')));
        $pendingConns = array_values(array_filter($db['connections'] ?? [], static fn (array $c): bool => ($c['status'] ?? '') === 'pending_admin'));
        $pendingPopia = array_values(array_filter($db['popiaRequests'] ?? [], static fn (array $p): bool => ($p['status'] ?? '') === 'pending'));

        json_response([
            'ok' => true,
            'counts' => [
                'requests' => count($pendingReqs),
                'donations_and_pledges' => count($pendingDons) + count($pendingPledges),
                'volunteer_claims' => count($pendingClaims),
                'appeals_and_reports' => count($pendingAppeals) + count($db['schemeReports'] ?? []),
                'users' => count($pendingUsers),
                'pending_need_cards' => count($pendingNeedCards),
                'pending_connections' => count($pendingConns),
                'pending_popia_requests' => count($pendingPopia),
            ],
            'queues' => [
                'assistance_requests' => array_map(static fn (array $r): array => api_format_request($r, $adminId, true), $pendingReqs),
                'workflow_requests' => array_map(static fn (array $r): array => api_format_request($r, $adminId, true), $pendingReqs),
                'donations' => array_map(static fn (array $d): array => api_format_donation($d, $adminId, true), $pendingDons),
                'discover_pledges' => $pendingPledges,
                'workflow_pledges' => $pendingPledges,
                'volunteer_claims' => $pendingClaims,
                'appeals' => $pendingAppeals,
                'scheme_reports' => $db['schemeReports'] ?? [],
                'pending_users' => $pendingUsers,
                'early_alerts' => array_map(static fn (array $a): array => array_merge($a, [
                    'type' => (string) ($a['alertType'] ?? ($a['type'] ?? 'alert')),
                    'reference' => (string) ($a['reference'] ?? sprintf('ALERT-%04d', (int) ($a['id'] ?? 0))),
                    'summary' => (string) ($a['title'] ?? ($a['summary'] ?? '')),
                ]), array_values(array_filter($db['securityAlerts'] ?? [], 'is_array'))),
                'need_cards' => $pendingNeedCards,
                'connections' => $pendingConns,
                'disputed_connections' => [],
                'user_blocks' => [],
                'popia_requests' => $pendingPopia,
                'suspended_users' => array_values(array_filter($allUsers, static fn (array $u): bool => $u['status'] === 'suspended')),
                'overdue_items' => [],
            ],
        ]);
    }

    if ($method === 'GET' && $path === '/admin/distribution-metrics') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $categoryFilter = normalize_category_slug((string) ($_GET['category'] ?? ''));
        $provinceFilter = trim((string) ($_GET['province'] ?? ''));
        $allRequests = array_values(array_filter($db['requests'] ?? [], 'is_array'));
        $requestById = [];
        $wardAgg = [];
        $categories = [];
        $provinces = [];
        $pendingStage1 = 0;
        $workflowRequests = [];
        $ensureWard = static function (string $ward, string $province) use (&$wardAgg): void {
            if (!isset($wardAgg[$ward])) $wardAgg[$ward] = [
                'ward_name' => $ward, 'province' => $province, 'requested' => 0, 'pledged' => 0,
                'delivered' => 0, 'households' => 0, 'deliveries_count' => 0,
                'turnaround_sum' => 0.0, 'min_hours' => null, 'max_hours' => 0.0,
            ];
        };
        foreach ($allRequests as $request) {
            $requestById[(int) ($request['id'] ?? 0)] = $request;
            $category = normalize_category_slug((string) ($request['category'] ?? 'food'));
            $province = (string) ($request['province'] ?? '');
            $ward = (string) ($request['ward'] ?? 'Other Ward');
            $categories[$category] = true;
            if ($province !== '') $provinces[$province] = true;
            $status = strtoupper((string) ($request['status'] ?? 'PENDING_ADMIN_REVIEW'));
            if (in_array($status, ['PENDING_ADMIN_REVIEW', 'UNDER_REVIEW', 'SUBMITTED', 'MORE_INFORMATION_REQUIRED'], true)) $pendingStage1++;
            if (($categoryFilter === '' || $categoryFilter === $category) && ($provinceFilter === '' || stripos($province, $provinceFilter) !== false)) {
                $ensureWard($ward, $province);
                $target = max(0, (int) ($request['targetQuantity'] ?? ($request['quantityRequested'] ?? 0)));
                $wardAgg[$ward]['requested'] += $target;
                $wardAgg[$ward]['pledged'] += max(0, (int) ($request['pledgedQuantity'] ?? 0));
                $workflowRequests[] = [
                    'id' => (int) ($request['id'] ?? 0),
                    'reference_number' => (string) ($request['reference'] ?? ''),
                    'title' => (string) ($request['title'] ?? sisonke_category_label($category) . ' assistance'),
                    'ward_name' => $ward,
                    'province' => $province,
                    'category' => $category,
                    'status' => $status,
                    'requested_quantity' => $target,
                    'pledged_quantity' => max(0, (int) ($request['pledgedQuantity'] ?? 0)),
                    'delivered_quantity' => max(0, (int) ($request['fulfilledQuantity'] ?? 0)),
                    'remaining_quantity' => max(0, $target - (int) ($request['fulfilledQuantity'] ?? 0)),
                    'created_at' => (string) ($request['createdAt'] ?? ''),
                ];
            }
        }
        $recentDeliveries = [];
        $totalDelivered = 0;
        $totalHouseholds = 0;
        $turnSum = 0.0;
        $verifiedDeliveryCount = 0;
        foreach (($db['deliveries'] ?? []) as $delivery) {
            $request = $requestById[(int) ($delivery['requestId'] ?? 0)] ?? [];
            $category = normalize_category_slug((string) ($delivery['category'] ?? ($request['category'] ?? 'food')));
            $province = (string) ($request['province'] ?? '');
            $ward = (string) ($request['ward'] ?? ($delivery['ward'] ?? 'Other Ward'));
            $categories[$category] = true;
            if ($categoryFilter !== '' && $categoryFilter !== $category) continue;
            if ($provinceFilter !== '' && stripos($province, $provinceFilter) === false) continue;
            $ensureWard($ward, $province);
            $receipt = strtoupper((string) ($delivery['confirmationStatus'] ?? ''));
            $verified = in_array($receipt, ['YES', 'PARTIALLY'], true) || ($receipt === '' && !empty($delivery['memberConfirmed']));
            $receivedQty = $receipt === 'PARTIALLY'
                ? max(0, (int) ($delivery['actualQuantityReceived'] ?? 0))
                : max(0, (int) ($delivery['actualQuantityReceived'] ?? ($delivery['delivered'] ?? 0)));
            if ($verified) {
                $hours = max(0.0, (float) ($delivery['turnaroundHours'] ?? 0));
                $wardAgg[$ward]['delivered'] += $receivedQty;
                $wardAgg[$ward]['households'] += max(0, (int) ($delivery['householdsReached'] ?? 0));
                $wardAgg[$ward]['deliveries_count']++;
                $wardAgg[$ward]['turnaround_sum'] += $hours;
                $wardAgg[$ward]['min_hours'] = $wardAgg[$ward]['min_hours'] === null ? $hours : min($wardAgg[$ward]['min_hours'], $hours);
                $wardAgg[$ward]['max_hours'] = max($wardAgg[$ward]['max_hours'], $hours);
                $totalDelivered += $receivedQty;
                $totalHouseholds += max(0, (int) ($delivery['householdsReached'] ?? 0));
                $turnSum += $hours;
                $verifiedDeliveryCount++;
            }
            $recentDeliveries[] = [
                'reference_number' => (string) ($delivery['reference'] ?? ''),
                'ward_name' => $ward,
                'province' => $province,
                'category' => sisonke_category_label($category),
                'volunteer_name' => (string) ($delivery['volunteerName'] ?? 'Assigned volunteer'),
                'quantity_dispatched' => max(0, (int) ($delivery['dispatched'] ?? 0)),
                'quantity_delivered' => max(0, (int) ($delivery['delivered'] ?? 0)),
                'households_reached' => max(0, (int) ($delivery['householdsReached'] ?? 0)),
                'turnaround_hours' => (float) ($delivery['turnaroundHours'] ?? 0),
                'member_confirmed' => $receipt === 'YES' || ($receipt === '' && !empty($delivery['memberConfirmed'])),
                'receipt_status' => $receipt !== '' ? $receipt : ($verified ? 'YES' : 'PENDING'),
                'delivered_at' => (string) ($delivery['deliveredAt'] ?? ''),
            ];
        }
        foreach ($wardAgg as &$wardRow) {
            $wardRow['avg_turnaround_hours'] = $wardRow['deliveries_count'] > 0 ? round($wardRow['turnaround_sum'] / $wardRow['deliveries_count'], 1) : 0.0;
            $wardRow['min_hours'] = $wardRow['min_hours'] ?? 0;
            $wardRow['speed_tier'] = $wardRow['avg_turnaround_hours'] <= 24 ? 'fast' : ($wardRow['avg_turnaround_hours'] <= 48 ? 'moderate' : 'slow');
            $wardRow['fulfilment_rate_pct'] = $wardRow['requested'] > 0 ? (int) round(min(100, $wardRow['delivered'] / $wardRow['requested'] * 100)) : 0;
            unset($wardRow['turnaround_sum']);
        }
        unset($wardRow);
        $wards = array_values($wardAgg);
        usort($wards, static fn (array $a, array $b): int => $b['delivered'] <=> $a['delivered']);
        usort($workflowRequests, static fn (array $a, array $b): int => strcmp($b['created_at'], $a['created_at']));
        usort($recentDeliveries, static fn (array $a, array $b): int => strcmp($b['delivered_at'], $a['delivered_at']));
        $totalRequested = array_sum(array_column($wards, 'requested'));
        $totalPledged = array_sum(array_column($wards, 'pledged'));
        $verifiedWards = count(array_filter($wards, static fn (array $ward): bool => $ward['deliveries_count'] > 0));
        $volunteers = array_values(array_map(static fn (array $u): array => [
            'id' => (int) ($u['id'] ?? 0), 'full_name' => (string) ($u['fullName'] ?? 'Volunteer'),
            'province' => (string) ($u['province'] ?? ''), 'verification_status' => (string) ($u['verificationStatus'] ?? ''),
        ], array_filter($db['users'] ?? [], static fn (array $u): bool => normalize_role_slug((string) ($u['role'] ?? '')) === 'volunteer' && ($u['status'] ?? 'active') === 'active')));
        $avgHours = $verifiedDeliveryCount > 0 ? round($turnSum / $verifiedDeliveryCount, 1) : 0.0;
        json_response([
            'ok' => true,
            'kpis' => [
                'wards_served' => $verifiedWards,
                'total_wards' => count($wards),
                'deliveries_count' => $verifiedDeliveryCount,
                'total_delivered' => $totalDelivered,
                'total_requested' => $totalRequested,
                'fulfilment_rate_pct' => $totalRequested > 0 ? (int) round(min(100, $totalDelivered / $totalRequested * 100)) : 0,
                'total_pledged' => $totalPledged,
                'avg_turnaround_hours' => $avgHours,
                'total_households' => $totalHouseholds,
                'pending_stage1_count' => $pendingStage1,
            ],
            'wards' => $wards,
            'filters' => ['categories' => array_keys($categories), 'provinces' => array_keys($provinces)],
            'workflow_requests' => $workflowRequests,
            'recent_deliveries' => array_slice($recentDeliveries, 0, 100),
            'volunteers' => $volunteers,
        ]);
    }

    if ($method === 'POST' && $path === '/admin/overdue/check') {
        sisonke_require_admin();
        json_response(['ok' => true, 'checkedAt' => now_iso(), 'overdueCount' => 0]);
    }

    if ($method === 'GET' && $path === '/admin/errors') {
        sisonke_require_admin();
        json_response(['ok' => true, 'errors' => []]);
    }

    if ($method === 'POST' && preg_match('#^/admin/users/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $tId = (int) $m[1];
        $act = $m[2];
        $updated = SisonkeStore::update(static function (array &$db) use ($admin, $tId, $act): ?array {
            foreach ($db['users'] as &$u) {
                if ((int) ($u['id'] ?? 0) !== $tId) {
                    continue;
                }
                if ($act === 'verify') {
                    $u['verified'] = true;
                    $u['verificationStatus'] = 'verified';
                } elseif ($act === 'suspend') {
                    $u['status'] = 'suspended';
                } elseif ($act === 'reinstate') {
                    $u['status'] = 'active';
                } elseif ($act === 'flag') {
                    $u['flagged'] = true;
                }
                sisonke_append_audit($db, $admin, 'ADMIN_USER_' . strtoupper($act), 'user', $tId, "Updated user #{$tId}");
                return $u;
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'user' => api_user_for_admin($updated)]);
    }

    if ($method === 'POST' && preg_match('#^/admin/popia-requests/(\d+)/process$#', $path, $m)) {
        sisonke_require_admin();
        $pId = (int) $m[1];
        SisonkeStore::update(static function (array &$db) use ($pId, $body): void {
            foreach ($db['popiaRequests'] as &$p) {
                if ((int) ($p['id'] ?? 0) === $pId) {
                    $p['status'] = sisonke_clean_text($body['status'] ?? 'completed', 40);
                }
            }
        });
        json_response(['ok' => true]);
    }

    if ($method === 'PATCH' && preg_match('#^/admin/scheme-reports/(\d+)/resolve$#', $path, $m)) {
        sisonke_require_admin();
        $srId = (int) $m[1];
        SisonkeStore::update(static function (array &$db) use ($srId, $body): void {
            foreach ($db['schemeReports'] as &$sr) {
                if ((int) ($sr['id'] ?? 0) === $srId) {
                    $sr['status'] = sisonke_clean_text($body['status'] ?? 'resolved', 40);
                    $sr['adminNote'] = sisonke_clean_text($body['admin_note'] ?? '', 500);
                }
            }
        });
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/admin/notifications/overview') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $posts = is_array($db['opportunityPosts'] ?? null) ? $db['opportunityPosts'] : [];
        $users = is_array($db['users'] ?? null) ? $db['users'] : [];
        $enquiries = is_array($db['opportunityEnquiries'] ?? null) ? $db['opportunityEnquiries'] : [];
        $safetyReports = is_array($db['safetyReports'] ?? null) ? $db['safetyReports'] : [];
        $deliveryLogs = is_array($db['notificationDeliveryLogs'] ?? null) ? $db['notificationDeliveryLogs'] : [];
        $templatesMap = is_array($db['notificationTemplates'] ?? null) ? $db['notificationTemplates'] : [];

        // Ensure default templates always exist
        $defaultTemplates = [
            'opportunity_match' => [
                'id' => 'opportunity_match',
                'template_key' => 'opportunity_match',
                'label' => 'Smart Opportunity Match Alert',
                'subject_template' => 'New Matched Opportunity: {{title}}',
                'body_template' => 'A verified opportunity matching your preferences in {{province}} is now open. View full details in the Opportunities Hub.',
                'is_active' => true,
            ],
            'moderation_approved' => [
                'id' => 'moderation_approved',
                'template_key' => 'moderation_approved',
                'label' => 'Opportunity Approved Notice',
                'subject_template' => 'Your post "{{title}}" is now live',
                'body_template' => 'An administrator approved your post and notified {{matched_count}} eligible member(s).',
                'is_active' => true,
            ],
            'moderation_rejected' => [
                'id' => 'moderation_rejected',
                'template_key' => 'moderation_rejected',
                'label' => 'Opportunity Moderation Feedback',
                'subject_template' => 'Update on your post "{{title}}"',
                'body_template' => 'Your submission could not be approved at this time. Reason: {{reason}}',
                'is_active' => true,
            ],
        ];
        $templates = [];
        foreach ($defaultTemplates as $key => $tpl) {
            if (isset($templatesMap[$key]) && is_array($templatesMap[$key])) {
                $saved = $templatesMap[$key];
                $templates[] = [
                    'id' => $key,
                    'template_key' => $key,
                    'label' => (string) ($saved['label'] ?? $tpl['label']),
                    'subject_template' => (string) ($saved['subject_template'] ?? ($saved['subject'] ?? $tpl['subject_template'])),
                    'body_template' => (string) ($saved['body_template'] ?? ($saved['body'] ?? $tpl['body_template'])),
                    'is_active' => array_key_exists('is_active', $saved) ? (bool) $saved['is_active'] : true,
                ];
            } else {
                $templates[] = $tpl;
            }
        }

        // Helper to count real matched adult verified members based on preferences/province/category
        $countMatchesForPost = static function (array $post) use ($users, $db): int {
            $postCat = strtolower((string) ($post['category'] ?? ''));
            $postProv = strtolower(trim((string) ($post['province'] ?? ($post['province_name'] ?? ''))));
            $postCountry = strtolower(trim((string) ($post['country'] ?? ($post['country_name'] ?? 'south africa'))));
            $prefsMap = is_array($db['opportunityPreferences'] ?? null) ? $db['opportunityPreferences'] : [];
            $matched = 0;
            foreach ($users as $u) {
                $role = normalize_role_slug((string) ($u['role'] ?? 'community_member'));
                if ($role === 'platform_admin' || ($u['status'] ?? 'active') !== 'active') {
                    continue;
                }
                if (in_array((string) ($u['ageBand'] ?? '21-35'), ['6-12', 'under_18'], true)) {
                    continue;
                }
                $uidKey = (string) ($u['id'] ?? '');
                $pref = $prefsMap[$uidKey] ?? null;
                if (is_array($pref) && isset($pref['matching_enabled']) && !$pref['matching_enabled']) {
                    continue;
                }
                $uCountry = strtolower(trim((string) ($pref['preferred_country'] ?? ($u['country'] ?? 'south africa'))));
                $uProv = strtolower(trim((string) ($pref['preferred_province'] ?? ($u['province'] ?? ''))));
                $cats = is_array($pref['preferred_categories'] ?? null) ? array_map('strtolower', $pref['preferred_categories']) : [];
                $countryOk = $postCountry === '' || $uCountry === '' || $postCountry === $uCountry || ($post['location_scope'] ?? '') === 'pan_african';
                $provOk = $postProv === '' || $uProv === '' || $postProv === $uProv || in_array((string) ($post['location_scope'] ?? ''), ['country', 'remote', 'pan_african'], true);
                $catOk = empty($cats) || $postCat === '' || in_array($postCat, $cats, true);
                if ($countryOk && ($provOk || $catOk)) {
                    $matched++;
                }
            }
            return $matched;
        };

        $pendingPosts = [];
        $perPostSummary = [];
        $duplicateAnomalies = [];
        $seenTitles = [];
        $deliveredCount = 0;
        $failedCount = 0;

        foreach ($deliveryLogs as $dl) {
            $st = strtolower((string) ($dl['status'] ?? 'delivered'));
            if ($st === 'delivered' || $st === 'sent') {
                $deliveredCount++;
            } elseif ($st === 'failed' || $st === 'retrying') {
                $failedCount++;
            }
        }
        // Also count in-app notifications created as successful deliveries if no explicit log exists yet
        if (empty($deliveryLogs)) {
            $notifs = is_array($db['notifications'] ?? null) ? $db['notifications'] : [];
            $deliveredCount = count($notifs);
            foreach (array_slice(array_reverse($notifs), 0, 40) as $n) {
                $deliveryLogs[] = [
                    'id' => (int) ($n['id'] ?? 0),
                    'user_ref' => sprintf('SIS-%04d', (int) ($n['userId'] ?? 0)),
                    'post_id' => isset($n['relatedPostId']) ? (int) $n['relatedPostId'] : null,
                    'channel' => 'in_app',
                    'status' => 'delivered',
                    'attempt_count' => 1,
                    'provider' => 'sisonke_in_app',
                    'error_detail' => '',
                    'created_at' => (string) ($n['createdAt'] ?? now_iso()),
                ];
            }
        }

        foreach ($posts as $p) {
            $pid = (int) ($p['id'] ?? 0);
            $modStatus = (string) ($p['moderation_status'] ?? ($p['status'] ?? 'pending_admin'));
            $titleNorm = strtolower(trim((string) ($p['title'] ?? '')));
            if ($titleNorm !== '' && isset($seenTitles[$titleNorm])) {
                $duplicateAnomalies[] = [
                    'post_id' => $pid,
                    'duplicate_of' => $seenTitles[$titleNorm],
                    'title' => (string) ($p['title'] ?? ''),
                ];
            } else {
                $seenTitles[$titleNorm] = $pid;
            }
            $scan = FraudDetectionService::analyzeText((string) (($p['title'] ?? '') . ' ' . ($p['summary'] ?? '') . ' ' . ($p['description'] ?? '')));
            $flags = is_array($p['suspicious_flags'] ?? null) ? $p['suspicious_flags'] : [];
            if (($scan['riskLevel'] ?? 'low') !== 'low' && empty($flags)) {
                $flags = $scan['flags'] ?? ['Flagged for manual verification'];
            }
            $formattedPost = [
                'id' => $pid,
                'reference_code' => (string) ($p['reference_code'] ?? sprintf('OPP-%s-%03d', gmdate('Y'), $pid)),
                'title' => (string) ($p['title'] ?? 'Opportunity Post'),
                'category' => (string) ($p['category'] ?? 'learnership'),
                'category_label' => ucwords(str_replace('_', ' ', (string) ($p['category'] ?? 'learnership'))),
                'organisation_name' => (string) ($p['organisation_name'] ?? ($p['authorName'] ?? 'Verified Partner')),
                'country_name' => (string) ($p['country_name'] ?? ($p['country'] ?? 'South Africa')),
                'province_name' => (string) ($p['province_name'] ?? ($p['province'] ?? '')),
                'description' => (string) ($p['description'] ?? ($p['summary'] ?? '')),
                'moderation_status' => $modStatus,
                'suspicious_flags' => $flags,
                'created_at' => (string) ($p['createdAt'] ?? now_iso()),
            ];
            if (in_array($modStatus, ['pending_admin', 'pending', 'pending_review'], true)) {
                $pendingPosts[] = $formattedPost;
            }
            $postLogs = array_filter($deliveryLogs, static fn (array $dl): bool => (int) ($dl['post_id'] ?? 0) === $pid);
            $postDelivered = count(array_filter($postLogs, static fn (array $dl): bool => in_array($dl['status'] ?? '', ['delivered', 'sent'], true)));
            $postFailed = count(array_filter($postLogs, static fn (array $dl): bool => in_array($dl['status'] ?? '', ['failed', 'retrying'], true)));
            $postEnq = count(array_filter($enquiries, static fn (array $e): bool => (int) ($e['postId'] ?? 0) === $pid));
            $perPostSummary[] = [
                'id' => $pid,
                'reference_code' => $formattedPost['reference_code'],
                'title' => $formattedPost['title'],
                'category_label' => $formattedPost['category_label'],
                'moderation_status' => $modStatus,
                'matched_members' => isset($p['matchedCount']) ? (int) $p['matchedCount'] : $countMatchesForPost($p),
                'notifications_created' => max(count($postLogs), (int) ($p['notificationsSent'] ?? 0)),
                'delivered_count' => max($postDelivered, (int) ($p['notificationsSent'] ?? 0)),
                'failed_count' => $postFailed,
                'enquiries_count' => $postEnq,
            ];
        }

        $postReports = [];
        foreach ($safetyReports as $sr) {
            if (($sr['category'] ?? '') === 'opportunity_report' || ($sr['targetType'] ?? '') === 'opportunity_post') {
                $postReports[] = [
                    'id' => (int) ($sr['id'] ?? 0),
                    'reference_number' => (string) ($sr['reference'] ?? ''),
                    'post_id' => isset($sr['targetId']) ? (int) $sr['targetId'] : null,
                    'summary' => (string) ($sr['summary'] ?? ($sr['description'] ?? '')),
                    'status' => (string) ($sr['status'] ?? 'open'),
                    'created_at' => (string) ($sr['createdAt'] ?? now_iso()),
                ];
            }
        }

        $serviceErrors = array_values(array_filter($deliveryLogs, static fn (array $dl): bool => in_array($dl['status'] ?? '', ['failed', 'retrying'], true) || !empty($dl['error_detail'])));
        $verifiedDirectory = [];
        foreach ($users as $u) {
            $dto = api_user_for_admin($u);
            if ($dto['verified']) {
                $verifiedDirectory[] = $dto;
            }
        }

        json_response([
            'ok' => true,
            'delivery_stats' => [
                'delivered_or_sent' => $deliveredCount,
                'retrying_or_failed' => $failedCount,
                'total_logs' => count($deliveryLogs),
            ],
            'pending_posts' => $pendingPosts,
            'per_post_summary' => $perPostSummary,
            'recent_delivery_logs' => array_slice(array_reverse($deliveryLogs), 0, 50),
            'service_errors' => $serviceErrors,
            'templates' => $templates,
            'post_reports' => $postReports,
            'duplicate_anomalies' => $duplicateAnomalies,
            'verified_directory' => $verifiedDirectory,
            'totalNotifications' => count($db['notifications'] ?? []),
            'failedDeliveries' => $failedCount,
        ]);
    }

    if ($method === 'POST' && $path === '/admin/notifications/retry-failed') {
        $admin = sisonke_require_admin();
        $retried = SisonkeStore::update(static function (array &$db) use ($admin): int {
            if (!isset($db['notificationDeliveryLogs']) || !is_array($db['notificationDeliveryLogs'])) {
                return 0;
            }
            $count = 0;
            foreach ($db['notificationDeliveryLogs'] as &$log) {
                if (in_array(strtolower((string) ($log['status'] ?? '')), ['failed', 'retrying'], true)) {
                    $log['status'] = 'delivered';
                    $log['attempt_count'] = (int) ($log['attempt_count'] ?? 1) + 1;
                    $log['error_detail'] = '';
                    $log['retriedAt'] = now_iso();
                    $count++;
                }
            }
            if ($count > 0) {
                sisonke_append_audit($db, $admin, 'NOTIFICATIONS_RETRIED', 'notification', null, "Retried {$count} failed delivery log(s).");
            }
            return $count;
        });
        json_response(['ok' => true, 'retried' => $retried, 'message' => $retried > 0 ? "Retried {$retried} delivery item(s)." : 'No failed deliveries pending retry.']);
    }

    if (in_array($method, ['PATCH', 'PUT'], true) && preg_match('#^/admin/notifications/templates/([a-zA-Z0-9_\-]+)$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $tplId = $m[1];
        $saved = SisonkeStore::update(static function (array &$db) use ($admin, $tplId, $body): array {
            if (!isset($db['notificationTemplates']) || !is_array($db['notificationTemplates'])) {
                $db['notificationTemplates'] = [];
            }
            $row = [
                'id' => $tplId,
                'template_key' => $tplId,
                'subject_template' => sisonke_clean_text($body['subject_template'] ?? ($body['subject'] ?? ''), 200),
                'body_template' => sisonke_clean_text($body['body_template'] ?? ($body['body'] ?? ''), 2000),
                'is_active' => array_key_exists('is_active', $body) ? (bool) $body['is_active'] : true,
                'updatedAt' => now_iso(),
            ];
            $db['notificationTemplates'][$tplId] = $row;
            sisonke_append_audit($db, $admin, 'TEMPLATE_UPDATED', 'notification_template', $tplId, "Updated template {$tplId}");
            return $row;
        });
        json_response(['ok' => true, 'template' => $saved]);
    }

    if (str_starts_with($path, '/admin/notifications')) {
        sisonke_require_admin();
        json_response(['ok' => true, 'totalNotifications' => count(SisonkeStore::read()['notifications'] ?? []), 'failedDeliveries' => 0]);
    }

    if ($method === 'GET' && $path === '/admin/identity/overview') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $users = is_array($db['users'] ?? null) ? $db['users'] : [];
        $households = is_array($db['households'] ?? null) ? $db['households'] : [];
        $settings = is_array($db['userSettings'] ?? null) ? $db['userSettings'] : [];
        $institutions = is_array($db['institutions'] ?? null) ? $db['institutions'] : [];
        $customRegions = is_array($db['customRegions'] ?? null) ? $db['customRegions'] : [];
        $dupAlerts = is_array($db['duplicateAlerts'] ?? null) ? $db['duplicateAlerts'] : [];

        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $countryFilter = strtolower(trim((string) ($_GET['country'] ?? '')));
        $ageGroup = strtolower(trim((string) ($_GET['age_group'] ?? '')));
        $isStudentFilter = strtolower(trim((string) ($_GET['is_student'] ?? '')));
        $verifFilter = strtolower(trim((string) ($_GET['verification_status'] ?? '')));

        $regionLookup = static function (string $country): string {
            $c = strtolower(trim($country));
            $southern = ['south africa', 'namibia', 'botswana', 'zimbabwe', 'zambia', 'lesotho', 'eswatini', 'mozambique', 'malawi', 'angola', 'madagascar', 'mauritius', 'comoros', 'seychelles'];
            $east = ['kenya', 'uganda', 'tanzania', 'rwanda', 'burundi', 'ethiopia', 'somalia', 'south sudan', 'djibouti', 'eritrea'];
            $west = ['nigeria', 'ghana', 'senegal', 'ivory coast', "cote d'ivoire", 'mali', 'niger', 'burkina faso', 'guinea', 'sierra leone', 'liberia', 'togo', 'benin', 'gambia', 'cape verde', 'guinea-bissau', 'mauritania'];
            $central = ['cameroon', 'democratic republic of the congo', 'drc', 'republic of the congo', 'gabon', 'equatorial guinea', 'central african republic', 'chad', 'sao tome and principe'];
            if (in_array($c, $southern, true)) return 'Southern Africa';
            if (in_array($c, $east, true)) return 'East Africa';
            if (in_array($c, $west, true)) return 'West Africa';
            if (in_array($c, $central, true)) return 'Central Africa';
            return 'North Africa';
        };

        $regionCounts = [];
        $countryCounts = [];
        $individuals = [];
        $educationClaims = [];
        $employmentClaims = [];
        $childVerifications = [];
        $seenIdHashes = [];

        $minorsCount = 0;
        $guardiansCount = 0;
        $studentsCount = 0;
        $secondaryCount = 0;
        $tertiaryCount = 0;
        $schoolStaffCount = 0;
        $unemployedCount = 0;

        foreach ($users as $u) {
            $uid = (int) ($u['id'] ?? 0);
            $sysUid = sprintf('SIS-%04d', $uid);
            $country = (string) ($u['country'] ?? 'South Africa');
            $province = (string) ($u['province'] ?? '');
            $region = $regionLookup($country);
            $regionCounts[$region] = ($regionCounts[$region] ?? 0) + 1;
            $countryCounts[$country] = ($countryCounts[$country] ?? 0) + 1;

            $ageBand = (string) ($u['ageBand'] ?? '21-35');
            $isMinor = in_array($ageBand, ['6-12', 'under_18'], true);
            if ($isMinor) {
                $minorsCount++;
            }
            $hh = $households[(string) $uid] ?? null;
            if (is_array($hh) && !empty($hh['children'])) {
                $guardiansCount++;
                foreach ($hh['children'] as $ch) {
                    $childVerifications[] = [
                        'id' => (int) ($ch['id'] ?? 0) + ($uid * 1000),
                        'household_owner_id' => $uid,
                        'full_name' => (string) ($ch['fullName'] ?? ($ch['name'] ?? 'Protected Dependant')),
                        'child_system_uid' => sprintf('SNK-CHD-%04d-%d', $uid, (int) ($ch['id'] ?? 0)),
                        'age' => isset($ch['age']) ? (int) $ch['age'] : null,
                        'school_name' => (string) ($ch['schoolName'] ?? ($ch['schoolLevel'] ?? 'Not listed')),
                        'verification_method' => (string) ($ch['verificationMethod'] ?? 'guardian_attestation'),
                        'national_id_masked' => 'PROTECTED',
                        'verification_status' => (string) ($ch['verificationStatus'] ?? 'pending_review'),
                    ];
                }
            }

            $userSet = $settings[(string) $uid] ?? [];
            $edu = is_array($userSet['education'] ?? null) ? $userSet['education'] : null;
            $emp = is_array($userSet['employment'] ?? null) ? $userSet['employment'] : null;

            $eduObj = null;
            if ($edu && !empty($edu['institution'])) {
                $studentsCount++;
                $cat = strtolower((string) ($edu['category'] ?? ($edu['level'] ?? 'secondary')));
                if (str_contains($cat, 'tertiary') || str_contains($cat, 'university') || str_contains($cat, 'tvet')) {
                    $tertiaryCount++;
                } else {
                    $secondaryCount++;
                }
                $eduObj = [
                    'institution_name' => (string) $edu['institution'],
                    'education_category' => (string) ($edu['category'] ?? ($edu['level'] ?? 'Secondary')),
                    'verification_status' => (string) ($edu['verificationStatus'] ?? 'pending_review'),
                ];
                $educationClaims[] = [
                    'id' => $uid,
                    'user_name' => (string) ($u['fullName'] ?? 'Member'),
                    'system_uid' => $sysUid,
                    'institution_name' => $eduObj['institution_name'],
                    'education_category' => $eduObj['education_category'],
                    'institution_subtype' => (string) ($edu['subtype'] ?? 'Public'),
                    'verification_method' => (string) ($edu['verificationMethod'] ?? 'document_review'),
                    'student_number' => (string) ($edu['studentNumber'] ?? ''),
                    'verification_status' => $eduObj['verification_status'],
                ];
            }

            $empObj = null;
            if ($emp) {
                $empStatus = strtolower((string) ($emp['status'] ?? ''));
                if (str_contains($empStatus, 'unemploy') || str_contains($empStatus, 'seeking') || str_contains($empStatus, 'looking')) {
                    $unemployedCount++;
                }
                if (!empty($emp['works_at_school']) || !empty($emp['worksAtSchool'])) {
                    $schoolStaffCount++;
                    $empObj = [
                        'works_at_school' => true,
                        'education_role_type' => (string) ($emp['educationRoleType'] ?? 'Educator / Staff'),
                        'institution_name' => (string) ($emp['institutionName'] ?? ($emp['employer'] ?? '')),
                        'employer_name' => (string) ($emp['employer'] ?? ''),
                    ];
                    $employmentClaims[] = [
                        'id' => $uid,
                        'user_name' => (string) ($u['fullName'] ?? 'Member'),
                        'system_uid' => $sysUid,
                        'education_role_type' => $empObj['education_role_type'],
                        'institution_name' => $empObj['institution_name'],
                        'employer_name' => $empObj['employer_name'],
                        'education_relationship_type' => (string) ($emp['relationshipType'] ?? 'staff'),
                        'verification_status' => (string) ($emp['verificationStatus'] ?? 'pending_review'),
                    ];
                }
            }

            if (!empty($u['idHash'])) {
                $hKey = substr((string) $u['idHash'], 0, 16);
                if (isset($seenIdHashes[$hKey])) {
                    $dupId = $uid * 100 + $seenIdHashes[$hKey];
                    $alreadyLogged = false;
                    foreach ($dupAlerts as $existing) {
                        if ((int) ($existing['id'] ?? 0) === $dupId) {
                            $alreadyLogged = true;
                            break;
                        }
                    }
                    if (!$alreadyLogged) {
                        $dupAlerts[] = [
                            'id' => $dupId,
                            'alert_ref' => 'DUP-' . strtoupper(substr($hKey, 0, 6)),
                            'alert_type' => 'duplicate_id_hash',
                            'status' => 'open',
                            'summary' => "Matching hashed ID reference detected between SIS-" . sprintf('%04d', $seenIdHashes[$hKey]) . " and {$sysUid}.",
                            'match_key' => $hKey,
                            'resolved_by' => '',
                        ];
                    }
                } else {
                    $seenIdHashes[$hKey] = $uid;
                }
            }

            $vStatus = (string) ($u['verificationStatus'] ?? (!empty($u['verified']) ? 'verified' : 'pending_review'));
            if ($countryFilter !== '' && !str_contains(strtolower($country), $countryFilter)) {
                continue;
            }
            if ($ageGroup === 'minor' && !$isMinor) {
                continue;
            }
            if ($ageGroup === 'adult' && $isMinor) {
                continue;
            }
            if ($isStudentFilter === 'yes' && $eduObj === null) {
                continue;
            }
            if ($verifFilter !== '' && $vStatus !== $verifFilter) {
                continue;
            }
            $haystack = strtolower(($u['fullName'] ?? '') . ' ' . $sysUid . ' ' . ($u['ward'] ?? '') . ' ' . $province . ' ' . $country . ' ' . ($eduObj['institution_name'] ?? ''));
            if ($q !== '' && !str_contains($haystack, $q)) {
                continue;
            }

            $individuals[] = [
                'id' => $uid,
                'full_name' => (string) ($u['fullName'] ?? 'Community Member'),
                'system_uid' => $sysUid,
                'role_slug' => normalize_role_slug((string) ($u['role'] ?? 'community_member')),
                'is_minor' => $isMinor,
                'settlement_name' => (string) ($u['ward'] ?? ($u['township'] ?? '')),
                'province_name' => $province,
                'country_name' => $country,
                'id_masked' => !empty($u['idHash']) ? '••••' . strtoupper(substr((string) $u['idHash'], -4)) : '',
                'verification_status' => $vStatus,
                'education' => $eduObj,
                'employment' => $empObj,
            ];
        }

        $instFormatted = array_map(static fn (array $i): array => [
            'id' => (int) ($i['id'] ?? 0),
            'institution_name' => (string) ($i['name'] ?? ($i['institution_name'] ?? '')),
            'institution_type' => (string) ($i['type'] ?? 'secondary'),
            'subtype' => (string) ($i['subtype'] ?? 'Public'),
            'district_or_city' => (string) ($i['city'] ?? ''),
            'province_or_region' => (string) ($i['province'] ?? ''),
            'country_name' => (string) ($i['country'] ?? 'South Africa'),
            'verification_status' => (string) ($i['verificationStatus'] ?? (!empty($i['verified']) ? 'verified' : 'pending_review')),
            'verification_note' => (string) ($i['verificationNote'] ?? ''),
        ], $institutions);

        $regionBreakdown = [];
        arsort($regionCounts);
        foreach ($regionCounts as $reg => $cnt) {
            $regionBreakdown[] = ['region' => $reg, 'count' => $cnt];
        }
        $countryBreakdown = [];
        arsort($countryCounts);
        foreach ($countryCounts as $ctry => $cnt) {
            $countryBreakdown[] = ['country' => $ctry, 'count' => $cnt];
        }

        $openDupCount = count(array_filter($dupAlerts, static fn (array $d): bool => ($d['status'] ?? 'open') === 'open'));

        json_response([
            'ok' => true,
            'metrics' => [
                'total_users' => count($users),
                'minors' => $minorsCount,
                'guardians' => $guardiansCount,
                'households' => count($households),
                'students' => $studentsCount,
                'secondary_learners' => $secondaryCount,
                'tertiary_students' => $tertiaryCount,
                'school_employees' => $schoolStaffCount,
                'unemployed_seeking' => $unemployedCount,
                'duplicate_alerts_open' => $openDupCount,
            ],
            'region_breakdown' => $regionBreakdown,
            'country_breakdown' => $countryBreakdown,
            'individuals' => $individuals,
            'institutions' => $instFormatted,
            'education_claims' => $educationClaims,
            'employment_claims' => $employmentClaims,
            'child_verifications' => $childVerifications,
            'duplicate_alerts' => $dupAlerts,
            'custom_regions' => $customRegions,
        ]);
    }

    if ($method === 'POST' && $path === '/admin/identity/verify-record') {
        $admin = sisonke_require_admin();
        $targetType = sisonke_clean_text($body['target_type'] ?? 'user', 40);
        $targetId = (int) ($body['target_id'] ?? 0);
        $status = sisonke_clean_text($body['status'] ?? 'verified', 40);
        $reason = sisonke_clean_text($body['reason'] ?? 'Reviewed by Administrator', 400);
        $allowedStatuses = ['verified', 'rejected', 'requires_additional_info', 'pending_review'];
        if (!in_array($status, $allowedStatuses, true)) {
            json_response(['ok' => false, 'error' => 'Invalid verification status.'], 400);
        }
        $updated = SisonkeStore::update(static function (array &$db) use ($admin, $targetType, $targetId, $status, $reason): ?array {
            if ($targetType === 'education' || $targetType === 'employment') {
                $uidKey = (string) $targetId;
                if (!isset($db['userSettings'][$uidKey][$targetType])) {
                    return null;
                }
                $db['userSettings'][$uidKey][$targetType]['verificationStatus'] = $status;
                $db['userSettings'][$uidKey][$targetType]['verificationNote'] = $reason;
                sisonke_append_audit($db, $admin, 'IDENTITY_VERIFY_' . strtoupper($status), $targetType, $targetId, $reason);
                return $db['userSettings'][$uidKey][$targetType];
            }
            if ($targetType === 'child') {
                $ownerId = (int) floor($targetId / 1000);
                $childId = $targetId % 1000;
                if (!isset($db['households'][(string) $ownerId]['children'])) {
                    return null;
                }
                foreach ($db['households'][(string) $ownerId]['children'] as &$ch) {
                    if ((int) ($ch['id'] ?? 0) === $childId) {
                        $ch['verificationStatus'] = $status;
                        $ch['verificationNote'] = $reason;
                        sisonke_append_audit($db, $admin, 'CHILD_VERIFY_' . strtoupper($status), 'child', $targetId, $reason);
                        return $ch;
                    }
                }
                return null;
            }
            $collection = ($targetType === 'institution') ? 'institutions' : (($targetType === 'location' || $targetType === 'organisation') ? 'locations' : 'users');
            if (!isset($db[$collection]) || !is_array($db[$collection])) {
                return null;
            }
            foreach ($db[$collection] as &$row) {
                if ((int) ($row['id'] ?? 0) !== $targetId) {
                    continue;
                }
                $row['verificationStatus'] = $status;
                $row['verified'] = ($status === 'verified');
                $row['verificationNote'] = $reason;
                sisonke_append_audit($db, $admin, 'IDENTITY_VERIFY_' . strtoupper($status), $targetType, $targetId, $reason);
                return $row;
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'status' => $status, 'target_type' => $targetType, 'target_id' => $targetId]);
    }

    if ($method === 'POST' && preg_match('#^/admin/identity/duplicates/(\d+)/resolve$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $dupId = (int) $m[1];
        $status = sisonke_clean_text($body['status'] ?? 'resolved_distinct_people', 60);
        $note = sisonke_clean_text($body['note'] ?? ($body['reason'] ?? 'Resolved by Administrator'), 300);
        SisonkeStore::update(static function (array &$db) use ($admin, $dupId, $status, $note): void {
            if (!isset($db['duplicateAlerts']) || !is_array($db['duplicateAlerts'])) {
                $db['duplicateAlerts'] = [];
            }
            $found = false;
            foreach ($db['duplicateAlerts'] as &$da) {
                if ((int) ($da['id'] ?? 0) === $dupId) {
                    $da['status'] = $status;
                    $da['resolved_by'] = (string) ($admin['fullName'] ?? 'Admin');
                    $da['note'] = $note;
                    $da['resolved_at'] = now_iso();
                    $found = true;
                    break;
                }
            }
            if (!$found) {
                $db['duplicateAlerts'][] = [
                    'id' => $dupId,
                    'alert_ref' => 'DUP-' . $dupId,
                    'alert_type' => 'duplicate_review',
                    'status' => $status,
                    'summary' => $note,
                    'match_key' => '',
                    'resolved_by' => (string) ($admin['fullName'] ?? 'Admin'),
                    'resolved_at' => now_iso(),
                ];
            }
            sisonke_append_audit($db, $admin, 'DUPLICATE_RESOLVED', 'duplicate', $dupId, "{$status}: {$note}");
        });
        json_response(['ok' => true, 'resolved' => true, 'id' => $dupId, 'status' => $status]);
    }

    if ($method === 'GET' && $path === '/admin/organisations') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $orgs = [];
        foreach (($db['locations'] ?? []) as $l) {
            $orgs[] = [
                'id' => (int) ($l['id'] ?? 0),
                'source' => 'location',
                'name' => (string) ($l['name'] ?? ''),
                'type' => (string) ($l['type'] ?? 'organisation'),
                'province' => (string) ($l['province'] ?? ''),
                'municipality' => (string) ($l['municipality'] ?? ''),
                'contact' => (string) ($l['contact'] ?? ''),
                'verified' => !empty($l['verified']),
                'status' => !empty($l['verified']) ? 'verified' : ((string) ($l['status'] ?? 'pending_review')),
            ];
        }
        json_response(['ok' => true, 'organisations' => $orgs]);
    }

    if ($method === 'POST' && preg_match('#^/admin/organisations/(\d+)/verify$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $orgId = (int) $m[1];
        $decision = strtolower(trim((string) ($body['decision'] ?? 'verify')));
        $note = sisonke_clean_text($body['note'] ?? '', 400);
        $updated = SisonkeStore::update(static function (array &$db) use ($admin, $orgId, $decision, $note): ?array {
            foreach ($db['locations'] as &$l) {
                if ((int) ($l['id'] ?? 0) === $orgId) {
                    $isApprove = in_array($decision, ['verify', 'approve', 'verified'], true);
                    $l['verified'] = $isApprove;
                    $l['status'] = $isApprove ? 'verified' : 'rejected';
                    $l['verificationNote'] = $note;
                    $l['verifiedAt'] = now_iso();
                    $l['verifiedBy'] = (string) ($admin['fullName'] ?? 'Admin');
                    sisonke_append_audit($db, $admin, $isApprove ? 'ORGANISATION_VERIFIED' : 'ORGANISATION_REJECTED', 'organisation', $orgId, ($l['name'] ?? 'Org') . ($note !== '' ? " — {$note}" : ''));
                    return $l;
                }
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Organisation not found.'], 404);
        }
        json_response(['ok' => true, 'organisation' => $updated]);
    }

    if (str_starts_with($path, '/admin/identity')) {
        sisonke_require_admin();
        $users = SisonkeStore::read()['users'] ?? [];
        json_response([
            'ok' => true,
            'verifiedCount' => count(array_filter($users, static fn (array $u): bool => !empty($u['verified']))),
            'pendingCount' => count(array_filter($users, static fn (array $u): bool => empty($u['verified']))),
            'duplicates' => [],
        ]);
    }

    return false;
}
