<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Matching Parser & Scoring Test
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$root = dirname(__DIR__);
require_once $root . '/config/database.php';
require_once $root . '/services/MatchingService.php';

$failures = [];
$assert = static function (bool $cond, string $msg) use (&$failures): void {
    if (!$cond) {
        $failures[] = $msg;
    }
};

// 1. Parse natural-language query for boys 13-20 needing uniforms
$parsed = MatchingService::parseQuery('Urgent winter school uniforms for boys 13-20 in Khayelitsha');
$assert(in_array('clothing', $parsed['categories'], true) || in_array('school_supplies', $parsed['categories'], true), 'Expected clothing or school_supplies category to be parsed');
$assert(in_array('boys', $parsed['beneficiaryGroups'], true), 'Expected boys beneficiary group');
$assert($parsed['ageBand'] === '13-20', 'Expected ageBand 13-20');
$assert(in_array('khayelitsha', $parsed['locations'], true), 'Expected khayelitsha location hint');
$assert($parsed['urgent'] === true, 'Expected urgent flag to be true');

// 2. Search against seed dataset (no external DB mutation)
$seed = SisonkeStore::buildSeedData();
$res = MatchingService::search($seed, 'boys 13-20 needing uniforms in Khayelitsha');
$assert($res['total'] > 0, 'Expected at least 1 match in seed dataset');
$top = $res['results'][0] ?? [];
$assert(!empty($top), 'Expected top match result');
$assert((int) ($top['matchScore'] ?? 0) >= 40, 'Expected top match score >= 40, got ' . (int) ($top['matchScore'] ?? 0));
$assert(
    str_contains(strtolower((string) ($top['title'] ?? '')), 'boys') ||
    str_contains(strtolower((string) ($top['communityName'] ?? ($top['province'] ?? ''))), 'western cape'),
    'Expected top match to relate to boys or Khayelitsha/Western Cape'
);

// 3. Ensure food urgency query ranks food items high and avoids exposing user PII keys
$foodRes = MatchingService::search($seed, 'urgent 50 food parcels Soweto');
$assert($foodRes['parsed']['quantity'] === 50, 'Expected quantity 50 to be parsed');
$assert(in_array('food', $foodRes['parsed']['categories'], true), 'Expected food category to be parsed');
$assert($foodRes['total'] > 0, 'Expected food matches');
foreach ($foodRes['results'] as $row) {
    foreach (['passwordHash', 'password_hash', 'idHash', 'phone', 'email'] as $piiKey) {
        $assert(!array_key_exists($piiKey, $row), "Sensitive key {$piiKey} leaked in MatchingService::search output");
    }
}

// 4. Filter isolation
$waterRes = MatchingService::search($seed, '', ['category' => 'water']);
foreach ($waterRes['results'] as $row) {
    $assert(normalize_category_slug((string) ($row['category'] ?? '')) === 'water', 'Category filter returned non-water item');
}

if ($failures !== []) {
    foreach ($failures as $f) {
        echo 'FAIL: ' . $f . "\n";
    }
    exit(1);
}

echo 'All MatchingService parser, ranking, filter, and zero-PII checks passed (' . $res['total'] . " Khayelitsha matches).\n";
exit(0);
