<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — PHP Built-in Server Router
 * Usage: php -S localhost:8000 router.php
 */

$uri = (string) (parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
$root = __DIR__;

// Block sensitive directories & files
if (preg_match('#^/(config|includes|services|database|storage|tests)(/|$)#i', $uri) ||
    preg_match('#^/(\.env|env$|\.git)|(\.(sql|log|bak|sh|sqlite))$#i', $uri)) {
    http_response_code(403);
    exit('Forbidden');
}

// Route /sw.js -> sw.php and /manifest.json -> manifest.php
if ($uri === '/sw.js' || $uri === '/sw.php') {
    require $root . '/sw.php';
    exit;
}
if ($uri === '/manifest.json' || $uri === '/manifest.php') {
    require $root . '/manifest.php';
    exit;
}

// Route /api/* -> api/index.php
if (str_starts_with($uri, '/api')) {
    require $root . '/api/index.php';
    exit;
}

// Serve existing PHP files directly (e.g., /actors/member.php, /actors/members/pages/dashboard.php)
$direct = $root . $uri;
if ($uri !== '/' && is_file($direct) && str_ends_with(strtolower($direct), '.php')) {
    require $direct;
    exit;
}

// Serve static files from /public/ when requested from root (e.g. /css/*, /js/*, /assets/*)
$publicFile = $root . '/public' . $uri;
if ($uri !== '/' && is_file($publicFile)) {
    return false;
}
if ($uri !== '/' && is_file($direct)) {
    return false;
}

// Fallback to main SPA entry point
require $root . '/index.php';
