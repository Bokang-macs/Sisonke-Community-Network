<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Safety Reporting, Threat Intelligence, Analytics & Audit Export API
 */

function api_handle_safety_security(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/safety/reports') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $db = SisonkeStore::read();
        $all = $db['safetyReports'] ?? [];
        $list = sisonke_is_admin($user)
            ? $all
            : array_values(array_filter($all, static fn (array $r): bool => (int) ($r['reporterUserId'] ?? 0) === $uid));
        $againstMe = array_values(array_filter(
            $all,
            static fn (array $r): bool => (int) ($r['accusedUserId'] ?? 0) === $uid && !empty($r['accusedNotified'])
        ));
        json_response(['ok' => true, 'reports' => $list, 'against_me' => $againstMe]);
    }

    if ($method === 'POST' && $path === '/safety/reports') {
        $user = sisonke_require_api_user();
        $report = SisonkeStore::update(static fn (array &$db): array => SafetyReportingService::createReport($db, $user, $body));
        json_response(['ok' => true, 'report' => $report, 'reference_number' => $report['reference'] ?? ''], 201);
    }

    if ($method === 'POST' && preg_match('#^/safety/reports/(\d+)/respond$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $rId = (int) $m[1];
        $responseText = sisonke_clean_text($body['response'] ?? ($body['message'] ?? ''), 1500);
        if ($responseText === '') {
            json_response(['ok' => false, 'error' => 'Response text is required.'], 400);
        }
        $updated = SisonkeStore::update(static function (array &$db) use ($uid, $rId, $responseText): ?array {
            foreach ($db['safetyReports'] as &$r) {
                if ((int) ($r['id'] ?? 0) === $rId && (int) ($r['accusedUserId'] ?? 0) === $uid && !empty($r['accusedNotified'])) {
                    $r['accusedResponse'] = $responseText;
                    $r['accusedRespondedAt'] = now_iso();
                    $r['updatedAt'] = now_iso();
                    NotificationService::notifyAdmins($db, 'Safety Report Response Received', "Reported party responded on {$r['reference']}.", 'info');
                    return $r;
                }
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'report' => $updated]);
    }

    if ($method === 'PATCH' && preg_match('#^/safety/reports/(\d+)$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $rId = (int) $m[1];
        $report = SisonkeStore::update(static function (array &$db) use ($admin, $rId, $body): ?array {
            foreach ($db['safetyReports'] as &$r) {
                if ((int) ($r['id'] ?? 0) !== $rId) {
                    continue;
                }
                if (!empty($body['status']) || !empty($body['status_stage'])) {
                    $r['status'] = sisonke_clean_text($body['status'] ?? $body['status_stage'], 40);
                }
                $note = sisonke_clean_text($body['note'] ?? ($body['notes'] ?? ($body['outcome_summary'] ?? '')), 800);
                if ($note !== '') {
                    $r['resolutionNote'] = $note;
                }
                if (!empty($body['notify_accused'])) {
                    $r['accusedNotified'] = true;
                    $r['accusedNotifiedAt'] = now_iso();
                    if (!empty($r['accusedUserId'])) {
                        NotificationService::notifyUser($db, (int) $r['accusedUserId'], 'Safety Review Notice', "Please respond regarding {$r['reference']} in Safety & Protection.", 'warning');
                    }
                }
                if (!empty($body['resume_connection']) && !empty($r['connectionId'])) {
                    foreach ($db['connections'] as &$c) {
                        if ((int) ($c['id'] ?? 0) === (int) $r['connectionId']) {
                            $c['status'] = 'admin_approved';
                            break;
                        }
                    }
                }
                $r['updatedAt'] = now_iso();
                sisonke_append_audit($db, $admin, 'SAFETY_REPORT_UPDATED', 'safety_report', $rId, "Updated {$r['reference']} ({$r['status']})");
                return $r;
            }
            return null;
        });
        if ($report === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'report' => $report]);
    }

    if ($method === 'GET' && $path === '/security/overview') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $rawAlerts = array_values(array_filter($db['securityAlerts'] ?? [], 'is_array'));
        $alerts = array_map(static function (array $al): array {
            $level = strtolower((string) ($al['riskLevel'] ?? ($al['risk_level'] ?? 'low')));
            return array_merge($al, [
                'id' => (int) ($al['id'] ?? 0),
                'title' => (string) ($al['title'] ?? 'Security alert'),
                'description' => (string) ($al['description'] ?? ''),
                'risk_level' => $level,
                'risk_score' => (int) ($al['riskScore'] ?? ($al['risk_score'] ?? 0)),
                'status' => (string) ($al['status'] ?? 'open'),
            ]);
        }, $rawAlerts);
        $highOpen = count(array_filter($alerts, static fn (array $a): bool => in_array($a['risk_level'], ['high', 'critical'], true) && !in_array($a['status'], ['resolved', 'dismissed'], true)));
        $suspicious = count(array_filter($db['users'] ?? [], static fn (array $u): bool => in_array((string) ($u['status'] ?? ''), ['suspended', 'flagged'], true)));
        $since = time() - 86400;
        $failed = 0;
        foreach (($db['loginAttempts'] ?? []) as $row) {
            if (!is_array($row)) { continue; }
            $ts = strtotime((string) ($row['at'] ?? ($row['createdAt'] ?? ($row['time'] ?? '')))) ?: 0;
            if (empty($row['success']) && $ts >= $since) { $failed++; }
        }
        $scans = array_values(array_filter($db['threatScans'] ?? [], 'is_array'));
        $providers = [
            ['name' => 'CIRCL hashlookup', 'configured' => function_exists('curl_init'), 'env_var' => '', 'note' => 'Hash indicators only'],
            ['name' => 'AbuseIPDB', 'configured' => env_val('ABUSEIPDB_API_KEY') !== '', 'env_var' => 'ABUSEIPDB_API_KEY'],
            ['name' => 'VirusTotal', 'configured' => env_val('VIRUSTOTAL_API_KEY') !== '', 'env_var' => 'VIRUSTOTAL_API_KEY'],
            ['name' => 'AlienVault OTX', 'configured' => env_val('OTX_API_KEY') !== '', 'env_var' => 'OTX_API_KEY'],
        ];
        json_response([
            'ok' => true,
            'kpis' => [
                'total_alerts' => count($alerts),
                'high_risk_open' => $highOpen,
                'suspicious_accounts' => $suspicious,
                'fraud_campaign_reports' => count($db['safetyReports'] ?? []),
                'failed_logins_24h' => $failed,
                'total_scans' => count($scans),
            ],
            'providers' => $providers,
            'alerts' => $alerts,
            'scans' => array_slice(array_reverse($scans), 0, 20),
            'safetyReportsCount' => count($db['safetyReports'] ?? []),
            'auditEventsCount' => count($db['auditLogs'] ?? []),
            'feedsConfigured' => [
                'circlHashlookup' => function_exists('curl_init'),
                'abuseIpDb' => env_val('ABUSEIPDB_API_KEY') !== '',
                'virusTotal' => env_val('VIRUSTOTAL_API_KEY') !== '',
                'otx' => env_val('OTX_API_KEY') !== '',
            ],
        ]);
    }

    if ($method === 'POST' && $path === '/security/scan') {
        sisonke_require_api_user();
        $indicator = (string) ($body['indicator'] ?? ($body['url'] ?? ($body['text'] ?? '')));
        $type = (string) ($body['type'] ?? 'auto');
        $scan = ThreatIntelligenceService::scanIndicator($indicator, $type);
        $results = array_map(static fn (array $src): array => [
            'source' => $src['name'] ?? 'Threat provider',
            'status' => $src['status'] ?? 'unavailable',
            'detail' => $src['note'] ?? 'No details returned.',
        ], $scan['sources'] ?? []);
        try {
            SisonkeStore::update(static function (array &$db) use ($scan): void {
                if (!isset($db['threatScans']) || !is_array($db['threatScans'])) $db['threatScans'] = [];
                $db['threatScans'][] = ['id' => SisonkeStore::nextId($db['threatScans']), 'type' => $scan['type'] ?? '', 'status' => $scan['status'] ?? 'unavailable', 'externalChecked' => $scan['externalChecked'] ?? false, 'at' => now_iso()];
                if (count($db['threatScans']) > 500) $db['threatScans'] = array_slice($db['threatScans'], -500);
            });
        } catch (Throwable) {}
        json_response(['ok' => true, 'scan' => [
            'overall' => $scan['verdict'] ?? 'unavailable',
            'risk_level' => $scan['riskScore'] ?? 0,
            'results' => $results,
            'summary' => $scan['summary'] ?? '',
        ], 'details' => $scan]);
    }

    if ($method === 'POST' && $path === '/security/hash-file') {
        sisonke_require_api_user();
        $hash = trim((string) ($body['hash'] ?? ($body['sha256'] ?? '')));
        $out = $hash !== '' ? ThreatIntelligenceService::queryCirclIfHash($hash) : null;
        json_response([
            'ok' => true,
            'provider' => 'CIRCL hashlookup',
            'status' => $out['status'] ?? 'unavailable',
            'result' => $out,
        ]);
    }

    if ($method === 'GET' && $path === '/security/circl/info') {
        json_response([
            'ok' => true,
            'provider' => 'CIRCL hashlookup',
            'baseUrl' => env_val('CIRCL_HASHLOOKUP_BASE_URL', 'https://hashlookup.circl.lu'),
        ]);
    }

    if ($method === 'PATCH' && preg_match('#^/security/alerts/(\d+)$#', $path, $m)) {
        sisonke_require_admin();
        $aId = (int) $m[1];
        $alert = SisonkeStore::update(static function (array &$db) use ($aId, $body): ?array {
            foreach ($db['securityAlerts'] as &$al) {
                if ((int) ($al['id'] ?? 0) === $aId) {
                    $al['status'] = sisonke_clean_text($body['status'] ?? 'resolved', 40);
                    return $al;
                }
            }
            return null;
        });
        json_response(['ok' => true, 'alert' => $alert]);
    }

    if ($method === 'GET' && in_array($path, ['/analytics/summary', '/analysis/realtime'], true)) {
        sisonke_require_api_user();
        $db = SisonkeStore::read();
        $byWard = [];
        $totalHH = 0;
        foreach (($db['deliveries'] ?? []) as $d) {
            $ward = (string) ($d['ward'] ?? 'Other');
            if (!isset($byWard[$ward])) {
                $byWard[$ward] = ['ward' => $ward, 'delivered' => 0, 'households' => 0, 'count' => 0, 'turnaroundTotal' => 0.0];
            }
            $byWard[$ward]['delivered'] += (int) ($d['delivered'] ?? 0);
            $byWard[$ward]['households'] += (int) ($d['householdsReached'] ?? 0);
            $byWard[$ward]['count'] += 1;
            $byWard[$ward]['turnaroundTotal'] += (float) ($d['turnaroundHours'] ?? 12.0);
            $totalHH += (int) ($d['householdsReached'] ?? 0);
        }
        $wardStats = array_values(array_map(static function (array $w): array {
            $w['avgTurnaround'] = $w['count'] > 0 ? round($w['turnaroundTotal'] / $w['count'], 1) : 0.0;
            return $w;
        }, $byWard));
        $catBreak = [];
        $byProvince = [];
        foreach (($db['requests'] ?? []) as $r) {
            $c = normalize_category_slug((string) ($r['category'] ?? 'food'));
            $reqQty = (int) ($r['targetQuantity'] ?? 0);
            $catBreak[$c] = ($catBreak[$c] ?? 0) + $reqQty;
            $prov = (string) ($r['province'] ?? 'South Africa');
            if (!isset($byProvince[$prov])) {
                $byProvince[$prov] = ['province' => $prov, 'requested' => 0, 'pledged' => 0, 'beneficiaries' => 0];
            }
            $byProvince[$prov]['requested'] += $reqQty;
            $byProvince[$prov]['pledged'] += (int) ($r['pledgedQuantity'] ?? 0);
            $byProvince[$prov]['beneficiaries'] += (int) ($r['householdsAffected'] ?? 0);
        }
        $byCategory = [];
        foreach ($catBreak as $catSlug => $requested) {
            $byCategory[] = ['category' => $catSlug, 'requested' => $requested];
        }
        $realTimeline = sisonke_build_real_timeline($db);
        // Verified food parcel deliveries by ward/district and month. Volunteer declarations
        // alone are excluded: only beneficiary YES/PARTIALLY confirmations count as received.
        $monthKeys = [];
        $monthCursor = new DateTimeImmutable('first day of this month 00:00:00', new DateTimeZone('UTC'));
        for ($offset = 11; $offset >= 0; $offset--) $monthKeys[] = $monthCursor->modify("-{$offset} months")->format('Y-m');
        $foodDistrictTotals = [];
        $foodDistrictBuckets = [];
        foreach (($db['deliveries'] ?? []) as $delivery) {
            if (normalize_category_slug((string) ($delivery['category'] ?? '')) !== 'food') continue;
            $response = strtoupper((string) ($delivery['confirmationStatus'] ?? ''));
            if (!in_array($response, ['YES', 'PARTIALLY'], true) && empty($delivery['memberConfirmed'])) continue;
            $deliveredAt = (string) ($delivery['deliveredAt'] ?? ($delivery['confirmedAt'] ?? ''));
            $stamp = $deliveredAt !== '' ? strtotime($deliveredAt) : false;
            if ($stamp === false) continue;
            $month = gmdate('Y-m', $stamp);
            if (!in_array($month, $monthKeys, true)) continue;
            $district = trim((string) ($delivery['district'] ?? ($delivery['ward'] ?? 'Other district')));
            $quantity = $response === 'PARTIALLY'
                ? max(0, (int) ($delivery['actualQuantityReceived'] ?? 0))
                : max(0, (int) ($delivery['actualQuantityReceived'] ?? ($delivery['delivered'] ?? 0)));
            $foodDistrictTotals[$district] = ($foodDistrictTotals[$district] ?? 0) + $quantity;
            $foodDistrictBuckets[$district][$month] = ($foodDistrictBuckets[$district][$month] ?? 0) + $quantity;
        }
        arsort($foodDistrictTotals);
        $foodDistrictTotals = array_slice($foodDistrictTotals, 0, 6, true);
        $monthlyFoodByDistrict = ['months' => $monthKeys, 'districts' => []];
        foreach ($foodDistrictTotals as $district => $_total) {
            $monthlyFoodByDistrict['districts'][$district] = [];
            foreach ($monthKeys as $month) $monthlyFoodByDistrict['districts'][$district][] = (int) ($foodDistrictBuckets[$district][$month] ?? 0);
        }
        $reqs = array_values(array_filter($db['requests'] ?? [], 'is_array'));
        $dons = array_values(array_filter($db['donations'] ?? [], 'is_array'));
        $target = 0; $pledgedQty = 0; $active = 0; $outstanding = 0; $pctSum = 0.0; $pctN = 0; $pending = 0; $fulfilled = 0;
        foreach ($reqs as $r) {
            $t = (int) ($r['targetQuantity'] ?? ($r['quantityRequested'] ?? 0));
            $pl = (int) ($r['pledgedQuantity'] ?? 0);
            $st = strtolower((string) ($r['status'] ?? ''));
            $target += $t; $pledgedQty += $pl;
            if (in_array($st, ['completed', 'fulfilled'], true)) { $fulfilled++; }
            elseif (!in_array($st, ['rejected', 'withdrawn'], true)) { $active++; $outstanding += max(0, $t - $pl); }
            if (str_contains($st, 'pending')) { $pending++; }
            if ($t > 0) { $pctSum += min(100, $pl / $t * 100); $pctN++; }
        }
        $received = 0;
        foreach ($dons as $d) { $received += (int) ($d['quantity'] ?? ($d['quantityAvailable'] ?? 0)); }
        $distributed = 0;
        foreach (($db['deliveries'] ?? []) as $dv) {
            $receipt = strtoupper((string) ($dv['confirmationStatus'] ?? ''));
            if (!in_array($receipt, ['YES', 'PARTIALLY'], true) && !($receipt === '' && !empty($dv['memberConfirmed']))) continue;
            $distributed += $receipt === 'PARTIALLY'
                ? max(0, (int) ($dv['actualQuantityReceived'] ?? 0))
                : max(0, (int) ($dv['actualQuantityReceived'] ?? ($dv['delivered'] ?? 0)));
        }
        $monetary = 0.0;
        foreach (($db['pledges'] ?? []) as $pg) { $monetary += (float) ($pg['amountZar'] ?? ($pg['amount'] ?? 0)); }
        $struggling = [];
        foreach (($db['communities'] ?? []) as $cm) {
            if (!is_array($cm)) { continue; }
            $fc = api_format_community($cm);
            $need = $fc['food_need_households'] + $fc['clothing_need_households'] + $fc['school_need_households'];
            $cov = max(10, min(95, 100 - $fc['urgency_score'] + 12));
            $struggling[] = array_merge($fc, [
                'community' => $fc['name'],
                'shortfall_units' => max(15, (int) round($need * (1 - $cov / 100))),
                'coverage_pct' => $cov,
            ]);
        }
        usort($struggling, static fn (array $x, array $y): int => $y['urgency_score'] <=> $x['urgency_score']);
        $struggling = array_slice($struggling, 0, 10);
        $summary = [
            'kpis' => [
                'total_registered_users' => count($db['users'] ?? []),
                'verified_organisations' => count($db['organisations'] ?? ($db['locations'] ?? [])),
                'active_campaigns' => $active,
                'outstanding_units' => $outstanding,
                'avg_campaign_completion_pct' => $pctN > 0 ? (int) round($pctSum / $pctN) : 0,
                'total_monetary_pledged_zar' => $monetary,
            ],
            'pipeline' => ['requested' => $target, 'pledged' => $pledgedQty, 'received' => $received, 'distributed' => $distributed],
            'by_province' => array_values($byProvince),
            'by_category' => $byCategory,
            'category_trends' => $realTimeline,
            'monthly_trend' => $realTimeline,
            'monthly_food_by_district' => $monthlyFoodByDistrict,
            'struggling_communities' => $struggling,
            'privacy_notice' => 'Aggregated, ward-level figures only. No names, phone numbers, IDs or household addresses are shown.',
        ];
        json_response([
            'ok' => true,
            'summary' => $summary,
            // Live analysis card fields
            'has_data' => ($reqs !== [] || $dons !== [] || ($db['communities'] ?? []) !== []),
            'generated_at' => now_iso(),
            'total_requests' => count($reqs),
            'total_donations' => count($dons),
            'registered_communities' => count($db['communities'] ?? []),
            'total_distributions' => count($db['deliveries'] ?? []),
            'pending_requests' => $pending,
            'fulfilled_requests' => $fulfilled,
            'available_donation_units' => $received,
            'coverage_pct' => $target > 0 ? (int) round(min(100, $pledgedQty / $target * 100)) : 0,
            'top_urgent_category' => $byCategory !== [] ? (string) $byCategory[0]['category'] : '',
            'highest_gap_community' => $struggling !== [] ? (string) $struggling[0]['name'] : '',
            'wardStats' => $wardStats,
            'categoryBreakdown' => $catBreak,
            'by_category' => $byCategory,
            'by_province' => array_values($byProvince),
            'category_trends' => $realTimeline,
            'monthly_trend' => $realTimeline,
            'totalDeliveries' => count($db['deliveries'] ?? []),
            'totalHouseholdsReached' => $totalHH,
            'updatedAt' => now_iso(),
        ]);
    }

    if ($method === 'POST' && $path === '/reports/export') {
        sisonke_require_admin();
        $report = is_array($body['report'] ?? null) ? $body['report'] : [];
        if ($report === []) json_response(['ok' => false, 'error' => 'There is no generated report to export.'], 422);
        $lines = [implode(',', array_map('sisonke_csv_safe', ['Section', 'Item', 'Value']))];
        foreach ($report as $section => $value) {
            if (is_array($value)) {
                foreach ($value as $key => $item) {
                    $lines[] = implode(',', array_map('sisonke_csv_safe', [(string) $section, (string) $key, is_scalar($item) ? (string) $item : json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]));
                }
            } else {
                $lines[] = implode(',', array_map('sisonke_csv_safe', ['Report', (string) $section, (string) $value]));
            }
        }
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="sisonke-ai-report-' . gmdate('Y-m-d') . '.csv"');
        echo "\xEF\xBB\xBF" . implode("\r\n", $lines);
        exit;
    }

    if ($method === 'GET' && in_array($path, ['/analytics/export', '/audit/export', '/reports/export'], true)) {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $lines = [implode(',', array_map('sisonke_csv_safe', ['Type', 'Reference', 'Actor/Ward', 'Details/Category', 'Status', 'Timestamp']))];
        foreach (($db['deliveries'] ?? []) as $d) {
            $lines[] = implode(',', array_map('sisonke_csv_safe', [
                'Delivery',
                $d['reference'] ?? '',
                $d['ward'] ?? '',
                ($d['delivered'] ?? 0) . ' units (' . ($d['category'] ?? '') . ')',
                $d['status'] ?? '',
                $d['deliveredAt'] ?? '',
            ]));
        }
        foreach (($db['auditLogs'] ?? []) as $a) {
            $lines[] = implode(',', array_map('sisonke_csv_safe', [
                'Audit',
                $a['action'] ?? '',
                $a['actorName'] ?? '',
                $a['summary'] ?? ($a['details'] ?? ''),
                'LOGGED',
                $a['createdAt'] ?? '',
            ]));
        }
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="sisonke-export-' . gmdate('Y-m-d') . '.csv"');
        echo implode("\r\n", $lines);
        exit;
    }

    if (in_array($method, ['GET', 'POST'], true) && $path === '/audit/verify') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $result = sisonke_verify_audit_chain($db['auditLogs'] ?? []);
        json_response($result, $result['valid'] ? 200 : 409);
    }

    if ($method === 'GET' && $path === '/audit') {
        sisonke_require_admin();
        json_response(['ok' => true, 'logs' => array_reverse(SisonkeStore::read()['auditLogs'] ?? [])]);
    }

    return false;
}
