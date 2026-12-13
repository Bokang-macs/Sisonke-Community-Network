<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Security & RBAC Audit Test
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$root = dirname(__DIR__);
require_once $root . '/includes/rbac.php';

$failures = [];
$assert = static function (bool $cond, string $msg) use (&$failures): void {
    if (!$cond) {
        $failures[] = $msg;
    }
};

// 1. Zero wildcard SELECT queries in PHP application code (excluding comments/tests)
$selectWildcard = 'SELECT ' . '*';
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
$checkedPhp = 0;
foreach ($it as $info) {
    if (!$info->isFile() || strtolower($info->getExtension()) !== 'php') {
        continue;
    }
    $normPath = str_replace('\\', '/', $info->getPathname());
    if (str_contains($normPath, '/tests/') || str_contains($normPath, '/storage/')) {
        continue;
    }
    $checkedPhp++;
    $src = (string) file_get_contents($info->getPathname());
    $tokens = token_get_all($src);
    $codeOnly = '';
    foreach ($tokens as $tok) {
        if (is_array($tok)) {
            if (in_array($tok[0], [T_COMMENT, T_DOC_COMMENT], true)) {
                continue;
            }
            $codeOnly .= $tok[1];
        } else {
            $codeOnly .= $tok;
        }
    }
    if (stripos($codeOnly, $selectWildcard) !== false) {
        $rel = ltrim(str_replace($root, '', $info->getPathname()), '/\\');
        $failures[] = "Wildcard {$selectWildcard} found in {$rel}";
    }
}

// 2. PDO hardening in config/database.php
$dbCfg = (string) file_get_contents($root . '/config/database.php');
$assert(str_contains($dbCfg, 'ATTR_EMULATE_PREPARES => false'), 'Missing PDO::ATTR_EMULATE_PREPARES => false in config/database.php');
$assert(str_contains($dbCfg, 'ERRMODE_EXCEPTION'), 'Missing PDO::ERRMODE_EXCEPTION in config/database.php');

// 3. POPIA consent defaults to unchecked (0) in schema.sql
$schema = (string) file_get_contents($root . '/database/schema.sql');
$assert((bool) preg_match('/popia_consent\b[^\n]*DEFAULT\s+0/i', $schema), 'users.popia_consent must default to 0 in database/schema.sql');

// 4. CSRF strict 403 check in api/index.php
$apiIndex = (string) file_get_contents($root . '/api/index.php');
$assert(str_contains($apiIndex, 'sisonke_verify_csrf'), 'Missing sisonke_verify_csrf() check in api/index.php');
$assert(str_contains($apiIndex, '403'), 'CSRF check must respond with HTTP 403 in api/index.php');

// 5. Escaping helpers in config/security.php
$secCfg = (string) file_get_contents($root . '/config/security.php');
foreach (['function h(', 'function js_json(', 'function safe_url(', 'use_strict_mode', 'hash_equals'] as $needle) {
    $assert(str_contains($secCfg, $needle), "Missing security safeguard '{$needle}' in config/security.php");
}

// 6. Protected directories blocked in .htaccess and router.php
$htaccess = (string) file_get_contents($root . '/.htaccess');
$router = (string) file_get_contents($root . '/router.php');
$assert((bool) preg_match('/tests/i', $htaccess), '.htaccess must block direct HTTP access to /tests');
$assert((bool) preg_match('/tests/i', $router), 'router.php must block direct HTTP access to /tests');
$assert(is_file($root . '/storage/.htaccess'), 'Missing storage/.htaccess');
$assert(is_file($root . '/storage/uploads/.htaccess'), 'Missing storage/uploads/.htaccess');

// 7. RBAC view coverage against public/index.html data-view attributes
$html = (string) file_get_contents($root . '/public/index.html');
preg_match_all('/data-view="([^"]+)"/', $html, $m);
$allViews = array_values(array_unique($m[1] ?? []));
$roles = ['platform_admin', 'donor', 'volunteer', 'community_member'];
$covered = [];
foreach ($roles as $r) {
    $covered = array_merge($covered, sisonke_allowed_views($r));
}
$covered = array_unique($covered);
foreach ($allViews as $v) {
    $assert(in_array($v, $covered, true), "data-view '{$v}' is missing from all roles in includes/rbac.php");
}

// Admin-only views must NOT be granted to non-admins
$adminOnly = ['admin_approvals', 'matching', 'distribution_dashboard', 'notification_admin', 'analytics', 'security', 'identity_admin', 'audit'];
foreach (['donor', 'volunteer', 'community_member'] as $r) {
    $rv = sisonke_allowed_views($r);
    foreach ($adminOnly as $ao) {
        $assert(!in_array($ao, $rv, true), "Admin-only view '{$ao}' leaked to role '{$r}'");
    }
}

// Strict bidirectional actor isolation in includes/auth.php
$authSrc = (string) file_get_contents($root . '/includes/auth.php');
$assert(!str_contains($authSrc, "!== 'platform_admin'"), 'require_role() must not allow platform_admin to bypass non-admin portal restrictions');
$assert(str_contains($authSrc, 'function requireRole('), 'Missing requireRole() helper in includes/auth.php');
$assert(is_file($root . '/403.php'), 'Missing styled /403.php page');

// Tamper-evident audit chain, real-timestamp timeline, Brevo email, 11-language i18n, and smoke test
$helpersSrc = (string) file_get_contents($root . '/includes/helpers.php');
$safetySrc = (string) file_get_contents($root . '/api/safety_security.php');
$notifSrc = (string) file_get_contents($root . '/services/NotificationService.php');
$assert(str_contains($helpersSrc, 'function sisonke_verify_audit_chain('), 'Missing sisonke_verify_audit_chain() in includes/helpers.php');
$assert(str_contains($helpersSrc, 'function sisonke_build_real_timeline('), 'Missing sisonke_build_real_timeline() in includes/helpers.php');
$assert(str_contains($safetySrc, '/audit/verify'), 'Missing /audit/verify endpoint in api/safety_security.php');
$assert(str_contains($notifSrc, 'function sendBrevoEmail('), 'Missing sendBrevoEmail() in services/NotificationService.php');
$assert(is_file($root . '/includes/i18n.php'), 'Missing server-side includes/i18n.php language pack');
$assert(is_file($root . '/admin/pages/organisations.php'), 'Missing admin/pages/organisations.php');
$assert(is_file($root . '/tests/smoke.sh'), 'Missing tests/smoke.sh');

// 8. Required new API routes present
$workflowSrc = (string) file_get_contents($root . '/api/workflow_admin.php');
$aiSrc = (string) file_get_contents($root . '/api/ai.php');
$assert(str_contains($workflowSrc, '/admin/identity/overview'), 'Missing /admin/identity/overview route');
$assert(str_contains($workflowSrc, '/admin/notifications/overview'), 'Missing /admin/notifications/overview route');
$assert(str_contains($workflowSrc, '/admin/organisations'), 'Missing /admin/organisations route');
$assert(str_contains($aiSrc, '/ai/safety/rank'), 'Missing /ai/safety/rank route');

if ($failures !== []) {
    foreach ($failures as $f) {
        echo 'FAIL: ' . $f . "\n";
    }
    exit(1);
}

echo "All security, RBAC ({$checkedPhp} PHP files, " . count($allViews) . " views), and route checks passed.\n";
exit(0);
