<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Required Files & Architecture Integrity Test
 * Confirms pure PHP 8 architecture, required API/PWA/SQL/security files,
 * and asserts removed/forbidden artifacts (accessHelper.js, Node files) stay absent.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$root = dirname(__DIR__);

$required = [
    '.htaccess',
    '.env.example',
    'router.php',
    'index.php',
    'login.php',
    'logout.php',
    'register.php',
    '403.php',
    'file.php',
    'manifest.php',
    'sw.php',
    'config/app.php',
    'config/constants.php',
    'config/database.php',
    'config/environment.php',
    'config/security.php',
    'includes/auth.php',
    'includes/helpers.php',
    'includes/i18n.php',
    'includes/mysql_repo.php',
    'includes/portal_layout.php',
    'includes/rbac.php',
    'services/MatchingService.php',
    'services/FraudDetectionService.php',
    'services/GeolocationService.php',
    'services/NotificationService.php',
    'services/SafetyReportingService.php',
    'services/ThreatIntelligenceService.php',
    'services/VolunteerMatchingService.php',
    'api/index.php',
    'api/auth.php',
    'api/core.php',
    'api/geo.php',
    'api/discover.php',
    'api/needs_connections.php',
    'api/opportunities_notifications.php',
    'api/safety_security.php',
    'api/settings_household.php',
    'api/workflow_admin.php',
    'api/ai.php',
    'actors/member.php',
    'actors/donor.php',
    'actors/volunteer.php',
    'admin/index.php',
    'admin/pages/organisations.php',
    'tests/smoke.sh',
    'database/schema.sql',
    'database/demo.sql',
    'storage/.htaccess',
    'storage/uploads/.htaccess',
    'public/index.html',
    'public/manifest.json',
    'public/offline.html',
    'public/sw.js',
];

$forbidden = [
    'public/js/accessHelper.js',
    'package.json',
    'package-lock.json',
    'bun.lock',
    'bun.lockb',
    'server.js',
    'node_modules',
];

$failures = [];

foreach ($required as $rel) {
    $path = $root . '/' . $rel;
    if (!is_file($path)) {
        $failures[] = "Missing required file: {$rel}";
    }
}

foreach ($forbidden as $rel) {
    $path = $root . '/' . $rel;
    if (file_exists($path)) {
        $failures[] = "Forbidden file/directory still present: {$rel}";
    }
}

if ($failures !== []) {
    foreach ($failures as $f) {
        echo 'FAIL: ' . $f . "\n";
    }
    exit(1);
}

echo 'Verified ' . count($required) . ' required files and confirmed ' . count($forbidden) . " excluded artifacts are absent.\n";
exit(0);
