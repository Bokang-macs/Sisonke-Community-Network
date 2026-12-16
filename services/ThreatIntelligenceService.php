<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Threat Intelligence Indicator Scanner
 * Never falsely reports 'clean' when external feeds are unconfigured; returns 'unavailable'.
 */

require_once dirname(__DIR__) . '/config/environment.php';
require_once dirname(__DIR__) . '/config/security.php';
require_once __DIR__ . '/FraudDetectionService.php';

final class ThreatIntelligenceService
{
    public static function scanIndicator(string $indicator, string $type = 'auto'): array
    {
        $value = trim($indicator);
        if ($value === '') {
            return [
                'indicator' => '',
                'type' => 'unknown',
                'status' => 'invalid',
                'verdict' => 'invalid',
                'summary' => 'Indicator value cannot be empty.',
                'sources' => [],
            ];
        }

        $detectedType = $type !== 'auto' ? strtolower($type) : self::detectType($value);
        $localRisk = FraudDetectionService::analyzeText($value);

        $sources = [];
        $externalChecked = false;
        $externalFlagged = false;
        if (!function_exists('curl_init')) {
            $sources[] = ['name' => 'External threat feeds', 'status' => 'unavailable', 'note' => 'PHP cURL is not enabled.'];
        } else {
            if ($detectedType === 'hash' && preg_match('/^(?:[a-fA-F0-9]{32}|[a-fA-F0-9]{40}|[a-fA-F0-9]{64})$/', $value)) {
                $circl = self::queryCirclIfHash($value);
                if ($circl !== null) {
                    $sources[] = $circl;
                    $externalChecked = ($circl['status'] ?? '') !== 'unavailable';
                    // CIRCL confirms a hash is in its known-file catalogue; that alone is not a malicious verdict.
                }
            }
            $vt = self::queryVirusTotal($value, $detectedType);
            if ($vt !== null) {
                $sources[] = $vt;
                $externalChecked = $externalChecked || ($vt['status'] ?? '') !== 'unavailable';
                $externalFlagged = $externalFlagged || ($vt['status'] ?? '') === 'malicious';
            }
            $otx = self::queryOtx($value, $detectedType);
            if ($otx !== null) {
                $sources[] = $otx;
                $externalChecked = $externalChecked || ($otx['status'] ?? '') !== 'unavailable';
                $externalFlagged = $externalFlagged || ($otx['status'] ?? '') === 'suspicious';
            }
            if ($detectedType === 'ip') {
                $abuse = self::queryAbuseIpDb($value);
                if ($abuse !== null) {
                    $sources[] = $abuse;
                    $externalChecked = $externalChecked || ($abuse['status'] ?? '') !== 'unavailable';
                    $externalFlagged = $externalFlagged || ($abuse['status'] ?? '') === 'suspicious';
                }
            }
        }

        if ($localRisk['riskScore'] >= 30 || $externalFlagged) {
            $status = 'suspicious';
            $verdict = 'suspicious';
            $summary = 'Indicator matched external threat intelligence or local fraud/safeguarding heuristics. Verify before interacting.';
        } elseif (!$externalChecked) {
            $status = 'unavailable';
            $verdict = 'unavailable';
            $summary = 'No external threat feed is configured for this indicator type. Local heuristics found no risk keywords, but live reputation could not be verified.';
        } else {
            $status = 'no_match';
            $verdict = 'no_match';
            $summary = 'Configured external checks returned no threat match. This does not guarantee the indicator is safe.';
        }

        return [
            'indicator' => $value,
            'type' => $detectedType,
            'status' => $status,
            'verdict' => $verdict,
            'riskScore' => $localRisk['riskScore'],
            'signals' => $localRisk['signals'],
            'externalChecked' => $externalChecked,
            'summary' => $summary,
            'sources' => $sources,
            'checkedAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
    }

    private static function requestJson(string $url, array $headers = []): array
    {
        if (!sisonke_validate_outbound_url($url) || !function_exists('curl_init')) return ['code' => 0, 'data' => null];
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 7, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_HTTPHEADER => array_merge(['Accept: application/json'], $headers)]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ['code' => $code, 'data' => is_string($body) ? json_decode($body, true) : null];
    }

    private static function queryVirusTotal(string $value, string $type): ?array
    {
        $key = env_val('VIRUSTOTAL_API_KEY');
        if ($key === '' || !in_array($type, ['url', 'ip', 'hash'], true)) return null;
        if ($type === 'url' && !filter_var($value, FILTER_VALIDATE_URL)) return ['name' => 'VirusTotal', 'status' => 'invalid', 'note' => 'Enter a complete HTTP or HTTPS URL.'];
        $id = $type === 'url' ? rtrim(strtr(base64_encode($value), '+/', '-_'), '=') : rawurlencode($value);
        $path = $type === 'ip' ? 'ip_addresses/' : ($type === 'hash' ? 'files/' : 'urls/');
        $r = self::requestJson('https://www.virustotal.com/api/v3/' . $path . $id, ['x-apikey: ' . $key]);
        if ($r['code'] !== 200 || !is_array($r['data'])) return ['name' => 'VirusTotal', 'status' => 'unavailable', 'note' => 'Live lookup unavailable (HTTP ' . $r['code'] . ').'];
        $stats = $r['data']['data']['attributes']['last_analysis_stats'] ?? [];
        $mal = (int) ($stats['malicious'] ?? 0); $susp = (int) ($stats['suspicious'] ?? 0);
        return ['name' => 'VirusTotal', 'status' => $mal > 0 ? 'malicious' : ($susp > 0 ? 'suspicious' : 'no_detections'), 'malicious' => $mal, 'suspicious' => $susp, 'note' => "Last analysis: {$mal} malicious, {$susp} suspicious detections."];
    }

    private static function queryAbuseIpDb(string $ip): ?array
    {
        $key = env_val('ABUSEIPDB_API_KEY');
        if ($key === '') return null;
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return ['name' => 'AbuseIPDB', 'status' => 'not_applicable', 'note' => 'AbuseIPDB checks public IP addresses only.'];
        $url = 'https://api.abuseipdb.com/api/v2/check?ipAddress=' . rawurlencode($ip) . '&maxAgeInDays=90';
        $r = self::requestJson($url, ['Key: ' . $key]);
        if ($r['code'] !== 200 || !is_array($r['data'])) return ['name' => 'AbuseIPDB', 'status' => 'unavailable', 'note' => 'Live lookup unavailable (HTTP ' . $r['code'] . ').'];
        $score = (int) ($r['data']['data']['abuseConfidenceScore'] ?? 0);
        return ['name' => 'AbuseIPDB', 'status' => $score >= 25 ? 'suspicious' : 'no_detections', 'abuse_score' => $score, 'note' => "Abuse confidence score: {$score}/100."];
    }

    private static function queryOtx(string $value, string $type): ?array
    {
        $key = env_val('OTX_API_KEY');
        $map = ['url' => 'url', 'ip' => filter_var($value, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) ? 'IPv6' : 'IPv4', 'hash' => 'file'];
        if ($key === '' || !isset($map[$type])) return null;
        if ($type === 'url' && !filter_var($value, FILTER_VALIDATE_URL)) return ['name' => 'AlienVault OTX', 'status' => 'invalid', 'note' => 'Enter a complete HTTP or HTTPS URL.'];
        $endpoint = 'https://otx.alienvault.com/api/v1/indicators/' . $map[$type] . '/' . rawurlencode($value) . '/general';
        $r = self::requestJson($endpoint, ['X-OTX-API-KEY: ' . $key]);
        if ($r['code'] !== 200 || !is_array($r['data'])) return ['name' => 'AlienVault OTX', 'status' => 'unavailable', 'note' => 'Live lookup unavailable (HTTP ' . $r['code'] . ').'];
        $count = (int) ($r['data']['pulse_info']['count'] ?? 0);
        return ['name' => 'AlienVault OTX', 'status' => $count > 0 ? 'suspicious' : 'no_detections', 'pulse_count' => $count, 'note' => "Related threat pulses: {$count}."];
    }

    public static function queryCirclIfHash(string $hash): ?array
    {
        $base = rtrim(env_val('CIRCL_HASHLOOKUP_BASE_URL', 'https://hashlookup.circl.lu'), '/');
        $algo = match (strlen($hash)) {
            32 => 'md5',
            40 => 'sha1',
            64 => 'sha256',
            default => null,
        };
        if ($algo === null) {
            return null;
        }
        $url = "{$base}/lookup/{$algo}/" . rawurlencode(strtolower($hash));
        if (!sisonke_validate_outbound_url($url) || !function_exists('curl_init')) {
            return [
                'name' => 'CIRCL Hashlookup',
                'status' => 'unavailable',
                'note' => 'Outbound lookup unavailable in this PHP environment.',
            ];
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 3,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($code === 200 && is_string($body) && $body !== '') {
            $decoded = json_decode($body, true);
            return [
                'name' => 'CIRCL Hashlookup',
                'status' => is_array($decoded) ? 'matched_known_file' : 'unknown',
                'httpCode' => $code,
            ];
        }
        return [
            'name' => 'CIRCL Hashlookup',
            'status' => $code === 404 ? 'not_found' : 'unavailable',
            'httpCode' => $code,
        ];
    }

    private static function detectType(string $value): string
    {
        if (filter_var($value, FILTER_VALIDATE_IP)) {
            return 'ip';
        }
        if (preg_match('#^https?://#i', $value)) {
            return 'url';
        }
        if (preg_match('/^[a-fA-F0-9]{32,64}$/', $value)) {
            return 'hash';
        }
        if (filter_var($value, FILTER_VALIDATE_EMAIL)) {
            return 'email';
        }
        return 'text';
    }
}
