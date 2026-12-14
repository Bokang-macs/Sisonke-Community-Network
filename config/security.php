<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Security Helpers
 * Covers: hardened cookie sessions + 30-min idle timeout, CSRF tokens (hash_equals),
 * PASSWORD_DEFAULT + dummy bcrypt timing protection, per-install secret generation,
 * login brute-force throttling (MySQL PDO + JSON fallback), HTML/JS/URL escaping, and SSRF guard.
 */

require_once __DIR__ . '/environment.php';

if (!defined('SISONKE_SESSION_IDLE_TIMEOUT')) {
    define('SISONKE_SESSION_IDLE_TIMEOUT', 1800); // 30 minutes
}
if (!defined('SISONKE_MAX_UPLOAD_BYTES')) {
    define('SISONKE_MAX_UPLOAD_BYTES', 5 * 1024 * 1024); // 5 MB
}
// Real bcrypt hash used solely to equalize password_verify timing when an email is unknown
if (!defined('SISONKE_DUMMY_BCRYPT_HASH')) {
    define('SISONKE_DUMMY_BCRYPT_HASH', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC');
}

function sisonke_is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (($_SERVER['SERVER_PORT'] ?? '') === '443') {
        return true;
    }
    if (env_bool('TRUST_HTTPS', false)) {
        $fwd = strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
        if ($fwd === 'https') {
            return true;
        }
    }
    return false;
}

function sisonke_destroy_session_cookie(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            [
                'expires' => time() - 42000,
                'path' => $params['path'] ?? '/',
                'domain' => $params['domain'] ?? '',
                'secure' => (bool) ($params['secure'] ?? false),
                'httponly' => (bool) ($params['httponly'] ?? true),
                'samesite' => $params['samesite'] ?? 'Lax',
            ]
        );
    }
}

/**
 * If PHP's session folder is missing or read-only, sessions (and CSRF tokens) are lost
 * between requests. In that case, keep them in storage/sessions (blocked from HTTP).
 */
function sisonke_ensure_session_storage(): void
{
    if (ini_get('session.save_handler') !== 'files') {
        return;
    }
    $parts = explode(';', (string) ini_get('session.save_path'));
    $current = (string) end($parts);
    if ($current === '') {
        $current = sys_get_temp_dir();
    }
    if (@is_dir($current) && @is_writable($current)) {
        return;
    }
    $fallback = dirname(__DIR__) . '/storage/sessions';
    if (!is_dir($fallback)) {
        @mkdir($fallback, 0700, true);
    }
    if (is_dir($fallback) && is_writable($fallback)) {
        session_save_path($fallback);
    }
}

function sisonke_start_session(): void
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        // Must configure session cookie flags & strict mode BEFORE session_start()
        @ini_set('session.use_strict_mode', '1');
        @ini_set('session.use_only_cookies', '1');
        // Separate names for HTTP and HTTPS, so an old or "Secure" cookie left in the
        // browser cannot block the new one (which shows up as a CSRF error at sign in).
        session_name(sisonke_is_https() ? 'SISONKE_SID_S' : 'SISONKE_SID');
        sisonke_ensure_session_storage();
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure' => sisonke_is_https(),
        ]);
        @session_start();
    }

    // Server-side 30-minute idle timeout
    $now = time();
    if (!empty($_SESSION['sisonke_user_id'])) {
        $last = (int) ($_SESSION['sisonke_last_activity'] ?? $now);
        if (($now - $last) > SISONKE_SESSION_IDLE_TIMEOUT) {
            sisonke_destroy_session_cookie();
            @session_destroy();
            session_set_cookie_params([
                'lifetime' => 0,
                'path' => '/',
                'httponly' => true,
                'samesite' => 'Lax',
                'secure' => sisonke_is_https(),
            ]);
            @session_start();
            @session_regenerate_id(true);
            $_SESSION['sisonke_timed_out'] = true;
        }
    }
    $_SESSION['sisonke_last_activity'] = $now;

    if (empty($_SESSION['sisonke_csrf'])) {
        $_SESSION['sisonke_csrf'] = bin2hex(random_bytes(32));
    }
}

function sisonke_csrf_token(): string
{
    sisonke_start_session();
    if (empty($_SESSION['sisonke_csrf'])) {
        $_SESSION['sisonke_csrf'] = bin2hex(random_bytes(32));
    }
    return (string) $_SESSION['sisonke_csrf'];
}

function sisonke_verify_csrf(?string $token): bool
{
    if ($token === null || $token === '') {
        return false;
    }
    $expected = sisonke_csrf_token();
    return hash_equals($expected, $token);
}

function sisonke_request_csrf_token(): string
{
    $header = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($header !== '') {
        return $header;
    }
    if (isset($_POST['csrf_token']) && is_string($_POST['csrf_token'])) {
        return $_POST['csrf_token'];
    }
    return '';
}

function sisonke_hash_password(string $password): string
{
    return password_hash($password, PASSWORD_DEFAULT);
}

function sisonke_verify_password(string $password, string $hash): bool
{
    if ($password === '') {
        password_verify('dummy-value', SISONKE_DUMMY_BCRYPT_HASH);
        return false;
    }
    $targetHash = $hash !== '' ? $hash : SISONKE_DUMMY_BCRYPT_HASH;
    $ok = password_verify($password, $targetHash);
    return ($hash !== '') && $ok;
}

function sisonke_dummy_password_verify(string $password): void
{
    password_verify($password !== '' ? $password : 'dummy-value', SISONKE_DUMMY_BCRYPT_HASH);
}

function sisonke_password_needs_rehash(string $hash): bool
{
    return $hash !== '' && password_needs_rehash($hash, PASSWORD_DEFAULT);
}

function sisonke_app_secret(): string
{
    $fromEnv = env_val('ID_HASH_SECRET', env_val('SISONKE_ID_HASH_KEY'));
    if ($fromEnv !== '') {
        return $fromEnv;
    }
    $secretFile = SISONKE_ROOT . '/storage/.app_secret';
    if (is_file($secretFile) && is_readable($secretFile)) {
        $stored = trim((string) @file_get_contents($secretFile));
        if (strlen($stored) >= 32) {
            return $stored;
        }
    }
    $dir = dirname($secretFile);
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    $generated = bin2hex(random_bytes(32));
    @file_put_contents($secretFile, $generated, LOCK_EX);
    @chmod($secretFile, 0600);
    return $generated;
}

function sisonke_hash_id(string $idNumber): string
{
    return hash_hmac('sha256', trim($idNumber), sisonke_app_secret());
}

function sisonke_client_ip(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function sisonke_login_too_many_attempts(?PDO $pdo, array $dbFallback, string $email, string $ip): bool
{
    $normEmail = strtolower(trim($email));
    if ($pdo !== null) {
        try {
            $st = $pdo->prepare(
                'SELECT COUNT(*) FROM login_attempts
                 WHERE (email = ? OR ip = ?) AND created_at > (NOW() - INTERVAL 15 MINUTE)'
            );
            $st->execute([$normEmail, $ip]);
            return (int) $st->fetchColumn() >= 5;
        } catch (Throwable) {
            // Fall through to JSON store if login_attempts table has not been imported yet
        }
    }

    $cutoff = time() - 900; // 15 minutes
    $count = 0;
    foreach (($dbFallback['loginAttempts'] ?? []) as $row) {
        $ts = (int) ($row['ts'] ?? 0);
        if ($ts <= $cutoff) {
            continue;
        }
        $rowEmail = strtolower((string) ($row['email'] ?? ''));
        $rowIp = (string) ($row['ip'] ?? '');
        if (($normEmail !== '' && $rowEmail === $normEmail) || $rowIp === $ip) {
            $count++;
        }
    }
    return $count >= 5;
}

function sisonke_login_record_failure(?PDO $pdo, array &$dbFallback, string $email, string $ip): void
{
    $normEmail = strtolower(trim($email));
    if ($pdo !== null) {
        try {
            $st = $pdo->prepare('INSERT INTO login_attempts (email, ip) VALUES (?, ?)');
            $st->execute([$normEmail, $ip]);
        } catch (Throwable) {
            // Fallback below
        }
    }
    if (!isset($dbFallback['loginAttempts']) || !is_array($dbFallback['loginAttempts'])) {
        $dbFallback['loginAttempts'] = [];
    }
    $cutoff = time() - 900;
    $dbFallback['loginAttempts'] = array_values(array_filter(
        $dbFallback['loginAttempts'],
        static fn (array $r): bool => (int) ($r['ts'] ?? 0) > $cutoff
    ));
    $dbFallback['loginAttempts'][] = [
        'email' => $normEmail,
        'ip' => $ip,
        'ts' => time(),
    ];
}

function sisonke_login_clear_attempts(?PDO $pdo, array &$dbFallback, string $email): void
{
    $normEmail = strtolower(trim($email));
    if ($pdo !== null) {
        try {
            $st = $pdo->prepare('DELETE FROM login_attempts WHERE email = ?');
            $st->execute([$normEmail]);
        } catch (Throwable) {
            // Ignore if table missing
        }
    }
    if (isset($dbFallback['loginAttempts']) && is_array($dbFallback['loginAttempts'])) {
        $dbFallback['loginAttempts'] = array_values(array_filter(
            $dbFallback['loginAttempts'],
            static fn (array $r): bool => strtolower((string) ($r['email'] ?? '')) !== $normEmail
        ));
    }
}

function sisonke_rate_limit_check(string $bucket, int $maxRequests = 300, int $windowSec = 60): bool
{
    sisonke_start_session();
    $now = time();
    $key = 'rl_' . $bucket;
    $entry = $_SESSION[$key] ?? ['start' => $now, 'count' => 0];
    if (($now - (int) ($entry['start'] ?? 0)) >= $windowSec) {
        $entry = ['start' => $now, 'count' => 0];
    }
    $entry['count'] = (int) ($entry['count'] ?? 0) + 1;
    $_SESSION[$key] = $entry;
    return $entry['count'] <= $maxRequests;
}

function sisonke_validate_outbound_url(string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return false;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    if ($scheme !== 'https') {
        return false;
    }
    $host = strtolower((string) ($parts['host'] ?? ''));
    if ($host === '' || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1') {
        return false;
    }
    if (filter_var($host, FILTER_VALIDATE_IP)) {
        return filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }
    return true;
}

function sisonke_private_uploads_dir(): string
{
    $configured = env_val('SISONKE_UPLOAD_DIR');
    if ($configured !== '' && is_dir($configured) && is_writable($configured)) {
        return rtrim($configured, '/\\');
    }
    // Prefer a directory OUTSIDE the web root when the parent folder is writable
    $outside = dirname(SISONKE_ROOT) . '/sisonke_private_uploads';
    if (!is_dir($outside) && is_writable(dirname(SISONKE_ROOT))) {
        @mkdir($outside, 0750, true);
    }
    if (is_dir($outside) && is_writable($outside)) {
        return $outside;
    }
    // Fallback inside protected storage/uploads (blocked from HTTP by .htaccess)
    $fallback = SISONKE_ROOT . '/storage/uploads';
    if (!is_dir($fallback)) {
        @mkdir($fallback, 0750, true);
    }
    return $fallback;
}

/**
 * HTML output escaping helper (UTF-8, ENT_QUOTES).
 */
function h(mixed $val): string
{
    return htmlspecialchars((string) ($val ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function e(mixed $val): string
{
    return h($val);
}

/**
 * Safe JSON encoding for embedding PHP data inside <script> blocks.
 */
function js_json(mixed $val): string
{
    return json_encode(
        $val,
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES
    ) ?: 'null';
}

/**
 * Validate URLs before outputting into href/src attributes (blocks javascript:, data:, vbscript:).
 */
function safe_url(string $url, string $fallback = '#'): string
{
    $trimmed = trim($url);
    if ($trimmed === '') {
        return $fallback;
    }
    if (str_starts_with($trimmed, '/') && !str_starts_with($trimmed, '//')) {
        return $trimmed;
    }
    $parts = parse_url($trimmed);
    if (!is_array($parts)) {
        return $fallback;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    if (in_array($scheme, ['http', 'https'], true)) {
        return $trimmed;
    }
    return $fallback;
}
