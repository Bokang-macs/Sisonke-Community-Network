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
        json_response([
            'ok' => true,
            'alerts' => $db['securityAlerts'] ?? [],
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
        json_response(array_merge(['ok' => true], ThreatIntelligenceService::scanIndicator($indicator, $type)));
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
        json_response([
            'ok' => true,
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
