<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Heuristic Fraud & Safeguarding Scoring Service
 */

final class FraudDetectionService
{
    private const RISK_KEYWORDS = [
        'wire transfer' => 30,
        'western union' => 35,
        'crypto' => 35,
        'bitcoin' => 35,
        'gift card' => 35,
        'otp' => 30,
        'pin code' => 30,
        'bank password' => 40,
        'processing fee' => 28,
        'registration fee' => 28,
        'upfront payment' => 30,
        'send money first' => 35,
        'urgent cash' => 20,
        'guaranteed grant' => 25,
        'impersonat' => 30,
        'scam' => 25,
        'phishing' => 30,
    ];

    public static function analyzeText(string $text): array
    {
        $lower = strtolower($text);
        $score = 0;
        $signals = [];

        foreach (self::RISK_KEYWORDS as $phrase => $weight) {
            if (str_contains($lower, $phrase)) {
                $score += $weight;
                $signals[] = $phrase;
            }
        }

        if (preg_match('#https?://[^\s]+#i', $text)) {
            $score += 10;
            $signals[] = 'external_url';
        }
        if (preg_match('/\b\d{13}\b/', $text)) {
            $score += 15;
            $signals[] = 'possible_sa_id_number';
        }

        $score = min(100, $score);
        $level = $score >= 60 ? 'high' : ($score >= 30 ? 'medium' : 'low');

        return [
            'riskScore' => $score,
            'riskLevel' => $level,
            'signals' => array_values(array_unique($signals)),
            'requiresReview' => $score >= 30,
        ];
    }

    public static function scoreSafetyReport(array $report): array
    {
        $combined = trim(
            (string) ($report['category'] ?? '') . ' ' .
            (string) ($report['title'] ?? '') . ' ' .
            (string) ($report['description'] ?? '')
        );
        $base = self::analyzeText($combined);
        $sev = strtolower((string) ($report['severity'] ?? 'medium'));
        $boost = match ($sev) {
            'critical' => 30,
            'high' => 20,
            'medium' => 10,
            default => 0,
        };
        $finalScore = min(100, $base['riskScore'] + $boost);
        return [
            'riskScore' => $finalScore,
            'riskLevel' => $finalScore >= 70 ? 'critical' : ($finalScore >= 45 ? 'high' : ($finalScore >= 20 ? 'medium' : 'low')),
            'signals' => $base['signals'],
            'requiresEscalation' => $finalScore >= 45 || $sev === 'critical',
        ];
    }
}
