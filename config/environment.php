<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Environment Loader & Production Error Hardening
 * Prefers .env stored outside the web root when available, falling back to project root.
 */

if (!defined('SISONKE_ROOT')) {
    define('SISONKE_ROOT', dirname(__DIR__));
}

if (!defined('SISONKE_POPIA_POLICY_VERSION')) {
    define('SISONKE_POPIA_POLICY_VERSION', '2026-12');
}

// Never leak file paths, SQL, or credentials to browser responses (InfinityFree / shared hosting safe)
@ini_set('display_errors', '0');
@ini_set('display_startup_errors', '0');
@ini_set('log_errors', '1');
$sisonkeLogDir = SISONKE_ROOT . '/storage';
if (!is_dir($sisonkeLogDir)) {
    @mkdir($sisonkeLogDir, 0750, true);
}
@ini_set('error_log', $sisonkeLogDir . '/php_errors.log');

function sisonke_load_env(?string $envPath = null): void
{
    static $loaded = false;
    if ($loaded) {
        return;
    }
    $loaded = true;

    $candidates = $envPath !== null
        ? [$envPath]
        : [
            dirname(SISONKE_ROOT) . '/.env', // Preferred: outside web root
            SISONKE_ROOT . '/.env',          // Fallback: protected by .htaccess FilesMatch
            SISONKE_ROOT . '/.env.txt',      // Windows deployments that retain the supplied filename
            SISONKE_ROOT . '/env',           // Some zip/FTP tools drop the leading dot
        ];

    $file = null;
    foreach ($candidates as $candidate) {
        if (is_file($candidate) && is_readable($candidate)) {
            $file = $candidate;
            break;
        }
    }
    if ($file === null) {
        $GLOBALS['SISONKE_ENV_FILE'] = null;
        return;
    }
    $GLOBALS['SISONKE_ENV_FILE'] = basename($file);

    $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $eqPos = strpos($trimmed, '=');
        if ($eqPos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $eqPos));
        $val = trim(substr($trimmed, $eqPos + 1));
        if ($key === '') {
            continue;
        }
        if ((str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
            $val = substr($val, 1, -1);
        }
        if (getenv($key) === false && !isset($_ENV[$key])) {
            $_ENV[$key] = $val;
            $_SERVER[$key] = $val;
            @putenv("{$key}={$val}");
        }
    }
}

function env_val(string $key, string $default = ''): string
{
    sisonke_load_env();
    $v = $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);
    if ($v === false || $v === null) {
        return $default;
    }
    $str = trim((string) $v);
    return $str !== '' ? $str : $default;
}

function env_bool(string $key, bool $default = false): bool
{
    $raw = strtolower(env_val($key, $default ? 'true' : 'false'));
    return in_array($raw, ['1', 'true', 'yes', 'on'], true);
}

sisonke_load_env();
