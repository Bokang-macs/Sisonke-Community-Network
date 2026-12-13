<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Safety Reporting & Escalation Service
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/includes/helpers.php';
require_once __DIR__ . '/FraudDetectionService.php';
require_once __DIR__ . '/NotificationService.php';

final class SafetyReportingService
{
    public static function createReport(array &$db, ?array $user, array $payload): array
    {
        if (!isset($db['safetyReports']) || !is_array($db['safetyReports'])) {
            $db['safetyReports'] = [];
        }

        $title = sisonke_clean_text($payload['title'] ?? 'Community Safety Report', 180);
        $description = sisonke_clean_text($payload['description'] ?? ($payload['details'] ?? ''), 2500);
        $category = sisonke_clean_text($payload['category'] ?? 'fraud_suspicion', 80);
        $severity = strtolower(sisonke_clean_text($payload['severity'] ?? 'medium', 20));
        if (!in_array($severity, ['low', 'medium', 'high', 'critical'], true)) {
            $severity = 'medium';
        }

        $anonymous = !empty($payload['anonymous']);
        $risk = FraudDetectionService::scoreSafetyReport([
            'category' => $category,
            'title' => $title,
            'description' => $description,
            'severity' => $severity,
        ]);

        $report = [
            'id' => SisonkeStore::nextId($db['safetyReports']),
            'reference' => sisonke_generate_reference('SAF'),
            'reporterUserId' => $anonymous ? null : ($user['id'] ?? null),
            'reporterName' => $anonymous ? 'Anonymous Reporter' : ($user['fullName'] ?? 'Community Reporter'),
            'anonymous' => $anonymous,
            'category' => $category,
            'severity' => $severity,
            'title' => $title !== '' ? $title : 'Community Safety Report',
            'description' => $description,
            'location' => sisonke_clean_text($payload['location'] ?? ($user['ward'] ?? ''), 160),
            'targetReference' => sisonke_clean_text($payload['targetReference'] ?? '', 120),
            'status' => $risk['requiresEscalation'] ? 'escalated' : 'open',
            'riskScore' => $risk['riskScore'],
            'riskLevel' => $risk['riskLevel'],
            'signals' => $risk['signals'],
            'resolutionNote' => null,
            'createdAt' => now_iso(),
            'updatedAt' => now_iso(),
        ];

        $db['safetyReports'][] = $report;

        if ($risk['requiresEscalation']) {
            if (!isset($db['securityAlerts']) || !is_array($db['securityAlerts'])) {
                $db['securityAlerts'] = [];
            }
            $db['securityAlerts'][] = [
                'id' => SisonkeStore::nextId($db['securityAlerts']),
                'severity' => $severity === 'critical' ? 'critical' : 'high',
                'type' => 'safety_escalation',
                'title' => 'Escalated safety report: ' . $report['reference'],
                'details' => $report['title'] . ' (risk score ' . $risk['riskScore'] . ')',
                'status' => 'open',
                'createdAt' => now_iso(),
            ];
            NotificationService::notifyAdmins(
                $db,
                'Escalated Safety Report ' . $report['reference'],
                $report['title'] . ' flagged with risk score ' . $risk['riskScore'] . '.',
                'alert',
                'safety'
            );
        }

        sisonke_append_audit(
            $db,
            $anonymous ? null : $user,
            'safety_report.created',
            'safety_report',
            $report['id'],
            $report['reference'] . ' (' . $report['severity'] . ')'
        );

        return $report;
    }
}
