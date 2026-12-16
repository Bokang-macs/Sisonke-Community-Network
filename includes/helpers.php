<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Shared Backend Helpers
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';

function sisonke_haversine_km(float $lat1, float $lng1, float $lat2, float $lng2): float
{
    $earthKm = 6371.0;
    $dLat = deg2rad($lat2 - $lat1);
    $dLng = deg2rad($lng2 - $lng1);
    $a = sin($dLat / 2) * sin($dLat / 2)
        + cos(deg2rad($lat1)) * cos(deg2rad($lat2))
        * sin($dLng / 2) * sin($dLng / 2);
    $c = 2 * atan2(sqrt($a), sqrt(max(0.0, 1.0 - $a)));
    return round($earthKm * $c, 2);
}

function sisonke_audit_row_hash(string $prevHash, mixed $actorId, string $action, string $summary, string $createdAt): string
{
    return hash('sha256', implode('|', [
        $prevHash,
        (string) ($actorId ?? ''),
        $action,
        $summary,
        $createdAt,
    ]));
}

function sisonke_append_audit(
    array &$db,
    ?array $actor,
    string $action,
    string $entityType,
    int|string|null $entityId = null,
    string $summary = ''
): void {
    if (!isset($db['auditLogs']) || !is_array($db['auditLogs'])) {
        $db['auditLogs'] = [];
    }
    $id = SisonkeStore::nextId($db['auditLogs']);
    $prev = count($db['auditLogs']) > 0 ? $db['auditLogs'][count($db['auditLogs']) - 1] : null;
    $prevHash = (is_array($prev) && !empty($prev['rowHash'])) ? (string) $prev['rowHash'] : str_repeat('0', 64);
    $createdAt = now_iso();
    $actorId = $actor['id'] ?? null;
    $rowHash = sisonke_audit_row_hash($prevHash, $actorId, $action, $summary, $createdAt);
    $db['auditLogs'][] = [
        'id' => $id,
        'actorId' => $actorId,
        'actorName' => $actor['fullName'] ?? 'System',
        'actorRole' => $actor['role'] ?? 'system',
        'action' => $action,
        'entityType' => $entityType,
        'entityId' => $entityId,
        'summary' => $summary,
        'ipHash' => hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? 'local')),
        'prevHash' => $prevHash,
        'rowHash' => $rowHash,
        'createdAt' => $createdAt,
    ];
    if (count($db['auditLogs']) > 500) {
        $db['auditLogs'] = array_slice($db['auditLogs'], -500);
    }
}

function sisonke_verify_audit_chain(array $logs): array
{
    $checked = 0;
    $chained = 0;
    $expectedPrev = null;
    foreach (array_values($logs) as $idx => $entry) {
        $checked++;
        $rowHash = (string) ($entry['rowHash'] ?? ($entry['row_hash'] ?? ''));
        $prevHash = (string) ($entry['prevHash'] ?? ($entry['prev_hash'] ?? ''));
        if ($rowHash === '') {
            // Legacy pre-chain rows are skipped gracefully unless a chain has already started
            if ($chained > 0) {
                return [
                    'ok' => false,
                    'valid' => false,
                    'checked' => $checked,
                    'chained' => $chained,
                    'broken_id' => $entry['id'] ?? null,
                    'broken_index' => $idx,
                    'message' => 'Hash missing on audit record #' . ($entry['id'] ?? $idx) . ' after chain started.',
                ];
            }
            continue;
        }
        $chained++;
        if ($expectedPrev === null) {
            $expectedPrev = $prevHash !== '' ? $prevHash : str_repeat('0', 64);
        } elseif ($prevHash !== $expectedPrev) {
            return [
                'ok' => false,
                'valid' => false,
                'checked' => $checked,
                'chained' => $chained,
                'broken_id' => $entry['id'] ?? null,
                'broken_index' => $idx,
                'message' => 'Chain link broken at audit record #' . ($entry['id'] ?? $idx) . '.',
            ];
        }
        $recomputed = sisonke_audit_row_hash(
            $expectedPrev,
            $entry['actorId'] ?? ($entry['actor_user_id'] ?? null),
            (string) ($entry['action'] ?? ''),
            (string) ($entry['summary'] ?? ($entry['details'] ?? '')),
            (string) ($entry['createdAt'] ?? ($entry['created_at'] ?? ''))
        );
        if (!hash_equals($rowHash, $recomputed)) {
            return [
                'ok' => false,
                'valid' => false,
                'checked' => $checked,
                'chained' => $chained,
                'broken_id' => $entry['id'] ?? null,
                'broken_index' => $idx,
                'message' => 'Tampered record detected at audit entry #' . ($entry['id'] ?? $idx) . '.',
            ];
        }
        $expectedPrev = $rowHash;
    }
    return [
        'ok' => true,
        'valid' => true,
        'checked' => $checked,
        'chained' => $chained,
        'broken_id' => null,
        'broken_index' => null,
        'message' => $chained > 0
            ? "Audit chain verified intact ({$chained} hashed records checked out of {$checked})."
            : "No tampered records ({$checked} legacy entries checked; new entries are SHA-256 hash-chained).",
    ];
}

function sisonke_build_real_timeline(array $db): array
{
    $buckets = [];
    $touch = static function (string $key) use (&$buckets): void {
        if (!isset($buckets[$key])) {
            $buckets[$key] = [
                'period' => $key,
                'month' => $key,
                'food_need' => 0,
                'clothing_need' => 0,
                'school_need' => 0,
                'pledged' => 0,
                'distributed' => 0,
                'delivered' => 0,
            ];
        }
    };
    $ymOf = static function (string $raw): string {
        $ts = $raw !== '' ? strtotime($raw) : false;
        return $ts !== false ? gmdate('Y-m', $ts) : gmdate('Y-m');
    };

    foreach (($db['requests'] ?? []) as $r) {
        $ym = $ymOf((string) ($r['createdAt'] ?? ($r['created_at'] ?? '')));
        $touch($ym);
        $qty = max(0, (int) ($r['targetQuantity'] ?? ($r['quantity_requested'] ?? 0)));
        $cat = normalize_category_slug((string) ($r['category'] ?? 'food'));
        if ($cat === 'food' || $cat === 'water') {
            $buckets[$ym]['food_need'] += $qty;
        } elseif ($cat === 'clothing' || $cat === 'hygiene') {
            $buckets[$ym]['clothing_need'] += $qty;
        } else {
            $buckets[$ym]['school_need'] += $qty;
        }
    }
    foreach (($db['pledges'] ?? []) as $p) {
        if (!in_array(strtolower((string) ($p['status'] ?? 'pending_admin')), ['pledged', 'confirmed', 'in_transit', 'received', 'distributed', 'approved', 'accepted'], true)) {
            continue;
        }
        $ym = $ymOf((string) ($p['createdAt'] ?? ($p['created_at'] ?? '')));
        $touch($ym);
        $buckets[$ym]['pledged'] += max(0, (int) ($p['quantity'] ?? 0));
    }
    foreach (($db['deliveries'] ?? []) as $d) {
        $receipt = strtoupper((string) ($d['confirmationStatus'] ?? ''));
        $verified = in_array($receipt, ['YES', 'PARTIALLY'], true) || ($receipt === '' && !empty($d['memberConfirmed']));
        if (!$verified) continue;
        $ym = $ymOf((string) ($d['deliveredAt'] ?? ($d['confirmedAt'] ?? ($d['createdAt'] ?? ''))));
        $touch($ym);
        $qty = $receipt === 'PARTIALLY'
            ? max(0, (int) ($d['actualQuantityReceived'] ?? 0))
            : max(0, (int) ($d['actualQuantityReceived'] ?? ($d['delivered'] ?? 0)));
        $buckets[$ym]['distributed'] += $qty;
        $buckets[$ym]['delivered'] += $qty;
    }

    if ($buckets === []) {
        $touch(gmdate('Y-m'));
    }
    ksort($buckets);
    return array_values($buckets);
}

function sisonke_csv_safe(mixed $value): string
{
    $str = (string) ($value ?? '');
    if ($str !== '' && in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
        $str = "'" . $str;
    }
    return '"' . str_replace('"', '""', $str) . '"';
}

function sisonke_redirect(string $path): never
{
    $target = app_url($path);
    header('Location: ' . $target, true, 302);
    exit;
}

function sisonke_str_contains_ci(string $haystack, string $needle): bool
{
    if ($needle === '') {
        return true;
    }
    return stripos($haystack, $needle) !== false;
}

function sisonke_generate_reference(string $prefix): string
{
    $year = gmdate('Y');
    $rand = strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
    return sprintf('%s-%s-%s', strtoupper($prefix), $year, $rand);
}

function sisonke_clean_text(mixed $raw, int $maxLen = 2000): string
{
    $str = trim((string) ($raw ?? ''));
    $str = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $str) ?? '';
    if (mb_strlen($str) > $maxLen) {
        $str = mb_substr($str, 0, $maxLen);
    }
    return $str;
}
