<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Session Authentication & Ownership Helpers
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once __DIR__ . '/helpers.php';

function sisonke_find_user_by_id(array $db, int $userId): ?array
{
    foreach (($db['users'] ?? []) as $u) {
        if ((int) ($u['id'] ?? 0) === $userId) {
            return $u;
        }
    }
    return null;
}

function sisonke_find_user_by_email(array $db, string $email): ?array
{
    $needle = strtolower(trim($email));
    if ($needle === '') {
        return null;
    }
    foreach (($db['users'] ?? []) as $u) {
        if (strtolower((string) ($u['email'] ?? '')) === $needle) {
            return $u;
        }
    }
    return null;
}

function sisonke_current_user(): ?array
{
    sisonke_start_session();
    $userId = (int) ($_SESSION['sisonke_user_id'] ?? 0);
    if ($userId <= 0) {
        return null;
    }
    $db = SisonkeStore::read();
    $user = sisonke_find_user_by_id($db, $userId);
    if (!$user || ($user['status'] ?? 'active') === 'suspended') {
        sisonke_destroy_session_cookie();
        return null;
    }
    // Always sync role from the authoritative server-side record, never from client input
    $_SESSION['sisonke_role'] = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    return $user;
}

function sisonke_login_user_record(array $user): void
{
    sisonke_start_session();
    // Prevent session fixation: rotate ID and delete old session on privilege change
    if (session_status() === PHP_SESSION_ACTIVE) {
        @session_regenerate_id(true);
    }
    $_SESSION['sisonke_user_id'] = (int) ($user['id'] ?? 0);
    $_SESSION['sisonke_role'] = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    $_SESSION['sisonke_login_at'] = now_iso();
    $_SESSION['sisonke_last_activity'] = time();
    $_SESSION['sisonke_csrf'] = bin2hex(random_bytes(32));
}

function sisonke_logout_current_user(): void
{
    sisonke_start_session();
    sisonke_destroy_session_cookie();
    @session_destroy();
}

function sisonke_require_api_user(): array
{
    $user = sisonke_current_user();
    if (!$user) {
        json_response(['ok' => false, 'error' => 'Authentication required. Please sign in to continue.'], 401);
    }
    return $user;
}

function sisonke_map_role_token(string $role): string
{
    $upper = strtoupper(trim($role));
    return match ($upper) {
        'ADMIN', 'PLATFORM_ADMIN' => 'platform_admin',
        'DONOR' => 'donor',
        'MEMBER', 'COMMUNITY_MEMBER' => 'community_member',
        'VOLUNTEER' => 'volunteer',
        default => normalize_role_slug($role),
    };
}

function require_role(array $allowedRoles): array
{
    $user = sisonke_current_user();
    if (!$user) {
        sisonke_redirect('/login.php');
    }
    $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    $allowed = array_map('sisonke_map_role_token', $allowedRoles);
    if (!in_array($role, $allowed, true)) {
        http_response_code(403);
        $page403 = dirname(__DIR__) . '/403.php';
        if (is_file($page403)) {
            require $page403;
        } else {
            header('Content-Type: text/plain; charset=utf-8');
            echo 'You do not have permission to access this resource. Please return to your authorized dashboard.';
        }
        exit;
    }
    return $user;
}

function requireRole(string $requiredRole): array
{
    return require_role([$requiredRole]);
}

function sisonke_require_portal_role(array $allowedRoles): array
{
    return require_role($allowedRoles);
}
