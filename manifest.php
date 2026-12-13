<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Dynamic Web App Manifest Endpoint
 * Outputs a standards-compliant PWA manifest that works on both root domains and XAMPP subfolders.
 */

require_once __DIR__ . '/config/app.php';

$base = rtrim(sisonke_mount_base(), '/');
$appRoot = $base . '/';
$publicBase = $base . '/public';

$manifest = [
    'id' => $appRoot,
    'name' => 'Sisonke Community Network',
    'short_name' => 'Sisonke',
    'description' => 'Community intelligence, verified government/NGO schemes, and accountable resource distribution across Africa.',
    'start_url' => $appRoot,
    'scope' => $appRoot,
    'lang' => 'en',
    'dir' => 'ltr',
    'display' => 'standalone',
    'prefer_related_applications' => false,
    'orientation' => 'portrait-primary',
    'theme_color' => '#2b4743',
    'background_color' => '#f2f6f7',
    'categories' => ['social', 'utilities', 'education'],
    'icons' => [
        [
            'src' => $publicBase . '/pwa-192x192.png',
            'sizes' => '192x192',
            'type' => 'image/png',
            'purpose' => 'any',
        ],
        [
            'src' => $publicBase . '/pwa-512x512.png',
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'any',
        ],
        [
            'src' => $publicBase . '/pwa-maskable-512x512.png',
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'maskable',
        ],
    ],
];

header('Content-Type: application/manifest+json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode($manifest, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
