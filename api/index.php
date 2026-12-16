<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — PHP 8 REST API Front Controller
 * Features: strict audience-scoped DTO whitelists (zero role data leaks),
 * strict CSRF token enforcement (403 when missing or invalid), rate limiting,
 * and hardened headers.
 */

/* ---------- Always answer in JSON, even when something crashes ---------- */
function sisonke_api_emit_error(string $logLine): void
{
    $errorId = substr(bin2hex(random_bytes(4)), 0, 8);
    error_log("[Sisonke API {$errorId}] {$logLine}");
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
    }
    echo json_encode([
        'ok' => false,
        'error' => 'Something went wrong on the server. Open /api/health to check the database.',
        'error_id' => $errorId,
    ]);
}
set_exception_handler(static function (Throwable $e): void {
    sisonke_api_emit_error(get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
});
register_shutdown_function(static function (): void {
    $err = error_get_last();
    if ($err !== null && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        sisonke_api_emit_error('Fatal: ' . $err['message'] . ' @ ' . basename((string) $err['file']) . ':' . $err['line']);
    }
});

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/includes/helpers.php';
require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/rbac.php';
require_once dirname(__DIR__) . '/services/NotificationService.php';
require_once dirname(__DIR__) . '/services/FraudDetectionService.php';
require_once dirname(__DIR__) . '/services/SafetyReportingService.php';
require_once dirname(__DIR__) . '/services/ThreatIntelligenceService.php';
require_once dirname(__DIR__) . '/services/MatchingService.php';
require_once dirname(__DIR__) . '/services/ApprovalGate.php';
require_once dirname(__DIR__) . '/services/VolunteerMatchingService.php';
require_once dirname(__DIR__) . '/services/GeolocationService.php';

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'OPTIONS') {
    http_response_code(204);
    exit;
}

sisonke_start_session();

if (!sisonke_rate_limit_check('api_global', 400, 60)) {
    json_response(['ok' => false, 'error' => 'Too many requests. Please wait a moment and try again.'], 429);
}

/* ---------- Audience-Scoped Whitelist DTO Formatters (Never Blacklist, Never SELECT *) ---------- */

function api_role_labels_map(): array
{
    $map = [];
    foreach (SISONKE_ROLES as $slug => $cfg) {
        $map[$slug] = $cfg['label'];
    }
    return $map;
}

function api_switchable_roles(string $role): array
{
    // Strict actor isolation: roles are assigned server-side only and never switched in-session.
    return [];
}

/**
 * Public adult directory DTO — NO email, phone, DOB, GPS, passwordHash, or verification documents.
 */
function api_user_for_directory(array $u): array
{
    $id = (int) ($u['id'] ?? 0);
    $fullName = (string) ($u['fullName'] ?? ($u['name'] ?? 'Community Member'));
    $province = (string) ($u['province'] ?? '');
    $country = (string) ($u['country'] ?? 'South Africa');
    return [
        'id' => $id,
        'system_uid' => sprintf('SIS-%04d', $id),
        'display_name' => (string) ($u['displayName'] ?? $fullName),
        'province_name' => $province,
        'country_name' => $country,
        'verified' => (bool) ($u['verified'] ?? false),
        'is_minor' => in_array((string) ($u['ageBand'] ?? '21-35'), ['6-12', 'under_18'], true),
    ];
}

/**
 * Donor-facing member DTO — NO email, phone, DOB, GPS, passwordHash, or ID hashes.
 */
function api_user_for_donor(array $u): array
{
    $id = (int) ($u['id'] ?? 0);
    $fullName = (string) ($u['fullName'] ?? ($u['name'] ?? 'Community Member'));
    return [
        'id' => $id,
        'system_uid' => sprintf('SIS-%04d', $id),
        'display_name' => (string) ($u['displayName'] ?? $fullName),
        'organisation' => (string) ($u['organisation'] ?? ''),
        'province' => (string) ($u['province'] ?? ''),
        'ward' => (string) ($u['ward'] ?? ''),
        'verified' => (bool) ($u['verified'] ?? false),
    ];
}

/**
 * Volunteer summary DTO — only admins see contact details & GPS.
 */
function api_volunteer_summary(array $u, bool $includeAdminFields = false): array
{
    $fullName = (string) ($u['fullName'] ?? 'Volunteer');
    $base = [
        'id' => (int) ($u['id'] ?? 0),
        'user_name' => $fullName,
        'display_name' => (string) ($u['displayName'] ?? $fullName),
        'role' => 'volunteer',
        'province' => (string) ($u['province'] ?? ''),
        'ward' => (string) ($u['ward'] ?? ''),
        'availability' => (string) ($u['availability'] ?? 'Mon–Sat · Flexible'),
        'preferred_region' => ($u['province'] ?? 'Gauteng') . ' · ' . ($u['ward'] ?? ($u['city'] ?? '')),
        'skills' => is_array($u['skills'] ?? null) ? array_values($u['skills']) : [],
        'verified' => (bool) ($u['verified'] ?? false),
        'completed_activities' => (int) ($u['completedActivities'] ?? 0),
    ];
    if ($includeAdminFields) {
        $base['email'] = (string) ($u['email'] ?? '');
        $base['phone'] = (string) ($u['phone'] ?? '');
    }
    return $base;
}

function api_profile_completion(array $u): array
{
    // Core sections drive the percentage; optional sections never block 100%.
    $sections = [
        'personal' => [
            'label' => 'Personal Identity',
            'completed' => !empty($u['fullName']) && !empty($u['email']),
        ],
        'contact' => [
            'label' => 'Contact Details',
            'completed' => !empty($u['phone']),
        ],
        'location' => [
            'label' => 'Location',
            'completed' => !empty($u['country']) && !empty($u['province'])
                && (!empty($u['ward']) || !empty($u['township']) || !empty($u['village'])),
        ],
        'profile' => [
            'label' => 'Profile & Skills',
            'completed' => !empty($u['biography']) || !empty($u['organisation'])
                || !empty($u['skills']) || !empty($u['interests']),
        ],
    ];
    $totalSections = count($sections);
    $completed = count(array_filter($sections, static fn (array $s): bool => $s['completed']));
    $missing = array_keys(array_filter($sections, static fn (array $s): bool => !$s['completed']));

    $hasPhoto = !empty($u['avatarUrl']) || !empty($u['avatar_url']);
    $sections['photo'] = ['label' => 'Profile Photo (optional)', 'completed' => $hasPhoto, 'optional' => true];

    return [
        'percentage' => (int) round(($completed / $totalSections) * 100),
        'complete' => $completed === $totalSections,
        'completed_count' => $completed,
        'total_sections' => $totalSections,
        'missing' => $missing,
        'sections' => $sections,
    ];
}

/**
 * Admin-facing user DTO — explicit whitelist; NEVER exposes passwordHash or idHash.
 */
function api_user_for_admin(array $u): array
{
    $role = normalize_role_slug((string) ($u['role'] ?? 'community_member'));
    $fullName = (string) ($u['fullName'] ?? ($u['name'] ?? 'Community User'));
    return [
        'id' => (int) ($u['id'] ?? 0),
        'system_uid' => sprintf('SIS-%04d', (int) ($u['id'] ?? 0)),
        'name' => $fullName,
        'fullName' => $fullName,
        'display_name' => (string) ($u['displayName'] ?? $fullName),
        'email' => (string) ($u['email'] ?? ''),
        'phone' => (string) ($u['phone'] ?? ''),
        'role' => $role,
        'role_slug' => $role,
        'role_label' => SISONKE_ROLES[$role]['label'] ?? 'Community Member',
        'country' => (string) ($u['country'] ?? 'South Africa'),
        'province' => (string) ($u['province'] ?? 'Gauteng'),
        'ward' => (string) ($u['ward'] ?? 'Ward 1'),
        'verified' => (bool) ($u['verified'] ?? false),
        'verificationStatus' => (string) ($u['verificationStatus'] ?? (!empty($u['verified']) ? 'verified' : 'pending_review')),
        'verification_status' => (string) ($u['verificationStatus'] ?? (!empty($u['verified']) ? 'verified' : 'pending_review')),
        'status' => (string) ($u['status'] ?? 'active'),
        'organisation' => (string) ($u['organisation'] ?? ''),
        'avatar_url' => (string) ($u['avatarUrl'] ?? ($u['avatar_url'] ?? '')),
        'popiaConsent' => (bool) ($u['popiaConsent'] ?? false),
        'popiaConsentAt' => (string) ($u['popiaConsentAt'] ?? ''),
        'popiaPolicyVersion' => (string) ($u['popiaPolicyVersion'] ?? ''),
        'createdAt' => (string) ($u['createdAt'] ?? now_iso()),
    ];
}

/**
 * Authenticated self-profile DTO — explicit whitelist; NEVER includes passwordHash or idHash.
 */
function api_user_for_self(array $u): array
{
    $role = normalize_role_slug((string) ($u['role'] ?? 'community_member'));
    $fullName = (string) ($u['fullName'] ?? ($u['name'] ?? 'Community User'));
    $ageBand = (string) ($u['ageBand'] ?? '21-35');
    return [
        'id' => (int) ($u['id'] ?? 0),
        'system_uid' => sprintf('SIS-%04d', (int) ($u['id'] ?? 0)),
        'name' => $fullName,
        'fullName' => $fullName,
        'full_name' => $fullName,
        'display_name' => (string) ($u['displayName'] ?? $fullName),
        'email' => (string) ($u['email'] ?? ''),
        'role' => $role,
        'role_slug' => $role,
        'role_label' => SISONKE_ROLES[$role]['label'] ?? 'Community Member',
        'country' => (string) ($u['country'] ?? 'South Africa'),
        'province' => (string) ($u['province'] ?? 'Gauteng'),
        'city' => (string) ($u['city'] ?? ''),
        'district' => (string) ($u['district'] ?? ($u['city'] ?? '')),
        'ward' => (string) ($u['ward'] ?? 'Ward 1'),
        'township' => (string) ($u['township'] ?? ''),
        'village' => (string) ($u['village'] ?? ''),
        'phone' => (string) ($u['phone'] ?? ''),
        'verified' => (bool) ($u['verified'] ?? false),
        'verificationStatus' => (string) ($u['verificationStatus'] ?? (!empty($u['verified']) ? 'verified' : 'pending_review')),
        'verification_status' => (string) ($u['verificationStatus'] ?? (!empty($u['verified']) ? 'verified' : 'pending_review')),
        'status' => (string) ($u['status'] ?? 'active'),
        'ageBand' => $ageBand,
        'age_band' => $ageBand,
        'is_minor' => in_array($ageBand, ['6-12', 'under_18'], true),
        'householdSize' => (int) ($u['householdSize'] ?? 4),
        'biography' => (string) ($u['biography'] ?? ''),
        'bio' => (string) ($u['biography'] ?? ''),
        'organisation' => (string) ($u['organisation'] ?? ''),
        'avatar_url' => (string) ($u['avatarUrl'] ?? ($u['avatar_url'] ?? '')),
        'settlement_name' => (string) ($u['settlement_name'] ?? ($u['settlementName'] ?? '')),
        'settlement_type' => (string) ($u['settlement_type'] ?? ($u['settlementType'] ?? '')),
        'skills' => is_array($u['skills'] ?? null) ? array_values($u['skills']) : [],
        'interests' => is_array($u['interests'] ?? null) ? array_values($u['interests']) : [],
        'preferredLanguage' => (string) ($u['preferredLanguage'] ?? 'en'),
        'popiaConsent' => (bool) ($u['popiaConsent'] ?? false),
        'popiaConsentAt' => (string) ($u['popiaConsentAt'] ?? ''),
        'popiaPolicyVersion' => (string) ($u['popiaPolicyVersion'] ?? ''),
        'completedActivities' => (int) ($u['completedActivities'] ?? 0),
        'profile_completion' => api_profile_completion($u),
        'createdAt' => (string) ($u['createdAt'] ?? now_iso()),
    ];
}

// Keep api_format_user mapped strictly to the self whitelist so legacy callers never leak hashes
function api_format_user(array $u): array
{
    return api_user_for_self($u);
}

function api_format_community(array $c): array
{
    return [
        'id' => (int) ($c['id'] ?? 0),
        'name' => (string) ($c['name'] ?? 'Community Ward'),
        'country' => (string) ($c['country'] ?? 'South Africa'),
        'province' => (string) ($c['province'] ?? 'Gauteng'),
        'district' => (string) ($c['district'] ?? ''),
        'ward' => (string) ($c['ward'] ?? ''),
        'township' => (string) ($c['township'] ?? ''),
        'village' => (string) ($c['village'] ?? ''),
        'settlement_type' => (string) ($c['settlementType'] ?? 'township'),
        'lat' => (float) ($c['lat'] ?? -26.2041),
        'lng' => (float) ($c['lng'] ?? 28.0473),
        'population_estimate' => (int) ($c['population'] ?? 0),
        'household_estimate' => (int) ($c['households'] ?? 0),
        'food_need_households' => (int) ($c['foodNeed'] ?? 0),
        'clothing_need_households' => (int) ($c['clothingNeed'] ?? 0),
        'school_need_households' => (int) ($c['schoolNeed'] ?? 0),
        'water_need_households' => (int) ($c['waterNeed'] ?? 0),
        'unemployment_severity' => (int) ($c['unemploymentScore'] ?? 3),
        'urgency_score' => (int) ($c['urgencyScore'] ?? 50),
        'support_status' => (string) ($c['status'] ?? 'moderate'),
        'facilities_summary' => (string) ($c['facilities'] ?? ''),
        'verified' => (bool) ($c['verified'] ?? false),
        'notes' => (string) ($c['notes'] ?? ''),
    ];
}

function api_normalize_request_status(string $raw): string
{
    $s = strtolower(trim($raw));
    return match ($s) {
        'pending_admin_review', 'pending_admin', 'pending' => 'pending_admin_review',
        'approved_open_for_support', 'approved', 'open' => 'approved_open_for_support',
        'partially_pledged', 'allocated' => 'partially_pledged',
        'fully_pledged', 'volunteer_assigned', 'in_transit' => $s,
        'delivered', 'fulfilled', 'completed' => 'completed',
        'rejected', 'declined' => 'rejected',
        'withdrawn', 'closed' => 'withdrawn',
        default => $s !== '' ? $s : 'pending_admin_review',
    };
}

function api_format_request(array $r, int $viewerId = 0, bool $isAdmin = false): array
{
    $cat = normalize_category_slug((string) ($r['category'] ?? 'food'));
    $statusNorm = api_normalize_request_status((string) ($r['status'] ?? 'PENDING_ADMIN_REVIEW'));
    $target = (int) ($r['targetQuantity'] ?? ($r['quantity_requested'] ?? 1));
    $fulfilled = (int) ($r['fulfilledQuantity'] ?? 0);
    $pledged = (int) ($r['pledgedQuantity'] ?? 0);
    $isMine = $viewerId > 0 && (int) ($r['userId'] ?? 0) === $viewerId;
    return [
        'id' => (int) ($r['id'] ?? 0),
        'reference_number' => (string) ($r['reference'] ?? ''),
        'reference' => (string) ($r['reference'] ?? ''),
        'community_id' => (int) ($r['communityId'] ?? 1),
        'community_name' => (string) ($r['communityName'] ?? ''),
        'is_mine' => $isMine,
        'member_name' => ($isMine || $isAdmin) ? (string) ($r['memberName'] ?? 'Community Member') : 'Verified Member',
        'title' => (string) ($r['title'] ?? ''),
        'category' => $cat,
        'category_label' => sisonke_category_label($cat),
        'beneficiary_group' => (string) ($r['beneficiaryGroup'] ?? 'families'),
        'age_band' => (string) ($r['ageBand'] ?? 'all_ages'),
        'ward_name' => (string) ($r['ward'] ?? ''),
        'province' => (string) ($r['province'] ?? 'Gauteng'),
        'country' => (string) ($r['country'] ?? 'South Africa'),
        'urgency' => (string) ($r['urgency'] ?? 'high'),
        'urgent' => (bool) ($r['urgent'] ?? false),
        'households_affected' => (int) ($r['householdsAffected'] ?? 1),
        'quantity_requested' => $target,
        'targetQuantity' => $target,
        'quantity_pledged' => $pledged,
        'quantity_fulfilled' => $fulfilled,
        'unit' => (string) ($r['unit'] ?? sisonke_category_unit($cat)),
        'details' => ($isMine || $isAdmin) ? (string) ($r['details'] ?? '') : '',
        'status' => $statusNorm,
        'raw_status' => (string) ($r['status'] ?? ''),
        'verified' => (bool) ($r['verified'] ?? false),
        'admin_note' => ($isMine || $isAdmin) ? (string) ($r['adminNote'] ?? '') : '',
        'receipt_note' => ($isMine || $isAdmin) ? (string) ($r['receiptNote'] ?? '') : '',
        'receipt_confirmed_at' => ($isMine || $isAdmin) ? (string) ($r['receiptConfirmedAt'] ?? '') : '',
        'rejection_reason' => (api_normalize_request_status((string) ($r['status'] ?? '')) === 'rejected' && ($isMine || $isAdmin)) ? (string) ($r['adminNote'] ?? '') : '',
        'created_at' => (string) ($r['createdAt'] ?? now_iso()),
    ];
}

function api_format_donation(array $d, int $viewerId = 0, bool $isAdmin = false): array
{
    $cat = normalize_category_slug((string) ($d['category'] ?? 'food'));
    $isMine = $viewerId > 0 && (int) ($d['donorUserId'] ?? 0) === $viewerId;
    return [
        'id' => (int) ($d['id'] ?? 0),
        'reference_number' => (string) ($d['reference'] ?? ''),
        'donor_name' => ($isMine || $isAdmin) ? (string) ($d['donorName'] ?? 'Donor') : 'Verified Donor',
        'is_mine' => $isMine,
        'community_id' => (int) ($d['communityId'] ?? 1),
        'community_name' => (string) ($d['communityName'] ?? ''),
        'category' => $cat,
        'category_label' => sisonke_category_label($cat),
        'item_name' => (string) ($d['itemName'] ?? sisonke_category_label($cat)),
        'quantity_total' => (int) ($d['quantityTotal'] ?? 0),
        'quantity_available' => (int) ($d['quantityAvailable'] ?? 0),
        'unit' => (string) ($d['unit'] ?? sisonke_category_unit($cat)),
        'status' => (string) ($d['status'] ?? 'pending_admin'),
        'verified' => (bool) ($d['verified'] ?? false),
        'notes' => ($isMine || $isAdmin) ? (string) ($d['notes'] ?? '') : '',
        'created_at' => (string) ($d['createdAt'] ?? now_iso()),
    ];
}

function api_format_location(array $l, ?float $refLat = null, ?float $refLng = null): array
{
    $lat = (float) ($l['lat'] ?? -26.2041);
    $lng = (float) ($l['lng'] ?? 28.0473);
    $dist = ($refLat !== null && $refLng !== null) ? sisonke_haversine_km($refLat, $refLng, $lat, $lng) : null;
    return [
        'id' => (int) ($l['id'] ?? 0),
        'name' => (string) ($l['name'] ?? ''),
        'location_type' => (string) ($l['type'] ?? 'distribution_centre'),
        'type' => (string) ($l['type'] ?? 'distribution_centre'),
        'country' => (string) ($l['country'] ?? 'South Africa'),
        'province' => (string) ($l['province'] ?? 'Gauteng'),
        'municipality' => (string) ($l['municipality'] ?? ''),
        'lat' => $lat,
        'lng' => $lng,
        'contact_summary' => (string) ($l['contact'] ?? ''),
        'operating_hours' => (string) ($l['hours'] ?? ''),
        'verified' => (bool) ($l['verified'] ?? false),
        'distance_km' => $dist,
    ];
}

/* ---------- Resolve Route Path ---------- */
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$uriPath = (string) (parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
$mountBase = sisonke_mount_base();
if ($mountBase !== '' && str_starts_with($uriPath, $mountBase)) {
    $uriPath = substr($uriPath, strlen($mountBase)) ?: '/';
}
if (str_starts_with($uriPath, '/api/index.php')) {
    $path = substr($uriPath, strlen('/api/index.php')) ?: '/';
} elseif (str_starts_with($uriPath, '/api')) {
    $path = substr($uriPath, strlen('/api')) ?: '/';
} else {
    $path = $uriPath;
}
if (isset($_GET['route']) && is_string($_GET['route']) && $_GET['route'] !== '') {
    $path = '/' . ltrim($_GET['route'], '/');
}
$path = '/' . trim($path, '/');
if ($path === '//') {
    $path = '/';
}

/* ---------- STRICT CSRF Enforcement on Every State-Changing Request ---------- */
$isMutation = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true);
if ($isMutation) {
    $provided = sisonke_request_csrf_token();
    if (!sisonke_verify_csrf($provided)) {
        json_response([
            'ok' => false,
            'error' => 'Invalid or missing CSRF security token. Refreshing token.',
            'csrfToken' => sisonke_csrf_token(),
        ], 403);
    }
}

/* ---------- Health Check ---------- */
if ($method === 'GET' && $path === '/health') {
    $configured = env_val('DB_HOST') !== '';
    $pdo = sisonke_pdo();
    $tables = [];
    if ($pdo !== null) {
        foreach (['app_state', 'users'] as $tbl) {
            try {
                $pdo->query("SELECT 1 FROM {$tbl} LIMIT 1");
                $tables[$tbl] = true;
            } catch (Throwable $e) {
                $tables[$tbl] = false;
            }
        }
    }
    $problem = null;
    if (!$configured) {
        $problem = 'No database settings were found. Upload the settings file as .env (or env) next to index.php. Data is currently kept in a local file, not MySQL.';
    } elseif ($pdo === null) {
        $problem = ($GLOBALS['SISONKE_DB_ERROR']['hint'] ?? 'Cannot connect to MySQL.');
    } elseif (empty($tables['users'])) {
        $problem = 'Connected, but the users table is missing. Import database/schema.sql in phpMyAdmin.';
    }
    json_response([
        'ok' => $problem === null,
        'status' => $problem === null ? 'healthy' : 'needs_attention',
        'runtime' => 'PHP ' . PHP_VERSION,
        'dbMode' => $pdo !== null ? 'mysql' : ($configured ? 'mysql_unreachable' : 'json_store'),
        'envFile' => $GLOBALS['SISONKE_ENV_FILE'] ?? null,
        'dbConfigured' => $configured,
        'dbErrorCode' => $GLOBALS['SISONKE_DB_ERROR']['code'] ?? null,
        'tables' => $tables,
        'problem' => $problem,
        'timestamp' => now_iso(),
    ]);
}

/* ---------- Dispatch Modular Handlers ---------- */
$body = $isMutation ? read_json_body() : [];

require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/core.php';
require_once __DIR__ . '/community_support.php';
require_once __DIR__ . '/geo.php';
require_once __DIR__ . '/discover.php';
require_once __DIR__ . '/needs_connections.php';
require_once __DIR__ . '/opportunities_notifications.php';
require_once __DIR__ . '/safety_security.php';
require_once __DIR__ . '/settings_household.php';
require_once __DIR__ . '/workflow_admin.php';
require_once __DIR__ . '/ai.php';

if (api_handle_auth($method, $path, $body)) {
    exit;
}
if (api_handle_community_support($method, $path, $body)) {
    exit;
}
if (api_handle_core($method, $path, $body)) {
    exit;
}
if (api_handle_geo($method, $path, $body)) {
    exit;
}
if (api_handle_discover($method, $path, $body)) {
    exit;
}
if (api_handle_needs_connections($method, $path, $body)) {
    exit;
}
if (api_handle_opportunities_notifications($method, $path, $body)) {
    exit;
}
if (api_handle_safety_security($method, $path, $body)) {
    exit;
}
if (api_handle_settings_household($method, $path, $body)) {
    exit;
}
if (api_handle_workflow_admin($method, $path, $body)) {
    exit;
}
if (api_handle_ai($method, $path, $body)) {
    exit;
}

json_response(['ok' => false, 'error' => 'Unknown API endpoint: /api' . $path], 404);
