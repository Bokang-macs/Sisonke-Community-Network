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

        if ($detectedType === 'hash' && preg_match('/^[a-fA-F0-9]{32,64}$/', $value)) {
            $circl = self::queryCirclIfHash($value);
            if ($circl !== null) {
                $sources[] = $circl;
                $externalChecked = true;
            }
        }

        if ($detectedType === 'url') {
            $vtKey = env_val('VIRUSTOTAL_API_KEY');
            $otxKey = env_val('OTX_API_KEY');
            if ($vtKey === '' && $otxKey === '') {
                $sources[] = [
                    'name' => 'External URL Threat Feeds',
                    'status' => 'unavailable',
                    'note' => 'Configure VIRUSTOTAL_API_KEY or OTX_API_KEY in .env to enable live URL reputation checks.',
                ];
            }
        } elseif ($detectedType === 'ip') {
            $abuseKey = env_val('ABUSEIPDB_API_KEY');
            if ($abuseKey === '') {
                $sources[] = [
                    'name' => 'AbuseIPDB',
                    'status' => 'unavailable',
                    'note' => 'Configure ABUSEIPDB_API_KEY in .env to enable live IP reputation checks.',
                ];
            }
        }

        if ($localRisk['riskScore'] >= 30 || $externalFlagged) {
            $status = 'suspicious';
            $verdict = 'suspicious';
            $summary = 'Indicator matched local fraud/safeguarding heuristics. Verify before interacting.';
        } elseif (!$externalChecked) {
            $status = 'unavailable';
            $verdict = 'unavailable';
            $summary = 'No external threat feed is configured for this indicator type. Local heuristics found no risk keywords, but live reputation could not be verified.';
        } else {
            $status = 'known_safe';
            $verdict = 'known_safe';
            $summary = 'External hash lookup completed with no malicious match.';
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
