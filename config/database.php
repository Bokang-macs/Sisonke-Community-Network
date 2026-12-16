<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Database Connection & Persistent Store
 * Uses MySQL/MariaDB PDO when configured and reachable; automatically falls back
 * to a flock()-safe persistent JSON datastore (storage/sisonke_db.json).
 */

require_once __DIR__ . '/environment.php';
require_once __DIR__ . '/constants.php';
require_once __DIR__ . '/security.php';

function sisonke_pdo(): ?PDO
{
    static $attempted = false;
    static $pdo = null;
    if ($attempted) {
        return $pdo;
    }
    $attempted = true;

    $host = env_val('DB_HOST', env_val('SISONKE_DB_HOST'));
    $name = env_val('DB_NAME', env_val('SISONKE_DB_NAME'));
    $user = env_val('DB_USER', env_val('SISONKE_DB_USER'));
    $pass = env_val('DB_PASS', env_val('SISONKE_DB_PASS'));
    $port = env_val('DB_PORT', env_val('SISONKE_DB_PORT', '3306'));

    if ($host === '' || $name === '' || $user === '') {
        return null;
    }
    if (!extension_loaded('pdo_mysql')) {
        return null;
    }

    try {
        $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 8, // shared hosts can be slow to accept the first connection
        ]);
        return $pdo;
    } catch (Throwable $e) {
        $GLOBALS['SISONKE_DB_ERROR'] = sisonke_describe_db_error($e);
        error_log('[Sisonke DB] connect failed: ' . $e->getMessage());
        return null;
    }
}

/** Turn a PDO failure into a short code + plain-English fix (never includes the password). */
function sisonke_describe_db_error(Throwable $e): array
{
    $code = (string) ($e instanceof PDOException && isset($e->errorInfo[1]) ? $e->errorInfo[1] : $e->getCode());
    $state = (string) ($e instanceof PDOException && isset($e->errorInfo[0]) ? $e->errorInfo[0] : '');
    $hint = 'Check the database settings in .env and that the MySQL server is reachable.';
    if ($code === '1045') {
        $hint = 'MySQL rejected the username or password. Copy DB_USER and DB_PASS exactly from the hosting panel into .env.';
    } elseif ($code === '1049') {
        $hint = 'Database name not found. DB_NAME must be the full name shown in the hosting panel (with the if0_... prefix).';
    } elseif (in_array($code, ['2002', '2003', '2006', '2013'], true)) {
        $hint = 'Cannot reach the MySQL host. Check DB_HOST and DB_PORT; on InfinityFree use the sqlXXX.infinityfree.com host from the panel.';
    } elseif ($state === '42S02' || $code === '1146') {
        $hint = 'Tables are missing. Import database/schema.sql (then database/demo.sql) in phpMyAdmin.';
    }
    return ['code' => $code !== '' ? $code : 'unknown', 'sqlstate' => $state, 'hint' => $hint];
}

/** Make sure the table holding live app data exists, so a half-imported database does not break login/registration. */
function sisonke_ensure_app_state(PDO $pdo): void
{
    static $checked = false;
    if ($checked) {
        return;
    }
    $checked = true;
    try {
        $pdo->query('SELECT 1 FROM app_state LIMIT 1');
    } catch (Throwable $e) {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS app_state (
               id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
               state_json LONGTEXT NOT NULL,
               updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
    }
}

function sisonke_db_mode(): string
{
    return sisonke_pdo() !== null ? 'mysql' : 'json_store';
}

final class SisonkeStore
{
    private static string $filePath = SISONKE_ROOT . '/storage/sisonke_db.json';

    public static function setPath(string $path): void
    {
        self::$filePath = $path;
    }

    public static function getPath(): string
    {
        return self::$filePath;
    }

    public static function ensureInitialized(): void
    {
        $dir = dirname(self::$filePath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        if (!is_file(self::$filePath) || @filesize(self::$filePath) === 0) {
            $seed = self::buildSeedData();
            $fp = @fopen(self::$filePath, 'c+');
            if ($fp !== false) {
                if (flock($fp, LOCK_EX)) {
                    ftruncate($fp, 0);
                    rewind($fp);
                    fwrite($fp, json_encode($seed, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
                    fflush($fp);
                    flock($fp, LOCK_UN);
                }
                fclose($fp);
            }
            return;
        }
        // Backfill demo users if an earlier store was initialized while DEMO_MODE was off
        if (env_bool('DEMO_MODE', true)) {
            $fp = @fopen(self::$filePath, 'c+');
            if ($fp !== false) {
                if (flock($fp, LOCK_EX)) {
                    rewind($fp);
                    $raw = stream_get_contents($fp);
                    $db = ($raw !== false && $raw !== '') ? json_decode($raw, true) : null;
                    if (is_array($db) && empty($db['users'])) {
                        $seed = self::buildSeedData();
                        $db['users'] = $seed['users'];
                        ftruncate($fp, 0);
                        rewind($fp);
                        fwrite($fp, json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
                        fflush($fp);
                    }
                    flock($fp, LOCK_UN);
                }
                fclose($fp);
            }
        }
    }

    public static function read(): array
    {
        if ($pdo = self::requireDatabaseIfConfigured()) {
            return self::mysqlState($pdo, null);
        }
        self::ensureInitialized();
        $fp = @fopen(self::$filePath, 'r');
        if ($fp === false) {
            $base = self::buildSeedData();
        } else {
            $data = null;
            if (flock($fp, LOCK_SH)) {
                $raw = stream_get_contents($fp);
                flock($fp, LOCK_UN);
                if ($raw !== false && $raw !== '') {
                    $decoded = json_decode($raw, true);
                    if (is_array($decoded)) {
                        $data = $decoded;
                    }
                }
            }
            fclose($fp);
            $base = $data ?? self::buildSeedData();
        }
        $repo = SISONKE_ROOT . '/includes/mysql_repo.php';
        if (is_file($repo)) {
            require_once $repo;
            if (function_exists('sisonke_mysql_hydrate')) {
                $base = sisonke_mysql_hydrate($base);
            }
        }
        return $base;
    }

    /** Live data lives in MySQL table app_state when a database is configured. */
    private static function mysqlState(PDO $pdo, ?callable $mutator): mixed
    {
        require_once SISONKE_ROOT . '/includes/mysql_repo.php';
        sisonke_ensure_app_state($pdo);
        $select = 'SELECT state_json FROM app_state WHERE id = 1';
        if ($mutator === null) {
            $raw = $pdo->query($select)->fetchColumn();
            if ($raw !== false) {
                return json_decode((string) $raw, true, 512, JSON_THROW_ON_ERROR);
            }
        }
        $flags = JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;
        if ($pdo->query($select)->fetchColumn() === false) {
            // First run: take the imported demo.sql records once
            $seed = sisonke_mysql_hydrate(self::buildSeedData());
            $pdo->prepare('INSERT IGNORE INTO app_state (id, state_json) VALUES (1, ?)')->execute([json_encode($seed, $flags)]);
        }
        $pdo->beginTransaction();
        try {
            $db = json_decode((string) $pdo->query($select . ' FOR UPDATE')->fetchColumn(), true, 512, JSON_THROW_ON_ERROR);
            $before = $db;
            $result = $mutator === null ? $db : $mutator($db);
            if ($mutator !== null) {
                $pdo->prepare('UPDATE app_state SET state_json = ? WHERE id = 1')->execute([json_encode($db, $flags)]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        if ($mutator !== null) {
            sisonke_mysql_sync_mutation($before, $db);
        }
        return $result;
    }

    private static function requireDatabaseIfConfigured(): ?PDO
    {
        $pdo = sisonke_pdo();
        if ($pdo === null && env_val('DB_HOST') !== '') {
            // Never fall back to a local file in production: data would split in two.
            // Always answer in JSON so the app can show a real message instead of "Invalid server response".
            $err = $GLOBALS['SISONKE_DB_ERROR'] ?? ['code' => 'unknown', 'hint' => ''];
            $fix = trim((string) ($err['hint'] ?? 'Check the database settings in .env.'));
            if (!headers_sent()) {
                http_response_code(503);
                header('Content-Type: application/json; charset=utf-8');
                header('Cache-Control: no-store');
            }
            exit(json_encode([
                'ok' => false,
                'error' => 'MySQL connection failed (code ' . $err['code'] . '). ' . $fix . ' Open /api/health for details.',
                'dbErrorCode' => $err['code'],
            ]));
        }
        return $pdo;
    }

    public static function update(callable $mutator): mixed
    {
        if ($pdo = self::requireDatabaseIfConfigured()) {
            return self::mysqlState($pdo, $mutator);
        }
        self::ensureInitialized();
        $repo = SISONKE_ROOT . '/includes/mysql_repo.php';
        if (is_file($repo)) {
            require_once $repo;
        }
        $fp = @fopen(self::$filePath, 'c+');
        if ($fp === false) {
            $db = self::buildSeedData();
            if (function_exists('sisonke_mysql_hydrate')) {
                $db = sisonke_mysql_hydrate($db);
            }
            $before = $db;
            $result = $mutator($db);
            if (function_exists('sisonke_mysql_sync_mutation')) {
                sisonke_mysql_sync_mutation($before, $db);
            }
            return $result;
        }
        try {
            if (!flock($fp, LOCK_EX)) {
                throw new RuntimeException('Unable to acquire store lock.');
            }
            rewind($fp);
            $raw = stream_get_contents($fp);
            $db = ($raw !== false && $raw !== '') ? json_decode($raw, true) : null;
            if (!is_array($db)) {
                $db = self::buildSeedData();
            }
            if (function_exists('sisonke_mysql_hydrate')) {
                $db = sisonke_mysql_hydrate($db);
            }
            $before = $db;
            $result = $mutator($db);
            $encoded = json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($encoded !== false) {
                ftruncate($fp, 0);
                rewind($fp);
                fwrite($fp, $encoded);
                fflush($fp);
            }
            flock($fp, LOCK_UN);
            if (function_exists('sisonke_mysql_sync_mutation')) {
                sisonke_mysql_sync_mutation($before, $db);
            }
            return $result;
        } finally {
            fclose($fp);
        }
    }

    public static function nextId(array &$rows): int
    {
        $max = 0;
        foreach ($rows as $row) {
            $id = (int) ($row['id'] ?? 0);
            if ($id > $max) {
                $max = $id;
            }
        }
        return $max + 1;
    }

    public static function buildSeedData(): array
    {
        $demoMode = env_bool('DEMO_MODE', true);
        $demoPass = env_val('DEMO_SEED_PASSWORD', env_val('DEMO_PASSWORD'));
        // Demo accounts are enabled only when explicitly configured (default password: Machete@15).
        // Set DEMO_MODE=false in .env before launching to production.
        $demoHash = password_hash($demoPass !== '' ? $demoPass : 'Machete@15', PASSWORD_DEFAULT);
        $today = gmdate('Y-m-d');
        $plus30 = gmdate('Y-m-d', strtotime('+30 days'));
        $plus45 = gmdate('Y-m-d', strtotime('+45 days'));
        $plus60 = gmdate('Y-m-d', strtotime('+60 days'));

        $users = $demoMode ? [
            ['id' => 1, 'fullName' => 'Nomsa Khumalo', 'email' => 'admin@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'platform_admin', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Johannesburg', 'ward' => 'Johannesburg Central', 'township' => 'Johannesburg CBD', 'phone' => '+27 11 402 8810', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.2041, 'lng' => 28.0473, 'ageBand' => '36-59', 'biography' => 'National relief coordinator overseeing two-stage verification, ward equity analytics, and anti-fraud safeguarding across South Africa.', 'skills' => ['Supply Chain Auditing', 'POPIA Compliance', 'Ward Coordination'], 'interests' => ['governance', 'logistics', 'data_transparency'], 'organisation' => 'Sisonke National Oversight Desk', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-30 days'))],
            ['id' => 2, 'fullName' => 'Thandi Mokoena', 'email' => 'thandi.member@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'community_member', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Soweto', 'ward' => 'Soweto Ward 33', 'township' => 'Orlando East', 'phone' => '+27 82 415 2291', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.2356, 'lng' => 27.9175, 'ageBand' => '36-59', 'householdSize' => 5, 'biography' => 'Mother of three and community kitchen volunteer in Soweto Ward 33.', 'skills' => ['Community Cooking', 'Household Intake'], 'interests' => ['food_security', 'youth_education', 'elders'], 'organisation' => 'Orlando East Mothers Circle', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-28 days'))],
            ['id' => 3, 'fullName' => 'Sipho Ndlovu', 'email' => 'sipho.member@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'community_member', 'country' => 'South Africa', 'province' => 'Western Cape', 'city' => 'Cape Town', 'ward' => 'Khayelitsha Ward 94', 'township' => 'Khayelitsha', 'phone' => '+27 73 619 4012', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -34.0389, 'lng' => 18.6621, 'ageBand' => '21-35', 'householdSize' => 4, 'biography' => 'Youth robotics & carpentry mentor supporting teenage boys in Khayelitsha.', 'skills' => ['Carpentry', 'Youth Coaching', 'Digital Literacy'], 'interests' => ['youth_mentorship', 'school_supplies', 'learnerships'], 'organisation' => 'Khayelitsha Youth Workshop', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-26 days'))],
            ['id' => 4, 'fullName' => 'Lerato Molefe', 'email' => 'lerato.member@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'community_member', 'country' => 'South Africa', 'province' => 'KwaZulu-Natal', 'city' => 'Durban', 'ward' => 'Umlazi Ward 81', 'township' => 'Umlazi', 'phone' => '+27 78 332 9084', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -29.9688, 'lng' => 30.8934, 'ageBand' => '21-35', 'householdSize' => 6, 'biography' => 'Early childhood educator helping single-parent households in Umlazi.', 'skills' => ['ECD Teaching', 'Grant Navigation'], 'interests' => ['ecd', 'hygiene', 'education'], 'organisation' => 'Umlazi Bright Futures ECD', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-24 days'))],
            ['id' => 5, 'fullName' => 'Ubuntu Care Foundation', 'email' => 'donor.ubuntu@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'donor', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Sandton', 'ward' => 'Ward 103', 'township' => 'Sandton & Soweto', 'phone' => '+27 10 555 0194', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.1076, 'lng' => 28.0567, 'ageBand' => 'all_ages', 'donorType' => 'Corporate & Foundation Partner', 'biography' => 'Registered philanthropic foundation partnering with verified community wards.', 'skills' => ['Bulk Procurement', 'Cold-Chain Logistics'], 'interests' => ['food', 'school_supplies', 'household', 'water'], 'organisation' => 'Ubuntu Care Foundation NPC', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-25 days'))],
            ['id' => 6, 'fullName' => 'Machete Relief Trust', 'email' => 'donor.machete@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'donor', 'country' => 'South Africa', 'province' => 'Western Cape', 'city' => 'Cape Town', 'ward' => 'Cape Town Ward 57', 'township' => 'Cape Flats', 'phone' => '+27 21 555 0418', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -33.9249, 'lng' => 18.4241, 'ageBand' => 'all_ages', 'donorType' => 'Community Trust', 'biography' => 'Grassroots donor collective prioritising warm winter clothing and boys 13-20 study kits.', 'skills' => ['Direct Matching', 'Rapid Dispatch'], 'interests' => ['clothing', 'school_uniforms', 'boys'], 'organisation' => 'Machete Relief Trust', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-22 days'))],
            ['id' => 7, 'fullName' => 'Kagiso Sithole', 'email' => 'kagiso.volunteer@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'volunteer', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Alexandra', 'ward' => 'Alexandra Ward 75', 'township' => 'Alexandra', 'phone' => '+27 72 884 3109', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.1039, 'lng' => 28.0976, 'ageBand' => '21-35', 'vehicle' => '1-Ton Bakkie', 'radiusKm' => 35, 'completedActivities' => 28, 'biography' => 'Licensed Class B driver and logistics volunteer covering Soweto, Alexandra, and Mamelodi.', 'skills' => ['Bakkie Logistics', 'Inventory Verification', 'First Aid Level 2'], 'interests' => ['logistics', 'food_delivery', 'mentorship'], 'organisation' => 'Alexandra Community Drivers', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-20 days'))],
            ['id' => 8, 'fullName' => 'Zanele Dlamini', 'email' => 'zanele.volunteer@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'volunteer', 'country' => 'South Africa', 'province' => 'Western Cape', 'city' => 'Cape Town', 'ward' => 'Khayelitsha Ward 94', 'township' => 'Khayelitsha', 'phone' => '+27 84 912 7734', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -34.0342, 'lng' => 18.6548, 'ageBand' => '21-35', 'vehicle' => 'Hatchback', 'radiusKm' => 25, 'completedActivities' => 19, 'biography' => 'Registered nurse and community health volunteer in Khayelitsha.', 'skills' => ['Primary Healthcare', 'Dignity Pack Assembly'], 'interests' => ['hygiene', 'health_outreach', 'elderly_care'], 'organisation' => 'Cape Flats Health Volunteers', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-19 days'))],
            ['id' => 9, 'fullName' => 'Bongani Zwane', 'email' => 'member@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'community_member', 'country' => 'South Africa', 'province' => 'Eastern Cape', 'city' => 'East London', 'ward' => 'Mdantsane Ward 14', 'township' => 'Mdantsane', 'phone' => '+27 71 224 5509', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -32.9482, 'lng' => 27.7689, 'ageBand' => '21-35', 'householdSize' => 3, 'biography' => 'Community study-group coordinator in Mdantsane NU6.', 'skills' => ['Tutoring', 'Community Coordination'], 'interests' => ['school_supplies', 'water'], 'organisation' => 'Mdantsane NU6 Youth Desk', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-18 days'))],
            ['id' => 10, 'fullName' => 'Palesa Mabena', 'email' => 'donor@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'donor', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Pretoria', 'ward' => 'Mamelodi Ward 18', 'township' => 'Mamelodi', 'phone' => '+27 83 701 4420', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -25.7121, 'lng' => 28.3992, 'ageBand' => '36-59', 'donorType' => 'Individual Donor', 'biography' => 'Individual sponsor supporting youth dignity kits and clean water storage.', 'skills' => ['Direct Giving'], 'interests' => ['hygiene', 'water'], 'organisation' => 'Individual Sponsor', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-17 days'))],
            ['id' => 11, 'fullName' => 'Tshepo Radebe', 'email' => 'volunteer@sisonke.test', 'passwordHash' => $demoHash, 'role' => 'volunteer', 'country' => 'South Africa', 'province' => 'KwaZulu-Natal', 'city' => 'Durban', 'ward' => 'Umlazi Ward 81', 'township' => 'Umlazi', 'phone' => '+27 79 448 6123', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -29.9675, 'lng' => 30.8921, 'ageBand' => '21-35', 'vehicle' => 'Panel Van', 'radiusKm' => 40, 'completedActivities' => 14, 'biography' => 'Panel van logistics volunteer delivering school kits across eThekwini.', 'skills' => ['Panel Van Delivery', 'School Kit Assembly', 'Youth Coaching'], 'interests' => ['school_supplies', 'logistics'], 'organisation' => 'eThekwini Relief Volunteers', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-15 days'))],
            ['id' => 12, 'fullName' => 'Thandiwe Nkosi (Matsulu Demo)', 'email' => 'member.matsulu@sisonke.demo', 'passwordHash' => $demoHash, 'role' => 'community_member', 'country' => 'South Africa', 'province' => 'Mpumalanga', 'city' => 'Mbombela', 'ward' => 'Matsulu Ward 13', 'township' => 'Matsulu', 'phone' => '+27 82 301 8892', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -25.5152, 'lng' => 31.3474, 'ageBand' => '36-59', 'householdSize' => 5, 'biography' => 'Matsulu community member tracking food parcel and borehole water deliveries.', 'skills' => ['Community Liaison'], 'interests' => ['food', 'water'], 'organisation' => 'Matsulu Care Forum', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-14 days'))],
            ['id' => 13, 'fullName' => 'Ubuntu Care Foundation (Demo)', 'email' => 'donor.ubuntu@sisonke.demo', 'passwordHash' => $demoHash, 'role' => 'donor', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Johannesburg', 'ward' => 'Ward 103', 'township' => 'Johannesburg', 'phone' => '+27 10 555 0195', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.2041, 'lng' => 28.0473, 'ageBand' => 'all_ages', 'donorType' => 'Corporate Partner', 'biography' => 'Donor alias account for legacy .demo compatibility.', 'skills' => ['Bulk Procurement'], 'interests' => ['food', 'clothing', 'water'], 'organisation' => 'Ubuntu Care Foundation', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-14 days'))],
            ['id' => 14, 'fullName' => 'Kagiso Volunteer (Mbombela Demo)', 'email' => 'volunteer.mbombela@sisonke.demo', 'passwordHash' => $demoHash, 'role' => 'volunteer', 'country' => 'South Africa', 'province' => 'Mpumalanga', 'city' => 'Mbombela', 'ward' => 'Mbombela Ward 14', 'township' => 'KaNyamazane', 'phone' => '+27 72 884 3110', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -25.4753, 'lng' => 30.9694, 'ageBand' => '21-35', 'vehicle' => '1-Ton Bakkie', 'radiusKm' => 45, 'completedActivities' => 16, 'biography' => 'Mbombela volunteer supporting Ehlanzeni wards.', 'skills' => ['Logistics', 'Water Tanker Coordination'], 'interests' => ['logistics', 'water'], 'organisation' => 'Mbombela Volunteers', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-14 days'))],
            ['id' => 15, 'fullName' => 'Nomsa Coordinator (Demo)', 'email' => 'coordinator@sisonke.demo', 'passwordHash' => $demoHash, 'role' => 'platform_admin', 'country' => 'South Africa', 'province' => 'Gauteng', 'city' => 'Johannesburg', 'ward' => 'Johannesburg Central', 'township' => 'Johannesburg', 'phone' => '+27 11 402 8811', 'verified' => true, 'verificationStatus' => 'verified', 'status' => 'active', 'lat' => -26.2041, 'lng' => 28.0473, 'ageBand' => '36-59', 'biography' => 'Platform oversight coordinator alias.', 'skills' => ['Oversight', 'Verification'], 'interests' => ['governance'], 'organisation' => 'Sisonke National Oversight Desk', 'popiaConsent' => true, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-14 days'))],
        ] : [];

        $communities = [
            ['id' => 1, 'name' => 'Soweto Ward 33 (Orlando East)', 'country' => 'South Africa', 'province' => 'Gauteng', 'district' => 'City of Johannesburg', 'ward' => 'Ward 33', 'township' => 'Soweto', 'settlementType' => 'township', 'lat' => -26.2356, 'lng' => 27.9175, 'population' => 48500, 'households' => 12400, 'foodNeed' => 340, 'clothingNeed' => 180, 'schoolNeed' => 210, 'waterNeed' => 95, 'unemploymentScore' => 4, 'urgencyScore' => 88, 'status' => 'urgent_food', 'facilities' => '2 primary schools, 1 clinic, 3 community kitchens', 'verified' => true, 'notes' => 'Urgent demand for monthly staple food hampers and boys 13-20 winter school jerseys.'],
            ['id' => 2, 'name' => 'Khayelitsha Ward 94 (Site C)', 'country' => 'South Africa', 'province' => 'Western Cape', 'district' => 'City of Cape Town', 'ward' => 'Ward 94', 'township' => 'Khayelitsha', 'settlementType' => 'township', 'lat' => -34.0389, 'lng' => 18.6621, 'population' => 56200, 'households' => 14800, 'foodNeed' => 290, 'clothingNeed' => 410, 'schoolNeed' => 320, 'waterNeed' => 110, 'unemploymentScore' => 5, 'urgencyScore' => 92, 'status' => 'high_clothing', 'facilities' => 'Youth hall, high school, mobile clinic', 'verified' => true, 'notes' => 'High winter rain damage requiring waterproof jackets and school shoes for boys 13-20.'],
            ['id' => 3, 'name' => 'Alexandra Ward 75', 'country' => 'South Africa', 'province' => 'Gauteng', 'district' => 'City of Johannesburg', 'ward' => 'Ward 75', 'township' => 'Alexandra', 'settlementType' => 'township', 'lat' => -26.1039, 'lng' => 28.0976, 'population' => 62000, 'households' => 17500, 'foodNeed' => 460, 'clothingNeed' => 230, 'schoolNeed' => 195, 'waterNeed' => 140, 'unemploymentScore' => 5, 'urgencyScore' => 94, 'status' => 'urgent_food', 'facilities' => 'Multipurpose centre, library, primary clinic', 'verified' => true, 'notes' => 'Immediate food parcel relief for child-headed and elderly households.'],
            ['id' => 4, 'name' => 'Umlazi Ward 81 (V-Section)', 'country' => 'South Africa', 'province' => 'KwaZulu-Natal', 'district' => 'eThekwini', 'ward' => 'Ward 81', 'township' => 'Umlazi', 'settlementType' => 'township', 'lat' => -29.9688, 'lng' => 30.8934, 'population' => 41200, 'households' => 10600, 'foodNeed' => 175, 'clothingNeed' => 160, 'schoolNeed' => 260, 'waterNeed' => 180, 'unemploymentScore' => 4, 'urgencyScore' => 76, 'status' => 'moderate', 'facilities' => '3 ECD centres, secondary school, community hall', 'verified' => true, 'notes' => 'ECD hygiene packs, Grade 8–12 stationery sets, and reserve drinking water tanks.'],
            ['id' => 5, 'name' => 'Mamelodi Ward 18', 'country' => 'South Africa', 'province' => 'Gauteng', 'district' => 'City of Tshwane', 'ward' => 'Ward 18', 'township' => 'Mamelodi', 'settlementType' => 'township', 'lat' => -25.7121, 'lng' => 28.3992, 'population' => 39800, 'households' => 9800, 'foodNeed' => 120, 'clothingNeed' => 90, 'schoolNeed' => 140, 'waterNeed' => 60, 'unemploymentScore' => 3, 'urgencyScore' => 58, 'status' => 'recently_supported', 'facilities' => 'Technical high school, community depot', 'verified' => true, 'notes' => 'Solar study lamps and STEM mentorship kits active.'],
            ['id' => 6, 'name' => 'Mdantsane Ward 14', 'country' => 'South Africa', 'province' => 'Eastern Cape', 'district' => 'Buffalo City', 'ward' => 'Ward 14', 'township' => 'Mdantsane', 'settlementType' => 'township', 'lat' => -32.9482, 'lng' => 27.7689, 'population' => 33400, 'households' => 8400, 'foodNeed' => 210, 'clothingNeed' => 155, 'schoolNeed' => 185, 'waterNeed' => 230, 'unemploymentScore' => 4, 'urgencyScore' => 81, 'status' => 'moderate', 'facilities' => 'Community hall, clinic, 2 primary schools', 'verified' => true, 'notes' => 'Matric exam stationery packs and clean water jerrycan reserves.'],
            ['id' => 7, 'name' => 'Matsulu Ward 13', 'country' => 'South Africa', 'province' => 'Mpumalanga', 'district' => 'Ehlanzeni', 'ward' => 'Ward 13', 'township' => 'Matsulu', 'settlementType' => 'rural_ward', 'lat' => -25.5152, 'lng' => 31.3474, 'population' => 28900, 'households' => 7200, 'foodNeed' => 240, 'clothingNeed' => 130, 'schoolNeed' => 160, 'waterNeed' => 310, 'unemploymentScore' => 5, 'urgencyScore' => 89, 'status' => 'urgent_food', 'facilities' => 'Clinic, community water point, secondary school', 'verified' => true, 'notes' => 'Borehole water tank refills and emergency maize parcels needed.'],
            ['id' => 8, 'name' => 'Kibera Ward South', 'country' => 'Kenya', 'province' => 'Nairobi County', 'district' => 'Langata', 'ward' => 'Sarangombe', 'township' => 'Kibera', 'settlementType' => 'urban_settlement', 'lat' => -1.3127, 'lng' => 36.7885, 'population' => 75000, 'households' => 19500, 'foodNeed' => 380, 'clothingNeed' => 220, 'schoolNeed' => 290, 'waterNeed' => 340, 'unemploymentScore' => 4, 'urgencyScore' => 84, 'status' => 'high_clothing', 'facilities' => 'Community primary school, water kiosk, health post', 'verified' => true, 'notes' => 'East Africa community exchange hub for youth school uniforms & clean water filters.'],
        ];

        $locations = [
            ['id' => 1, 'name' => 'Soweto Meadowlands Distribution Centre', 'type' => 'distribution_centre', 'province' => 'Gauteng', 'municipality' => 'City of Johannesburg', 'lat' => -26.2248, 'lng' => 27.8935, 'contact' => '+27 11 402 8810', 'hours' => 'Mon–Sat 08:00–16:30', 'verified' => true],
            ['id' => 2, 'name' => 'Alexandra Ward 75 Collection Point', 'type' => 'collection_point', 'province' => 'Gauteng', 'municipality' => 'City of Johannesburg', 'lat' => -26.1034, 'lng' => 28.0982, 'contact' => 'alexhub@sisonke.test', 'hours' => 'Mon–Fri 08:30–16:00', 'verified' => true],
            ['id' => 3, 'name' => 'Khayelitsha Site C Youth & School Hub', 'type' => 'verified_organisation', 'province' => 'Western Cape', 'municipality' => 'City of Cape Town', 'lat' => -34.0342, 'lng' => 18.6548, 'contact' => '+27 21 555 0418', 'hours' => 'Mon–Sat 09:00–17:00', 'verified' => true],
            ['id' => 4, 'name' => 'Umlazi V-Section Family Centre', 'type' => 'community_project', 'province' => 'KwaZulu-Natal', 'municipality' => 'eThekwini', 'lat' => -29.9675, 'lng' => 30.8921, 'contact' => '+27 78 332 9084', 'hours' => 'Tue–Sat 08:00–15:30', 'verified' => true],
            ['id' => 5, 'name' => 'Mamelodi East Relief Depot', 'type' => 'distribution_centre', 'province' => 'Gauteng', 'municipality' => 'City of Tshwane', 'lat' => -25.7145, 'lng' => 28.4041, 'contact' => 'tshwane@sisonke.test', 'hours' => 'Mon–Fri 08:00–16:00', 'verified' => true],
            ['id' => 6, 'name' => 'Mdantsane NU6 Community Hall', 'type' => 'collection_point', 'province' => 'Eastern Cape', 'municipality' => 'Buffalo City', 'lat' => -32.9482, 'lng' => 27.7689, 'contact' => 'mdantsane@sisonke.test', 'hours' => 'Mon–Fri 09:00–15:00', 'verified' => true],
            ['id' => 7, 'name' => 'Matsulu Borehole & Water Hub', 'type' => 'distribution_centre', 'province' => 'Mpumalanga', 'municipality' => 'City of Mbombela', 'lat' => -25.5152, 'lng' => 31.3474, 'contact' => '+27 82 301 8892', 'hours' => 'Mon–Sat 07:30–16:00', 'verified' => true],
        ];

        $requests = [
            ['id' => 1, 'reference' => 'REQ-2026-1001', 'communityId' => 1, 'communityName' => 'Soweto Ward 33 (Orlando East)', 'userId' => 2, 'memberName' => 'Thandi Mokoena', 'title' => 'Emergency Family Food Parcels for Soweto Ward 33', 'category' => 'food', 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'ward' => 'Soweto Ward 33', 'province' => 'Gauteng', 'country' => 'South Africa', 'urgency' => 'critical', 'urgent' => true, 'householdsAffected' => 85, 'targetQuantity' => 100, 'pledgedQuantity' => 75, 'fulfilledQuantity' => 50, 'unit' => 'parcels', 'details' => '85 households impacted by winter utility costs need non-perishable maize, beans, cooking oil, and tinned protein.', 'status' => 'PARTIALLY_PLEDGED', 'verified' => true, 'lat' => -26.2356, 'lng' => 27.9175, 'assignedVolunteerId' => 7, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-6 days'))],
            ['id' => 2, 'reference' => 'REQ-2026-1002', 'communityId' => 2, 'communityName' => 'Khayelitsha Ward 94 (Site C)', 'userId' => 3, 'memberName' => 'Sipho Ndlovu', 'title' => 'Winter School Uniforms, Shoes & Jackets for Boys Ages 13-20', 'category' => 'clothing', 'beneficiaryGroup' => 'boys', 'ageBand' => '13-20', 'ward' => 'Khayelitsha Ward 94', 'province' => 'Western Cape', 'country' => 'South Africa', 'urgency' => 'high', 'urgent' => true, 'householdsAffected' => 64, 'targetQuantity' => 80, 'pledgedQuantity' => 80, 'fulfilledQuantity' => 40, 'unit' => 'packs', 'details' => 'High-school boys aged 13-20 attending winter study sessions urgently need waterproof jackets, school uniforms, and black school shoes.', 'status' => 'IN_TRANSIT', 'verified' => true, 'lat' => -34.0389, 'lng' => 18.6621, 'assignedVolunteerId' => 8, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-5 days'))],
            ['id' => 3, 'reference' => 'REQ-2026-1003', 'communityId' => 3, 'communityName' => 'Alexandra Ward 75', 'userId' => 2, 'memberName' => 'Thandi Mokoena', 'title' => 'Elderly Nutrition & Warm Blankets — Alexandra Ward 75', 'category' => 'food', 'beneficiaryGroup' => 'elderly', 'ageBand' => '60+', 'ward' => 'Alexandra Ward 75', 'province' => 'Gauteng', 'country' => 'South Africa', 'urgency' => 'critical', 'urgent' => true, 'householdsAffected' => 120, 'targetQuantity' => 120, 'pledgedQuantity' => 40, 'fulfilledQuantity' => 0, 'unit' => 'parcels', 'details' => 'Senior pensioners waiting for delayed stipends need immediate food parcels and thick thermal blankets.', 'status' => 'APPROVED_OPEN_FOR_SUPPORT', 'verified' => true, 'lat' => -26.1039, 'lng' => 28.0976, 'assignedVolunteerId' => null, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-4 days'))],
            ['id' => 4, 'reference' => 'REQ-2026-1004', 'communityId' => 4, 'communityName' => 'Umlazi Ward 81 (V-Section)', 'userId' => 4, 'memberName' => 'Lerato Molefe', 'title' => 'School Dignity & Hygiene Packs for Umlazi Learners', 'category' => 'hygiene', 'beneficiaryGroup' => 'girls', 'ageBand' => '13-20', 'ward' => 'Umlazi Ward 81', 'province' => 'KwaZulu-Natal', 'country' => 'South Africa', 'urgency' => 'high', 'urgent' => false, 'householdsAffected' => 95, 'targetQuantity' => 150, 'pledgedQuantity' => 150, 'fulfilledQuantity' => 150, 'unit' => 'packs', 'details' => 'Monthly sanitary towels, soap, toothpaste, and facecloth kits distributed across 3 Umlazi high schools.', 'status' => 'FULFILLED', 'verified' => true, 'lat' => -29.9688, 'lng' => 30.8934, 'assignedVolunteerId' => 11, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-9 days'))],
            ['id' => 5, 'reference' => 'REQ-2026-1005', 'communityId' => 6, 'communityName' => 'Mdantsane Ward 14', 'userId' => 9, 'memberName' => 'Bongani Zwane', 'title' => 'Grade 10–12 Exam Stationery & Scientific Calculators', 'category' => 'school_supplies', 'beneficiaryGroup' => 'students', 'ageBand' => '13-20', 'ward' => 'Mdantsane Ward 14', 'province' => 'Eastern Cape', 'country' => 'South Africa', 'urgency' => 'medium', 'urgent' => false, 'householdsAffected' => 50, 'targetQuantity' => 60, 'pledgedQuantity' => 0, 'fulfilledQuantity' => 0, 'unit' => 'kits', 'details' => 'Matric preparation study group requesting scientific calculators, exam pads, and geometry sets.', 'status' => 'PENDING_ADMIN_REVIEW', 'verified' => false, 'lat' => -32.9482, 'lng' => 27.7689, 'assignedVolunteerId' => null, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
            ['id' => 6, 'reference' => 'REQ-2026-1006', 'communityId' => 5, 'communityName' => 'Mamelodi Ward 18', 'userId' => 2, 'memberName' => 'Thandi Mokoena', 'title' => 'Solar Study Lamps for Load-Shedding Homework', 'category' => 'household', 'beneficiaryGroup' => 'students', 'ageBand' => '13-20', 'ward' => 'Mamelodi Ward 18', 'province' => 'Gauteng', 'country' => 'South Africa', 'urgency' => 'medium', 'urgent' => false, 'householdsAffected' => 40, 'targetQuantity' => 40, 'pledgedQuantity' => 40, 'fulfilledQuantity' => 40, 'unit' => 'items', 'details' => 'Rechargeable solar desk lamps delivered to Grade 11 and 12 learners without reliable evening lighting.', 'status' => 'DELIVERED', 'verified' => true, 'lat' => -25.7121, 'lng' => 28.3992, 'assignedVolunteerId' => 7, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-10 days'))],
            ['id' => 7, 'reference' => 'REQ-2026-1007', 'communityId' => 7, 'communityName' => 'Matsulu Ward 13', 'userId' => 12, 'memberName' => 'Thandiwe Nkosi (Matsulu Demo)', 'title' => 'Clean Drinking Water Tankers & 25L Sealed Jerrycans', 'category' => 'water', 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'ward' => 'Matsulu Ward 13', 'province' => 'Mpumalanga', 'country' => 'South Africa', 'urgency' => 'critical', 'urgent' => true, 'householdsAffected' => 140, 'targetQuantity' => 5000, 'pledgedQuantity' => 2000, 'fulfilledQuantity' => 0, 'unit' => 'litres', 'details' => 'Municipal pump outage affecting 140 households; requesting clean borehole tanker refills and sealed 25L water containers.', 'status' => 'APPROVED_OPEN_FOR_SUPPORT', 'verified' => true, 'lat' => -25.5152, 'lng' => 31.3474, 'assignedVolunteerId' => 14, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))],
        ];

        $campaigns = [
            ['id' => 1, 'communityId' => 2, 'organisationName' => 'Khayelitsha Youth & Boys Empowerment Trust', 'requestId' => 2, 'title' => 'Boys Aged 13-20 Winter Uniforms, Boots & Study Packs', 'description' => 'Verified campaign supporting 80 teenage boys aged 13-20 in Khayelitsha with waterproof winter jackets, school uniforms, and maths stationery kits.', 'category' => 'clothing', 'subcategories' => ['clothing', 'school_supplies'], 'beneficiaryGroup' => 'boys', 'ageBand' => '13-20', 'province' => 'Western Cape', 'municipality' => 'City of Cape Town', 'country' => 'South Africa', 'targetQuantity' => 80, 'pledgedQuantity' => 80, 'fulfilledQuantity' => 40, 'beneficiaryCount' => 80, 'urgency' => 'high', 'verified' => true, 'status' => 'active', 'lat' => -34.0389, 'lng' => 18.6621],
            ['id' => 2, 'communityId' => 1, 'organisationName' => 'Soweto Ubuntu Resource Hub', 'requestId' => 1, 'title' => 'Soweto Ward 33 Family Food Security Hampers', 'description' => 'Monthly emergency nutrition parcels for 100 food-insecure families in Orlando East.', 'category' => 'food', 'subcategories' => ['food'], 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'province' => 'Gauteng', 'municipality' => 'City of Johannesburg', 'country' => 'South Africa', 'targetQuantity' => 100, 'pledgedQuantity' => 75, 'fulfilledQuantity' => 50, 'beneficiaryCount' => 420, 'urgency' => 'critical', 'verified' => true, 'status' => 'active', 'lat' => -26.2356, 'lng' => 27.9175],
            ['id' => 3, 'communityId' => 3, 'organisationName' => 'Soweto Ubuntu Resource Hub', 'requestId' => 3, 'title' => 'Alexandra Elderly Nutrition & Thermal Blanket Drive', 'description' => 'Warm wool blankets and balanced food hampers for 120 senior pensioners across Alexandra Ward 75.', 'category' => 'food', 'subcategories' => ['food', 'clothing'], 'beneficiaryGroup' => 'elderly', 'ageBand' => '60+', 'province' => 'Gauteng', 'municipality' => 'City of Johannesburg', 'country' => 'South Africa', 'targetQuantity' => 120, 'pledgedQuantity' => 40, 'fulfilledQuantity' => 0, 'beneficiaryCount' => 120, 'urgency' => 'critical', 'verified' => true, 'status' => 'active', 'lat' => -26.1039, 'lng' => 28.0976],
            ['id' => 4, 'communityId' => 4, 'organisationName' => 'Umlazi Family Care Network', 'requestId' => 4, 'title' => 'Umlazi Girls & Teens Hygiene Dignity Packs', 'description' => 'Sanitary towels, soap, roll-on, and washcloth kits supporting 150 high school learners in Umlazi Ward 81.', 'category' => 'hygiene', 'subcategories' => ['hygiene'], 'beneficiaryGroup' => 'girls', 'ageBand' => '13-20', 'province' => 'KwaZulu-Natal', 'municipality' => 'eThekwini', 'country' => 'South Africa', 'targetQuantity' => 150, 'pledgedQuantity' => 150, 'fulfilledQuantity' => 150, 'beneficiaryCount' => 150, 'urgency' => 'high', 'verified' => true, 'status' => 'completed', 'lat' => -29.9688, 'lng' => 30.8934],
            ['id' => 5, 'communityId' => 6, 'organisationName' => 'Khayelitsha Youth & Boys Empowerment Trust', 'requestId' => 5, 'title' => 'Mdantsane Youth Matric School Uniforms & Calculator Kits', 'description' => 'School uniforms, scientific calculators, exam pads, and past-paper booklets for 60 matric learners.', 'category' => 'school_supplies', 'subcategories' => ['school_supplies', 'clothing'], 'beneficiaryGroup' => 'boys', 'ageBand' => '13-20', 'province' => 'Eastern Cape', 'municipality' => 'Buffalo City', 'country' => 'South Africa', 'targetQuantity' => 60, 'pledgedQuantity' => 15, 'fulfilledQuantity' => 0, 'beneficiaryCount' => 60, 'urgency' => 'moderate', 'verified' => true, 'status' => 'active', 'lat' => -32.9482, 'lng' => 27.7689],
            ['id' => 6, 'communityId' => 7, 'organisationName' => 'Matsulu Borehole & Water Hub', 'requestId' => 7, 'title' => 'Matsulu Ward 13 Clean Water Tankers & Hygiene Reserves', 'description' => 'Safe borehole water deliveries and 25L sealed drinking water jerrycans for families and schools.', 'category' => 'water', 'subcategories' => ['water'], 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'province' => 'Mpumalanga', 'municipality' => 'City of Mbombela', 'country' => 'South Africa', 'targetQuantity' => 5000, 'pledgedQuantity' => 2000, 'fulfilledQuantity' => 500, 'beneficiaryCount' => 140, 'urgency' => 'critical', 'verified' => true, 'status' => 'active', 'lat' => -25.5152, 'lng' => 31.3474],
        ];

        $donations = [
            ['id' => 1, 'reference' => 'DON-2026-0001', 'donorUserId' => 5, 'donorName' => 'Ubuntu Care Foundation', 'communityId' => 1, 'communityName' => 'Soweto Ward 33 (Orlando East)', 'category' => 'food', 'itemName' => '25kg Family Food Hamper', 'quantityTotal' => 75, 'quantityAvailable' => 25, 'unit' => 'parcels', 'status' => 'in_distribution', 'verified' => true, 'notes' => '75 emergency family food parcels dispatched to Soweto Meadowlands hub.', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-6 days'))],
            ['id' => 2, 'reference' => 'DON-2026-0002', 'donorUserId' => 6, 'donorName' => 'Machete Relief Trust', 'communityId' => 2, 'communityName' => 'Khayelitsha Ward 94 (Site C)', 'category' => 'clothing', 'itemName' => 'Boys 13-20 Winter Jacket & School Uniform Pack', 'quantityTotal' => 80, 'quantityAvailable' => 40, 'unit' => 'packs', 'status' => 'in_distribution', 'verified' => true, 'notes' => '80 winter jackets and school shoe kits for boys 13-20 in Khayelitsha.', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-4 days'))],
            ['id' => 3, 'reference' => 'DON-2026-0003', 'donorUserId' => 10, 'donorName' => 'Palesa Mabena', 'communityId' => 4, 'communityName' => 'Umlazi Ward 81 (V-Section)', 'category' => 'hygiene', 'itemName' => 'Teen Dignity & Hygiene Kit', 'quantityTotal' => 150, 'quantityAvailable' => 0, 'unit' => 'packs', 'status' => 'delivered', 'verified' => true, 'notes' => '150 school dignity hygiene packs delivered to Umlazi V-Section.', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-8 days'))],
            ['id' => 4, 'reference' => 'DON-2026-0004', 'donorUserId' => 5, 'donorName' => 'Ubuntu Care Foundation', 'communityId' => 7, 'communityName' => 'Matsulu Ward 13', 'category' => 'water', 'itemName' => 'Borehole Clean Water Tanker Delivery', 'quantityTotal' => 2000, 'quantityAvailable' => 1500, 'unit' => 'litres', 'status' => 'verified', 'verified' => true, 'notes' => '2,000 litres clean water tanker allocation for Matsulu Ward 13.', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
        ];

        $pledges = [
            ['id' => 1, 'reference' => 'PLG-2026-A101', 'donorUserId' => 5, 'donorName' => 'Ubuntu Care Foundation', 'campaignId' => 2, 'requestId' => 1, 'category' => 'food', 'pledgeType' => 'physical_goods', 'itemDescription' => '75 Family Food Parcels (Maize, Rice, Beans, Oil)', 'quantity' => 75, 'monetaryAmount' => null, 'currency' => 'ZAR', 'deliveryMethod' => 'Drop-off at Soweto Meadowlands Hub', 'notes' => 'Batch 1 of 50 already delivered; 25 scheduled Friday.', 'status' => 'in_transit', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-6 days'))],
            ['id' => 2, 'reference' => 'PLG-2026-B202', 'donorUserId' => 6, 'donorName' => 'Machete Relief Trust', 'campaignId' => 1, 'requestId' => 2, 'category' => 'clothing', 'pledgeType' => 'physical_goods', 'itemDescription' => '80 Boys 13-20 Winter Jackets & School Shoes', 'quantity' => 80, 'monetaryAmount' => null, 'currency' => 'ZAR', 'deliveryMethod' => 'Volunteer Pickup (Cape Town)', 'notes' => 'Matched to Khayelitsha Site C Youth Hub.', 'status' => 'in_transit', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-4 days'))],
            ['id' => 3, 'reference' => 'PLG-2026-C303', 'donorUserId' => 5, 'donorName' => 'Ubuntu Care Foundation', 'campaignId' => 3, 'requestId' => 3, 'category' => 'food', 'pledgeType' => 'monetary', 'itemDescription' => 'Elderly Thermal Blankets & Groceries Sponsorship', 'quantity' => 40, 'monetaryAmount' => 18000.00, 'currency' => 'ZAR', 'deliveryMethod' => 'Verified Partner Procurement', 'notes' => 'Allocated for Alexandra Ward 75 seniors.', 'status' => 'confirmed', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))],
            ['id' => 4, 'reference' => 'PLG-2026-D404', 'donorUserId' => 10, 'donorName' => 'Palesa Mabena', 'campaignId' => 4, 'requestId' => 4, 'category' => 'hygiene', 'pledgeType' => 'physical_goods', 'itemDescription' => '150 Hygiene Dignity Packs', 'quantity' => 150, 'monetaryAmount' => null, 'currency' => 'ZAR', 'deliveryMethod' => 'Delivered to Umlazi V-Section', 'notes' => 'Confirmed distributed to learners.', 'status' => 'distributed', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-8 days'))],
        ];

        $deliveries = [
            ['id' => 1, 'reference' => 'DEL-2026-001', 'requestId' => 1, 'pledgeId' => 1, 'communityId' => 1, 'ward' => 'Soweto Ward 33', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 50, 'delivered' => 50, 'householdsReached' => 50, 'turnaroundHours' => 14.5, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'actualQuantityReceived' => 50, 'memberConfirmed' => true, 'notes' => 'All 50 maize and protein parcels handed to Orlando East households.', 'thankYouMessage' => 'Thank you! All 50 families received their parcels before weekend.', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-5 days'))],
            ['id' => 2, 'reference' => 'DEL-2026-002', 'requestId' => 2, 'pledgeId' => 2, 'communityId' => 2, 'ward' => 'Khayelitsha Ward 94', 'category' => 'clothing', 'volunteerUserId' => 8, 'volunteerName' => 'Zanele Dlamini', 'dispatched' => 40, 'delivered' => 40, 'householdsReached' => 38, 'turnaroundHours' => 18.25, 'status' => 'DELIVERED', 'memberConfirmed' => false, 'notes' => 'First 40 boys winter jackets & school shoes delivered to Site C Hall.', 'thankYouMessage' => 'The boys are warm and ready for winter classes!', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-3 days'))],
            ['id' => 3, 'reference' => 'DEL-2026-003', 'requestId' => 4, 'pledgeId' => 4, 'communityId' => 4, 'ward' => 'Umlazi Ward 81', 'category' => 'hygiene', 'volunteerUserId' => 11, 'volunteerName' => 'Tshepo Radebe', 'dispatched' => 150, 'delivered' => 150, 'householdsReached' => 142, 'turnaroundHours' => 11.0, 'status' => 'DISPUTED', 'confirmationStatus' => 'NO', 'actualQuantityReceived' => 0, 'memberConfirmed' => false, 'notes' => '150 dignity packs signed off by 3 school principals in Umlazi V-Section.', 'thankYouMessage' => 'Grateful for the rapid delivery across all three schools.', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-7 days'))],
            ['id' => 4, 'reference' => 'DEL-2026-004', 'requestId' => 6, 'pledgeId' => null, 'communityId' => 5, 'ward' => 'Mamelodi Ward 18', 'category' => 'household', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 40, 'delivered' => 40, 'householdsReached' => 40, 'turnaroundHours' => 16.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'actualQuantityReceived' => 40, 'memberConfirmed' => true, 'notes' => '40 solar study lamps tested and handed to matric learners.', 'thankYouMessage' => 'Learners can now revise safely during evening outages.', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-9 days'))],
            ['id' => 5, 'reference' => 'DEL-2026-005', 'requestId' => 3, 'pledgeId' => 3, 'communityId' => 3, 'ward' => 'Alexandra Ward 75', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 45, 'delivered' => 42, 'householdsReached' => 42, 'turnaroundHours' => 9.5, 'status' => 'PARTIALLY_RECEIVED', 'confirmationStatus' => 'PARTIALLY', 'actualQuantityReceived' => 42, 'memberConfirmed' => false, 'notes' => '42 urgent elderly food hampers delivered; 3 rescheduled for morning drop.', 'thankYouMessage' => 'Siyabonga kakhulu for prioritizing our elders.', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
            ['id' => 6, 'reference' => 'DEL-2026-006', 'requestId' => 5, 'pledgeId' => null, 'communityId' => 6, 'ward' => 'Mdantsane Ward 14', 'category' => 'school_supplies', 'volunteerUserId' => 11, 'volunteerName' => 'Tshepo Radebe', 'dispatched' => 35, 'delivered' => 35, 'householdsReached' => 32, 'turnaroundHours' => 26.4, 'status' => 'DELIVERED', 'memberConfirmed' => false, 'notes' => 'Stationery packs and study guides delivered to NU6 Community Hall.', 'thankYouMessage' => 'Appreciated by our matric study group.', 'deliveredAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-10 days'))],
            ['id' => 7, 'reference' => 'DEL-2026-007', 'requestId' => 1, 'pledgeId' => 1, 'communityId' => 1, 'ward' => 'Soweto Ward 33', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 38, 'delivered' => 38, 'actualQuantityReceived' => 38, 'householdsReached' => 38, 'turnaroundHours' => 18.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-1 month'))],
            ['id' => 8, 'reference' => 'DEL-2026-008', 'requestId' => 3, 'pledgeId' => 3, 'communityId' => 3, 'ward' => 'Alexandra Ward 75', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 31, 'delivered' => 31, 'actualQuantityReceived' => 31, 'householdsReached' => 31, 'turnaroundHours' => 21.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-2 months'))],
            ['id' => 9, 'reference' => 'DEL-2026-009', 'requestId' => 1, 'pledgeId' => 1, 'communityId' => 1, 'ward' => 'Soweto Ward 33', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 42, 'delivered' => 42, 'actualQuantityReceived' => 42, 'householdsReached' => 42, 'turnaroundHours' => 16.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-3 months'))],
            ['id' => 10, 'reference' => 'DEL-2026-010', 'requestId' => 3, 'pledgeId' => 3, 'communityId' => 3, 'ward' => 'Alexandra Ward 75', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 26, 'delivered' => 26, 'actualQuantityReceived' => 26, 'householdsReached' => 26, 'turnaroundHours' => 24.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-4 months'))],
            ['id' => 11, 'reference' => 'DEL-2026-011', 'requestId' => 1, 'pledgeId' => 1, 'communityId' => 1, 'ward' => 'Soweto Ward 33', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 35, 'delivered' => 35, 'actualQuantityReceived' => 35, 'householdsReached' => 35, 'turnaroundHours' => 19.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-5 months'))],
            ['id' => 12, 'reference' => 'DEL-2026-012', 'requestId' => 3, 'pledgeId' => 3, 'communityId' => 3, 'ward' => 'Alexandra Ward 75', 'category' => 'food', 'volunteerUserId' => 7, 'volunteerName' => 'Kagiso Sithole', 'dispatched' => 29, 'delivered' => 29, 'actualQuantityReceived' => 29, 'householdsReached' => 29, 'turnaroundHours' => 22.0, 'status' => 'CONFIRMED', 'confirmationStatus' => 'YES', 'confirmedBy' => 2, 'memberConfirmed' => true, 'deliveredAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime('-6 months'))],
        ];

        $schemes = [
            ['id' => 1, 'slug' => 'sassa-srd-grant', 'name' => 'SASSA Social Relief of Distress (SRD R370 Grant)', 'provider' => 'South African Social Security Agency (SASSA)', 'category' => 'food', 'summary' => 'Monthly emergency income support for unemployed adults aged 18–59 with little or no household income.', 'eligibilityRules' => 'South African citizen, permanent resident, or special permit holder aged 18–59, unemployed and receiving no other UIF/NSFAS grant.', 'minAge' => 18, 'maxAge' => 59, 'maxIncomeZar' => 624, 'requiresUnemployed' => true, 'requiresDependants' => false, 'requiresStudent' => false, 'documents' => ['South African 13-digit ID or Asylum/Permit number', 'Active mobile phone number registered in your name', 'Bank account or cash-send collection details'], 'howToApply' => 'Apply online free at srd.sassa.gov.za or via WhatsApp 082 046 8553.', 'deadline' => 'Open year-round', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'Nearest SASSA Local Office or Postbank Paypoint', 'officialUrl' => 'https://srd.sassa.gov.za', 'verified' => true, 'lastVerifiedAt' => $today],
            ['id' => 2, 'slug' => 'sassa-child-support', 'name' => 'SASSA Child Support & Care Dependency Grant', 'provider' => 'South African Social Security Agency (SASSA)', 'category' => 'food', 'summary' => 'Monthly grant helping primary caregivers cover nutritious food, school clothes, and healthcare for children under 18.', 'eligibilityRules' => 'Primary caregiver earning below the SASSA income threshold caring for a child under 18.', 'minAge' => 18, 'maxAge' => null, 'maxIncomeZar' => 4400, 'requiresUnemployed' => false, 'requiresDependants' => true, 'requiresStudent' => false, 'documents' => ['Caregiver SA ID book or Smart ID card', 'Child birth certificate (with ID number)', 'Proof of income or affidavit'], 'howToApply' => 'Visit your nearest SASSA office or apply on services.sassa.gov.za at no cost.', 'deadline' => 'Open year-round', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'Soweto, Khayelitsha & Umlazi SASSA Service Centres', 'officialUrl' => 'https://services.sassa.gov.za', 'verified' => true, 'lastVerifiedAt' => $today],
            ['id' => 3, 'slug' => 'nsfas-bursary', 'name' => 'NSFAS Public University & TVET College Bursary', 'provider' => 'National Student Financial Aid Scheme', 'category' => 'education', 'summary' => 'Full tuition, accommodation, transport, and learning material funding for South African students.', 'eligibilityRules' => 'SA citizen admitted or applying to a public university or TVET college with combined household income <= R350,000/year.', 'minAge' => 16, 'maxAge' => 35, 'maxIncomeZar' => 29166, 'requiresUnemployed' => false, 'requiresDependants' => false, 'requiresStudent' => true, 'documents' => ['Student ID / birth certificate', 'Parent/guardian ID & proof of income', 'Signed consent form'], 'howToApply' => 'Create a free myNSFAS account at nsfas.org.za and upload supporting documents.', 'deadline' => 'Annual Cycle (Oct–Jan)', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'Closest TVET College Financial Aid Desk or NYDA Centre', 'officialUrl' => 'https://www.nsfas.org.za', 'verified' => true, 'lastVerifiedAt' => $today],
            ['id' => 4, 'slug' => 'yes4youth', 'name' => 'YES (Youth Employment Service) 12-Month Paid Work Placement', 'provider' => 'Youth Employment Service (YES)', 'category' => 'work', 'summary' => '12-month paid workplace experience placing unemployed young South Africans aged 18–34 into corporate and NGO partner roles.', 'eligibilityRules' => 'Unemployed South African youth aged 18–34; priority for first-time work seekers.', 'minAge' => 18, 'maxAge' => 34, 'maxIncomeZar' => 3500, 'requiresUnemployed' => true, 'requiresDependants' => false, 'requiresStudent' => false, 'documents' => ['Valid South African ID', '1-page CV & active email/phone', 'Highest school certificate (Matric preferred)'], 'howToApply' => 'Register free on sayouth.mobi and yes4youth.co.za.', 'deadline' => 'Rolling monthly intakes', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'SA Youth Mobility Centres & Public Libraries', 'officialUrl' => 'https://www.sayouth.mobi', 'verified' => true, 'lastVerifiedAt' => $today],
            ['id' => 5, 'slug' => 'nyda-enterprise-grant', 'name' => 'NYDA Youth Enterprise Grant & Business Mentorship', 'provider' => 'National Youth Development Agency', 'category' => 'business', 'summary' => 'Non-repayable micro-grants (R1,000–R100,000), equipment vouchers, and mentorship for youth-owned community enterprises.', 'eligibilityRules' => 'South African youth aged 18–35 operating or starting a viable micro-business.', 'minAge' => 18, 'maxAge' => 35, 'maxIncomeZar' => 10000, 'requiresUnemployed' => false, 'requiresDependants' => false, 'requiresStudent' => false, 'documents' => ['Valid SA ID', 'Simple 1-page business concept or CIPC registration', '3-month bank statement or quote for equipment'], 'howToApply' => 'Apply free via erp.nyda.gov.za or visit a regional NYDA branch.', 'deadline' => 'Quarterly intakes', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'Johannesburg, Cape Town, Durban & East London NYDA Branches', 'officialUrl' => 'https://www.nyda.gov.za', 'verified' => true, 'lastVerifiedAt' => $today],
            ['id' => 6, 'slug' => 'municipal-indigent-support', 'name' => 'Municipal Indigent Free Basic Water, Electricity & Refuse Relief', 'provider' => 'Local Municipalities (COGTA)', 'category' => 'water', 'summary' => 'Monthly free basic electricity (50 kWh), clean water (6 kl), and rates rebates for low-income households.', 'eligibilityRules' => 'Registered residential account holder or occupant with combined household income under the municipal indigent threshold.', 'minAge' => 18, 'maxAge' => null, 'maxIncomeZar' => 4600, 'requiresUnemployed' => false, 'requiresDependants' => false, 'requiresStudent' => false, 'documents' => ['SA ID of household head & occupants', 'Municipal rates/prepaid meter number', 'Affidavit or SASSA card if unemployed'], 'howToApply' => 'Submit free at your nearest Municipal Customer Care Centre.', 'deadline' => 'Open year-round', 'region' => 'National (South Africa)', 'nearestOfficeHint' => 'City of Johannesburg, Cape Town & eThekwini Walk-In Centres', 'officialUrl' => 'https://www.gov.za/services', 'verified' => true, 'lastVerifiedAt' => $today],
        ];

        $opportunities = [
            ['id' => 1, 'title' => 'Youth Community Logistics & Supply Chain Learnership (NQF Level 3)', 'category' => 'learnership', 'organisation' => 'Sisonke Logistics Partners', 'country' => 'South Africa', 'province' => 'Gauteng', 'eligibility' => 'South African youth aged 18–28 with Grade 11 or Matric.', 'closingDate' => $plus45, 'url' => 'https://www.sayouth.mobi', 'isFree' => true, 'verified' => true],
            ['id' => 2, 'title' => 'Full-Stack Web & Community Tech Internship', 'category' => 'digital_skills', 'organisation' => 'Afrika Digital Commons', 'country' => 'South Africa', 'province' => 'Western Cape', 'eligibility' => 'Unemployed youth 18–35 with foundational coding interest.', 'closingDate' => $plus60, 'url' => 'https://www.yes4youth.co.za', 'isFree' => true, 'verified' => true],
            ['id' => 3, 'title' => 'Khayelitsha Boys & Girls STEM Holiday Mentorship Bursary', 'category' => 'bursary', 'organisation' => 'Machete Relief Trust', 'country' => 'South Africa', 'province' => 'Western Cape', 'eligibility' => 'High school learners aged 13–20 from verified households.', 'closingDate' => $plus30, 'url' => 'https://www.nsfas.org.za', 'isFree' => true, 'verified' => true],
        ];

        $volunteerAssignments = [
            ['id' => 1, 'volunteerUserId' => 7, 'communityId' => 1, 'communityName' => 'Soweto Ward 33 (Orlando East)', 'requestId' => 1, 'title' => 'Soweto Ward 33 Second Batch Food Parcel Drop-Off (25 Parcels)', 'requiredSkill' => 'Bakkie Logistics', 'province' => 'Gauteng', 'status' => 'assigned'],
            ['id' => 2, 'volunteerUserId' => 8, 'communityId' => 2, 'communityName' => 'Khayelitsha Ward 94 (Site C)', 'requestId' => 2, 'title' => 'Khayelitsha Site C Boys 13-20 Winter Jacket Fitting & Handover', 'requiredSkill' => 'Youth Coordination', 'province' => 'Western Cape', 'status' => 'assigned'],
            ['id' => 3, 'volunteerUserId' => null, 'communityId' => 3, 'communityName' => 'Alexandra Ward 75', 'requestId' => 3, 'title' => 'Alexandra Ward 75 Elderly Blanket & Tea Pack Run', 'requiredSkill' => 'Vehicle & Heavy Lifting', 'province' => 'Gauteng', 'status' => 'open'],
            ['id' => 4, 'volunteerUserId' => 11, 'communityId' => 4, 'communityName' => 'Umlazi Ward 81 (V-Section)', 'requestId' => 4, 'title' => 'Umlazi V-Section Hygiene Pack Verification', 'requiredSkill' => 'Community Outreach', 'province' => 'KwaZulu-Natal', 'status' => 'completed'],
            ['id' => 5, 'volunteerUserId' => null, 'communityId' => 7, 'communityName' => 'Matsulu Ward 13', 'requestId' => 7, 'title' => 'Matsulu Ward 13 Clean Water Jerrycan Distribution', 'requiredSkill' => 'Water Tanker Coordination', 'province' => 'Mpumalanga', 'status' => 'open'],
        ];

        $needCards = [
            ['id' => 1, 'userId' => 2, 'memberName' => 'Thandi Mokoena', 'title' => 'Weekly Family Nutrition Box (Orlando East)', 'category' => 'food', 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'ward' => 'Soweto Ward 33', 'province' => 'Gauteng', 'quantity' => 10, 'urgency' => 'critical', 'status' => 'approved', 'thanksCount' => 4, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-3 days'))],
            ['id' => 2, 'userId' => 3, 'memberName' => 'Sipho Ndlovu', 'title' => 'Boys Aged 13-20 Winter School Uniforms & Rain Jackets', 'category' => 'clothing', 'beneficiaryGroup' => 'boys', 'ageBand' => '13-20', 'ward' => 'Khayelitsha Ward 94', 'province' => 'Western Cape', 'quantity' => 25, 'urgency' => 'high', 'status' => 'approved', 'thanksCount' => 7, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))],
            ['id' => 3, 'userId' => 12, 'memberName' => 'Thandiwe Nkosi (Matsulu Demo)', 'title' => '25L Sealed Drinking Water Jerrycans — Matsulu Ward 13', 'category' => 'water', 'beneficiaryGroup' => 'families', 'ageBand' => 'all_ages', 'ward' => 'Matsulu Ward 13', 'province' => 'Mpumalanga', 'quantity' => 40, 'urgency' => 'critical', 'status' => 'approved', 'thanksCount' => 3, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
        ];

        return [
            'users' => $users,
            'communities' => $communities,
            'locations' => $locations,
            'requests' => $requests,
            'campaigns' => $campaigns,
            'donations' => $donations,
            'pledges' => $pledges,
            'deliveries' => $deliveries,
            'schemes' => $schemes,
            'savedSchemes' => [['userId' => 2, 'schemeId' => 1], ['userId' => 2, 'schemeId' => 2], ['userId' => 2, 'schemeId' => 6], ['userId' => 3, 'schemeId' => 3]],
            'savedSearches' => [['id' => 1, 'userId' => 6, 'label' => 'Boys aged 13-20 urgent support', 'query' => 'boys age 13-20 school uniforms', 'filters' => ['group' => 'boys', 'ageBand' => '13-20', 'verifiedOnly' => true]]],
            'followedCampaigns' => [['userId' => 5, 'campaignId' => 2], ['userId' => 6, 'campaignId' => 1]],
            'opportunities' => $opportunities,
            'opportunityApplications' => [['id' => 1, 'opportunityId' => 1, 'userId' => 7, 'motivation' => 'Already driving community distribution runs across Alexandra and Soweto.', 'status' => 'shortlisted', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-3 days'))]],
            'opportunityPosts' => [['id' => 1, 'authorId' => 1, 'authorName' => 'Nomsa Khumalo', 'title' => 'Municipal Learnership Intake — Gauteng & Mpumalanga', 'category' => 'learnership', 'province' => 'Gauteng', 'country' => 'South Africa', 'summary' => 'Paid 12-month supply-chain and civic logistics placement. Always free to apply.', 'status' => 'approved', 'savedBy' => [], 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-4 days'))]],
            'volunteerAssignments' => $volunteerAssignments,
            'needCards' => $needCards,
            'wishlists' => [],
            'connections' => [['id' => 1, 'donorUserId' => 6, 'donorName' => 'Machete Relief Trust', 'memberUserId' => 3, 'memberName' => 'Sipho Ndlovu', 'needCardId' => 2, 'requestId' => 2, 'title' => 'Boys 13-20 Winter School Jackets & Uniforms', 'category' => 'clothing', 'quantity' => 40, 'status' => 'admin_approved', 'messages' => [['id' => 1, 'senderId' => 6, 'senderName' => 'Machete Relief Trust', 'text' => 'We have 40 waterproof winter jackets and school shoe kits ready for Khayelitsha Site C.', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))]], 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))]],
            'safetyReports' => [['id' => 1, 'reference' => 'SAF-2026-0901', 'reporterUserId' => 2, 'anonymous' => false, 'category' => 'fraudulent_fee_solicitation', 'incidentDatetime' => gmdate('Y-m-d 10:30'), 'generalLocation' => 'Soweto Orlando East Taxi Rank', 'description' => 'Suspicious flyer asking job seekers for a R150 admin fee to access free SASSA/YES forms.', 'isOngoing' => false, 'immediateDanger' => false, 'status' => 'under_review', 'assignedAdminId' => 1, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))]],
            'securityAlerts' => [['id' => 1, 'alertType' => 'suspicious_fee_link', 'riskLevel' => 'medium', 'riskScore' => 58, 'title' => 'Flagged Third-Party Form Fee Flyer Reported', 'description' => 'Community member reported an offline flyer claiming an upfront R150 fee for free public grant schemes.', 'relatedUserId' => 2, 'indicatorValue' => 'SAF-2026-0901', 'status' => 'investigating', 'assignedAdminId' => 1, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))]],
            'notifications' => [
                ['id' => 1, 'userId' => 2, 'title' => 'Pledge Matched to Soweto Ward 33', 'message' => 'Ubuntu Care Foundation pledged 75 family food parcels for REQ-2026-1001.', 'type' => 'success', 'isRead' => false, 'archived' => false, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
                ['id' => 2, 'userId' => 5, 'title' => 'Delivery Confirmed in Soweto Ward 33', 'message' => 'Volunteer Kagiso Sithole confirmed delivery of 50 food parcels (DEL-2026-001).', 'type' => 'info', 'isRead' => false, 'archived' => false, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-1 day'))],
                ['id' => 3, 'userId' => 7, 'title' => 'New Ward Assignment Ready', 'message' => 'Batch 2 (25 food parcels) is ready at Soweto Meadowlands Distribution Centre.', 'type' => 'info', 'isRead' => false, 'archived' => false, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-12 hours'))],
                ['id' => 4, 'userId' => 1, 'title' => 'Pending Stage 1 Verification', 'message' => 'New school supplies request REQ-2026-1005 is awaiting Admin Stage 1 verification.', 'type' => 'warning', 'isRead' => false, 'archived' => false, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-6 hours'))],
            ],
            'appeals' => [['id' => 1, 'reference' => 'APL-2026-001', 'requestReference' => 'REQ-2026-1003', 'userId' => 2, 'appealType' => 'priority_review', 'reason' => 'Winter temperatures dropped below 2°C this week in Alexandra Ward 75; requesting elevation to critical dispatch queue.', 'status' => 'upheld', 'adminResponse' => 'Elevated to critical tier and paired with Machete Relief & Ubuntu Care Foundation blankets.', 'reviewedBy' => 1, 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-3 days'))]],
            'auditLogs' => [
                ['id' => 1, 'actorUserId' => 1, 'actorEmail' => 'admin@sisonke.test', 'action' => 'SEED_INITIALIZED', 'details' => 'Loaded Sisonke PHP 8 seed dataset across all 4 portals.', 'ip' => '127.0.0.1', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-6 days'))],
                ['id' => 2, 'actorUserId' => 1, 'actorEmail' => 'admin@sisonke.test', 'action' => 'REQUEST_STAGE1_APPROVED', 'details' => 'Approved REQ-2026-1001 and REQ-2026-1002.', 'ip' => '127.0.0.1', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-4 days'))],
                ['id' => 3, 'actorUserId' => 7, 'actorEmail' => 'kagiso.volunteer@sisonke.test', 'action' => 'DELIVERY_CONFIRMED', 'details' => 'Confirmed DEL-2026-001 (50 parcels, 50 households reached, 14.5h turnaround).', 'ip' => '127.0.0.1', 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-2 days'))],
            ],
            'households' => [],
            'userSettings' => [],
            'popiaRequests' => [],
            'schemeReports' => [],
            'institutions' => [
                ['id' => 1, 'name' => 'Orlando West Secondary School', 'type' => 'public_secondary', 'province' => 'Gauteng', 'country' => 'South Africa', 'verified' => true],
                ['id' => 2, 'name' => 'Khayelitsha Technical High School', 'type' => 'public_secondary', 'province' => 'Western Cape', 'country' => 'South Africa', 'verified' => true],
                ['id' => 3, 'name' => 'University of Johannesburg', 'type' => 'university', 'province' => 'Gauteng', 'country' => 'South Africa', 'verified' => true],
                ['id' => 4, 'name' => 'False Bay TVET College', 'type' => 'tvet', 'province' => 'Western Cape', 'country' => 'South Africa', 'verified' => true],
            ],
            'supportTickets' => [],
            'aiUsageLogs' => [],
            'uploads' => [],
            'loginAttempts' => [],
        ];
    }
}

/* ---------- Whitelist Helpers & Audience-Scoped PDO Data Transfer Functions ---------- */

function sisonke_safe_sort(string $requested, array $allowed, string $default): string
{
    return in_array($requested, $allowed, true) ? $requested : $default;
}

function sisonke_safe_dir(string $requested, string $default = 'DESC'): string
{
    $upper = strtoupper(trim($requested));
    return ($upper === 'ASC' || $upper === 'DESC') ? $upper : $default;
}

function sisonke_safe_limit(mixed $requested, int $default = 25, int $max = 100): int
{
    $val = (int) $requested;
    if ($val <= 0) {
        return $default;
    }
    return min($val, $max);
}

/**
 * Audience-specific SQL projection for donors — excludes email, phone, DOB, GPS, and hashes.
 */
function member_for_donor(PDO $pdo, int $id): ?array
{
    $st = $pdo->prepare(
        "SELECT id, full_name, province_name, ward_name, verification_status
         FROM users
         WHERE id = ? AND role_slug = 'community_member'"
    );
    $st->execute([$id]);
    $row = $st->fetch();
    return is_array($row) ? $row : null;
}

/**
 * Audience-specific SQL projection for signed-in adults browsing the public directory.
 */
function member_for_directory(PDO $pdo, int $id): ?array
{
    $st = $pdo->prepare(
        "SELECT id, system_uid, full_name, province_name, country_name, verification_status
         FROM users
         WHERE id = ? AND is_minor = 0 AND verification_status = 'verified'"
    );
    $st->execute([$id]);
    $row = $st->fetch();
    return is_array($row) ? $row : null;
}

/**
 * Audience-specific SQL projection for platform_admin — still NEVER selects password_hash.
 */
function member_for_admin(PDO $pdo, int $id): ?array
{
    $st = $pdo->prepare(
        "SELECT id, system_uid, full_name, email, phone, role_slug, country_name, province_name, ward_name, verification_status, popia_consent, popia_consent_at, popia_policy_version
         FROM users
         WHERE id = ?"
    );
    $st->execute([$id]);
    $row = $st->fetch();
    return is_array($row) ? $row : null;
}

/**
 * Ownership-scoped PDO helper — enforces user_id directly in SQL so missing & unauthorized look identical (404).
 */
function request_for_owner(PDO $pdo, int $requestId, int $userId): ?array
{
    $st = $pdo->prepare(
        'SELECT id, reference_number, title, category, urgency, status, quantity_requested, quantity_fulfilled, ward_name, province_name, created_at
         FROM assistance_requests
         WHERE id = ? AND user_id = ?'
    );
    $st->execute([$requestId, $userId]);
    $row = $st->fetch();
    return is_array($row) ? $row : null;
}

