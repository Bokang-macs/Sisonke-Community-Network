<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — In-App & Brevo Transactional Email Notification Service
 * Email failures are non-blocking and never break workflows.
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';

final class NotificationService
{
    public static function sendBrevoEmail(string $toEmail, string $toName, string $subject, string $textBody): bool
    {
        $apiKey = env_val('BREVO_API_KEY');
        $senderEmail = env_val('BREVO_SENDER_EMAIL', 'no-reply@sisonke.local');
        $senderName = env_val('BREVO_SENDER_NAME', 'Sisonke Community Network');
        if ($apiKey === '' || !filter_var($toEmail, FILTER_VALIDATE_EMAIL) || !function_exists('curl_init')) {
            return false;
        }
        $endpoint = 'https://api.brevo.com/v3/smtp/email';
        if (!sisonke_validate_outbound_url($endpoint)) {
            return false;
        }
        try {
            $payload = json_encode([
                'sender' => ['name' => $senderName, 'email' => $senderEmail],
                'to' => [['email' => $toEmail, 'name' => $toName !== '' ? $toName : $toEmail]],
                'subject' => $subject,
                'textContent' => $textBody,
            ], JSON_UNESCAPED_UNICODE);
            if ($payload === false) {
                return false;
            }
            $ch = curl_init($endpoint);
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $payload,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 4,
                CURLOPT_CONNECTTIMEOUT => 2,
                CURLOPT_HTTPHEADER => [
                    'Accept: application/json',
                    'Content-Type: application/json',
                    'api-key: ' . $apiKey,
                ],
            ]);
            curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            return $code >= 200 && $code < 300;
        } catch (Throwable) {
            return false;
        }
    }

    public static function notifyUser(
        array &$db,
        int $userId,
        string $title,
        string $body,
        string $type = 'info',
        string $category = 'system',
        ?string $link = null
    ): array {
        if (!isset($db['notifications']) || !is_array($db['notifications'])) {
            $db['notifications'] = [];
        }
        $emailSent = false;
        foreach (($db['users'] ?? []) as $u) {
            if ((int) ($u['id'] ?? 0) === $userId) {
                $emailOpt = !isset($u['notificationPreferences']['email']) || !empty($u['notificationPreferences']['email']);
                if ($emailOpt && !empty($u['email'])) {
                    $emailSent = self::sendBrevoEmail(
                        (string) $u['email'],
                        (string) ($u['fullName'] ?? ''),
                        $title,
                        $body
                    );
                }
                break;
            }
        }
        $record = [
            'id' => SisonkeStore::nextId($db['notifications']),
            'userId' => $userId,
            'title' => $title,
            'body' => $body,
            'type' => $type,
            'category' => $category,
            'link' => $link,
            'read' => false,
            'emailSent' => $emailSent,
            'createdAt' => now_iso(),
        ];
        $db['notifications'][] = $record;
        if (count($db['notifications']) > 1000) {
            $db['notifications'] = array_slice($db['notifications'], -1000);
        }
        return $record;
    }

    public static function notifyAdmins(
        array &$db,
        string $title,
        string $body,
        string $type = 'alert',
        string $category = 'oversight'
    ): int {
        $count = 0;
        foreach (($db['users'] ?? []) as $u) {
            if (normalize_role_slug((string) ($u['role'] ?? '')) === 'platform_admin') {
                self::notifyUser($db, (int) $u['id'], $title, $body, $type, $category);
                $count++;
            }
        }
        return $count;
    }
}
