<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Core Application Bootstrap & URL Resolution
 * Auto-detects mount base cleanly across XAMPP subfolders (/Sisonke-Community-Network),
 * root Apache vhosts, and PHP CLI built-in server.
 */

require_once __DIR__ . '/environment.php';
require_once __DIR__ . '/constants.php';
require_once __DIR__ . '/security.php';

if (!defined('SISONKE_APP_NAME')) {
    define('SISONKE_APP_NAME', 'Sisonke Community Network');
}
if (!defined('SISONKE_APP_VERSION')) {
    define('SISONKE_APP_VERSION', '2.0.0');
}

function sisonke_mount_base(): string
{
    if (isset($_SERVER['SISONKE_MOUNT_BASE'])) {
        return rtrim((string) $_SERVER['SISONKE_MOUNT_BASE'], '/');
    }

    // Derive mount base directly by comparing filesystem app root with DOCUMENT_ROOT
    $docRoot = realpath((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''));
    $appRoot = realpath(SISONKE_ROOT);
    if ($docRoot !== false && $appRoot !== false) {
        $normDoc = str_replace('\\', '/', rtrim($docRoot, '/\\'));
        $normApp = str_replace('\\', '/', rtrim($appRoot, '/\\'));
        if (str_starts_with(strtolower($normApp), strtolower($normDoc))) {
            $rel = substr($normApp, strlen($normDoc));
            $rel = '/' . ltrim($rel, '/');
            return $rel === '/' ? '' : rtrim($rel, '/');
        }
    }

    // Fallback to configured SISONKE_APP_URL path if set
    $appUrl = env_val('SISONKE_APP_URL');
    if ($appUrl !== '') {
        $path = parse_url($appUrl, PHP_URL_PATH);
        if (is_string($path) && $path !== '' && $path !== '/') {
            return rtrim($path, '/');
        }
    }

    return '';
}

function app_url(string $path = '/'): string
{
    $p = trim($path);
    if ($p === '') {
        $p = '/';
    }
    if (preg_match('#^https?://#i', $p)) {
        return $p;
    }
    $base = sisonke_mount_base();
    $clean = '/' . ltrim($p, '/');
    return ($base !== '' ? $base : '') . $clean;
}

function asset_url(string $relPath): string
{
    $clean = ltrim(str_replace('public/', '', $relPath), '/');
    return app_url('/public/' . $clean);
}

function now_iso(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

function normalize_role_slug(string $raw = 'community_member'): string
{
    $val = strtolower(trim($raw));
    $val = preg_replace('/[\s\-]+/', '_', $val) ?: 'community_member';
    if (isset(SISONKE_ROLES[$val])) {
        return $val;
    }
    foreach (SISONKE_ROLES as $slug => $cfg) {
        if (in_array($val, $cfg['legacy_aliases'], true)) {
            return $slug;
        }
    }
    return 'community_member';
}

function normalize_category_slug(string $raw = 'food'): string
{
    $val = strtolower(trim($raw));
    if ($val === '') {
        return 'food';
    }
    if (isset(SISONKE_CATEGORY_ALIASES[$val])) {
        return SISONKE_CATEGORY_ALIASES[$val];
    }
    $underscored = preg_replace('/[\s\-]+/', '_', $val) ?: $val;
    return SISONKE_CATEGORY_ALIASES[$underscored] ?? $underscored;
}

function sisonke_category_label(string $slug): string
{
    $norm = normalize_category_slug($slug);
    return SISONKE_CATEGORIES[$norm]['name'] ?? ucwords(str_replace('_', ' ', $norm));
}

function sisonke_category_unit(string $slug): string
{
    $norm = normalize_category_slug($slug);
    return SISONKE_CATEGORIES[$norm]['unit_label'] ?? 'units';
}

function json_response(array $payload, int $status = 200): never
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if (is_string($raw) && trim($raw) !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return is_array($_POST) ? $_POST : [];
}
