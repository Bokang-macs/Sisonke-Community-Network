<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Service Worker Endpoint
 * Serves public/sw.js with mount-base-aware asset paths and root scope header.
 */

require_once __DIR__ . '/config/app.php';

$base = rtrim(sisonke_mount_base(), '/');
$publicBase = $base . '/public';
$swFile = __DIR__ . '/public/sw.js';

header('Content-Type: application/javascript; charset=utf-8');
header('Service-Worker-Allowed: ' . ($base !== '' ? $base : '') . '/');
header('Cache-Control: no-cache');

if (is_file($swFile)) {
    $js = (string) file_get_contents($swFile);
    $js = str_replace(
        ["__SISONKE_SW_BASE__", "__SISONKE_SW_PUBLIC__"],
        [$base, $publicBase],
        $js
    );
    echo $js;
    exit;
}

echo "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));";
