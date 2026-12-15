<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Natural-Language Donation & Need Matching Service
 */

require_once dirname(__DIR__) . '/config/constants.php';
require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/includes/helpers.php';

final class MatchingService
{
    public static function parseQuery(string $query): array
    {
        $raw = trim($query);
        $lower = strtolower($raw);

        $categories = [];
        foreach (SISONKE_CATEGORY_ALIASES as $alias => $canon) {
            if (str_contains($lower, $alias)) {
                $categories[] = $canon;
            }
        }
        $categories = array_values(array_unique($categories));

        $groups = [];
        if (preg_match('/\b(boy|boys|teenage boys|young men)\b/i', $raw)) {
            $groups[] = 'boys';
        }
        if (preg_match('/\b(girl|girls|teenage girls|young women)\b/i', $raw)) {
            $groups[] = 'girls';
        }
        if (preg_match('/\b(elder|elderly|senior|seniors|pensioner|pensioners|gogo)\b/i', $raw)) {
            $groups[] = 'elderly';
        }
        if (preg_match('/\b(child|children|kids|ecd|toddler)\b/i', $raw)) {
            $groups[] = 'children';
        }
        if (preg_match('/\b(student|students|learner|learners|matric|school)\b/i', $raw)) {
            $groups[] = 'students';
        }
        if (preg_match('/\b(family|families|household|households)\b/i', $raw)) {
            $groups[] = 'families';
        }

        $ageBand = null;
        if (preg_match('/\b(13\s*[-–to]+\s*20|teen|teens|adolescent)\b/i', $raw)) {
            $ageBand = '13-20';
        } elseif (preg_match('/\b(6\s*[-–to]+\s*12|primary)\b/i', $raw)) {
            $ageBand = '6-12';
        } elseif (preg_match('/\b(60\+|elder|elderly|pensioner)\b/i', $raw)) {
            $ageBand = '60+';
        }

        $quantity = null;
        if (preg_match('/\b(\d{1,5})\s*(parcels|packs|kits|items|litres|liters|uniforms|jackets|shoes|blankets|bags|boxes)?\b/i', $raw, $m)) {
            $num = (int) $m[1];
            if ($num > 0 && $num !== 13 && $num !== 20) {
                $quantity = $num;
            }
        }

        $locationHints = [];
        $knownPlaces = [
            'soweto', 'khayelitsha', 'alexandra', 'umlazi', 'mamelodi', 'mdantsane',
            'matsulu', 'mbombela', 'johannesburg', 'cape town', 'durban', 'pretoria',
            'gauteng', 'western cape', 'kwazulu-natal', 'eastern cape', 'mpumalanga',
            'kibera', 'nairobi', 'kenya', 'south africa', 'orlando', 'site c',
        ];
        foreach ($knownPlaces as $place) {
            if (str_contains($lower, $place)) {
                $locationHints[] = $place;
            }
        }

        $urgent = (bool) preg_match('/\b(urgent|emergency|critical|immediate|asap)\b/i', $raw);
        $tokens = array_values(array_filter(
            preg_split('/[^a-z0-9]+/i', $lower) ?: [],
            static fn (string $t): bool => strlen($t) >= 3 && !in_array($t, ['the', 'and', 'for', 'with', 'want', 'have', 'need', 'needs', 'help', 'donate', 'near', 'from', 'that', 'this', 'into', 'are', 'aged', 'ages'], true)
        ));

        return [
            'raw' => $raw,
            'categories' => $categories,
            'beneficiaryGroups' => array_values(array_unique($groups)),
            'ageBand' => $ageBand,
            'quantity' => $quantity,
            'locations' => $locationHints,
            'urgent' => $urgent,
            'tokens' => array_values(array_unique($tokens)),
        ];
    }

    public static function scoreItem(array $item, array $parsed): array
    {
        $score = 10;
        $reasons = [];

        $haystack = strtolower(implode(' ', [
            (string) ($item['title'] ?? ''),
            (string) ($item['description'] ?? ($item['details'] ?? '')),
            (string) ($item['category'] ?? ''),
            (string) ($item['beneficiaryGroup'] ?? ''),
            (string) ($item['ageBand'] ?? ''),
            (string) ($item['province'] ?? ''),
            (string) ($item['municipality'] ?? ($item['ward'] ?? '')),
            (string) ($item['communityName'] ?? ''),
            (string) ($item['country'] ?? ''),
        ]));

        $itemCat = normalize_category_slug((string) ($item['category'] ?? ''));
        $subCats = array_map('normalize_category_slug', is_array($item['subcategories'] ?? null) ? $item['subcategories'] : []);
        foreach ($parsed['categories'] as $cat) {
            if ($cat === $itemCat || in_array($cat, $subCats, true)) {
                $score += 34;
                $reasons[] = 'Matches category: ' . sisonke_category_label($cat);
            }
        }

        $itemGroup = strtolower((string) ($item['beneficiaryGroup'] ?? ''));
        foreach ($parsed['beneficiaryGroups'] as $grp) {
            if ($grp === $itemGroup || str_contains($haystack, $grp)) {
                $score += 20;
                $reasons[] = 'Beneficiary match: ' . ucfirst($grp);
            }
        }

        if ($parsed['ageBand'] !== null && (($item['ageBand'] ?? '') === $parsed['ageBand'] || str_contains($haystack, $parsed['ageBand']))) {
            $score += 18;
            $reasons[] = 'Age band match: ' . $parsed['ageBand'];
        }

        foreach ($parsed['locations'] as $loc) {
            if (str_contains($haystack, $loc)) {
                $score += 22;
                $reasons[] = 'Location match: ' . ucwords($loc);
            }
        }

        $urg = strtolower((string) ($item['urgency'] ?? 'medium'));
        if ($parsed['urgent'] && in_array($urg, ['critical', 'high'], true)) {
            $score += 14;
            $reasons[] = 'Urgent priority';
        } elseif ($urg === 'critical') {
            $score += 8;
        }

        foreach ($parsed['tokens'] as $tok) {
            if (str_contains($haystack, $tok)) {
                $score += 4;
            }
        }

        if (!empty($item['verified'])) {
            $score += 5;
        }

        return [
            'score' => min(100, $score),
            'reasons' => array_slice(array_values(array_unique($reasons)), 0, 4),
        ];
    }

    public static function search(array $db, string $query, array $filters = []): array
    {
        $parsed = self::parseQuery($query);
        $catFilter = !empty($filters['category']) ? normalize_category_slug((string) $filters['category']) : '';
        $provFilter = strtolower(trim((string) ($filters['province'] ?? '')));
        $groupFilter = strtolower(trim((string) ($filters['beneficiaryGroup'] ?? '')));

        $matches = [];
        foreach (($db['campaigns'] ?? []) as $c) {
            if (($c['status'] ?? 'active') === 'closed') {
                continue;
            }
            if ($catFilter !== '' && normalize_category_slug((string) ($c['category'] ?? '')) !== $catFilter) {
                continue;
            }
            if ($provFilter !== '' && !sisonke_str_contains_ci((string) ($c['province'] ?? ''), $provFilter)) {
                continue;
            }
            if ($groupFilter !== '' && strtolower((string) ($c['beneficiaryGroup'] ?? '')) !== $groupFilter) {
                continue;
            }
            $scored = self::scoreItem($c, $parsed);
            $matches[] = array_merge($c, [
                'matchType' => 'campaign',
                'matchScore' => $scored['score'],
                'matchReasons' => $scored['reasons'],
            ]);
        }

        foreach (($db['requests'] ?? []) as $r) {
            if (in_array((string) ($r['status'] ?? ''), ['REJECTED', 'WITHDRAWN', 'CLOSED'], true)) {
                continue;
            }
            if ($catFilter !== '' && normalize_category_slug((string) ($r['category'] ?? '')) !== $catFilter) {
                continue;
            }
            if ($provFilter !== '' && !sisonke_str_contains_ci((string) ($r['province'] ?? ''), $provFilter)) {
                continue;
            }
            if ($groupFilter !== '' && strtolower((string) ($r['beneficiaryGroup'] ?? '')) !== $groupFilter) {
                continue;
            }
            $scored = self::scoreItem($r, $parsed);
            $matches[] = array_merge($r, [
                'matchType' => 'request',
                'matchScore' => $scored['score'],
                'matchReasons' => $scored['reasons'],
            ]);
        }

        usort($matches, static fn (array $a, array $b): int => ($b['matchScore'] <=> $a['matchScore']));
        return [
            'parsed' => $parsed,
            'total' => count($matches),
            'results' => array_slice($matches, 0, 30),
        ];
    }
}
