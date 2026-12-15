<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Main PHP Entry Point
 * Serves public/index.html with automatic XAMPP subfolder base-path, CSRF token, and PHP API shims.
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/includes/auth.php';

sisonke_start_session();
$base = sisonke_mount_base();
$csrf = sisonke_csrf_token();
$htmlPath = __DIR__ . '/public/index.html';

if (!is_file($htmlPath)) {
    http_response_code(500);
    echo 'Frontend entry point public/index.html is missing.';
    exit;
}

$html = (string) file_get_contents($htmlPath);
$publicPrefix = ($base !== '' ? $base : '') . '/public';

// Prefix root-relative static asset URLs cleanly for both XAMPP subfolders and root domains
$html = preg_replace(
    '#\b(href|src)=(["\'])/(css|js|assets)/#i',
    '$1=$2' . $publicPrefix . '/$3/',
    $html
) ?? $html;

// Cache-bust CSS/JS with the file's modified time so phones always get the latest files
$html = preg_replace_callback(
    '#\b(href|src)=(["\'])(' . preg_quote($publicPrefix, '#') . '/(?:css|js)/[^"\'?]+)\2#i',
    static function (array $m) use ($publicPrefix): string {
        $rel = substr($m[3], strlen($publicPrefix));
        $file = __DIR__ . '/public' . $rel;
        $v = is_file($file) ? (string) filemtime($file) : '1';
        return $m[1] . '=' . $m[2] . $m[3] . '?v=' . $v . $m[2];
    },
    $html
) ?? $html;

$manifestHref = ($base !== '' ? $base : '') . '/manifest.php';
$html = preg_replace(
    '#<link rel=(["\'])manifest\1 href=(["\'])/manifest\.json\2[^>]*>#i',
    '<link rel="manifest" href="' . $manifestHref . '" crossorigin="use-credentials">',
    $html
) ?? $html;

$html = preg_replace(
    '#\b(href|src)=(["\'])/(apple-touch-icon\.png|offline\.html|pwa-[^"\']+\.png)(["\'])#i',
    '$1=$2' . $publicPrefix . '/$3$4',
    $html
) ?? $html;

$shim = '<meta name="csrf-token" content="' . h($csrf) . '">' . "\n"
    . '  <script>' . "\n"
    . '    window.__SISONKE_BASE__ = ' . js_json($base) . ';' . "\n"
    . '    window.__SISONKE_PHP__ = true;' . "\n"
    . '    window.SisonkeAsset = function(p){ return ' . js_json($publicPrefix) . ' + "/" + String(p||"").replace(/^\/?(public\/)?/, ""); };' . "\n"
    . '    window.SisonkeAppUrl = function(p){ return ' . js_json($base) . ' + "/" + String(p||"").replace(/^\/+/, ""); };' . "\n"
    . '    window.SisonkeSwUrl = function(){ return ' . js_json(($base !== '' ? $base : '') . '/sw.php') . '; };' . "\n"
    . '    window.SisonkeSwScope = function(){ return ' . js_json(($base !== '' ? $base : '') . '/') . '; };' . "\n"
    . '    window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); window.__sisonkeInstallEvt = e; });' . "\n"
    . '    (function(){' . "\n"
    . '      var base = window.__SISONKE_BASE__ || "";' . "\n"
    . '      if (base && typeof window.fetch === "function") {' . "\n"
    . '        var origFetch = window.fetch.bind(window);' . "\n"
    . '        window.fetch = function(input, init) {' . "\n"
    . '          if (typeof input === "string" && input.indexOf("/api/") === 0) {' . "\n"
    . '            input = base + input;' . "\n"
    . '          } else if (typeof input === "string" && input.indexOf("/assets/") === 0) {' . "\n"
    . '            input = base + "/public" + input;' . "\n"
    . '          }' . "\n"
    . '          return origFetch(input, init);' . "\n"
    . '        };' . "\n"
    . '      }' . "\n"
    . '      if (base && typeof window.EventSource === "function") {' . "\n"
    . '        var OrigES = window.EventSource;' . "\n"
    . '        window.EventSource = function(url, cfg) {' . "\n"
    . '          if (typeof url === "string" && url.indexOf("/api/") === 0) url = base + url;' . "\n"
    . '          return new OrigES(url, cfg);' . "\n"
    . '        };' . "\n"
    . '      }' . "\n"
    . '    })();' . "\n"
    . '  </script>' . "\n";

$html = str_replace('</head>', '  ' . $shim . '</head>', $html);

header('Content-Type: text/html; charset=utf-8');
echo $html;
