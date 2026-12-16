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
        $ageFilter = strtolower(trim((string) ($filters['ageBand'] ?? '')));
        $urgencyFilter = strtolower(trim((string) ($filters['urgency'] ?? '')));
        $verifiedOnly = !empty($filters['verifiedOnly']);
        $radiusKm = max(0.0, (float) ($filters['radiusKm'] ?? 0));
        $originLat = isset($filters['lat']) && is_numeric($filters['lat']) ? (float) $filters['lat'] : null;
        $originLng = isset($filters['lng']) && is_numeric($filters['lng']) ? (float) $filters['lng'] : null;

        $withinFilters = static function (array $item) use ($ageFilter, $urgencyFilter, $verifiedOnly, $radiusKm, $originLat, $originLng): ?float {
            $itemAge = strtolower((string) ($item['ageBand'] ?? $item['age_band'] ?? 'all_ages'));
            if ($ageFilter !== '' && $itemAge !== $ageFilter && $itemAge !== 'all_ages') return null;
            $itemUrgency = strtolower((string) ($item['urgency'] ?? $item['urgency_level'] ?? 'moderate'));
            if ($urgencyFilter !== '' && $itemUrgency !== $urgencyFilter) return null;
            if ($verifiedOnly && empty($item['verified'])) return null;
            $lat = $item['lat'] ?? $item['latitude'] ?? null;
            $lng = $item['lng'] ?? $item['longitude'] ?? null;
            if ($radiusKm > 0 && $originLat !== null && $originLng !== null) {
                if (!is_numeric($lat) || !is_numeric($lng)) return -1.0;
                $dLat = deg2rad((float) $lat - $originLat);
                $dLng = deg2rad((float) $lng - $originLng);
                $a = sin($dLat / 2) ** 2 + cos(deg2rad($originLat)) * cos(deg2rad((float) $lat)) * sin($dLng / 2) ** 2;
                $distance = 6371.0 * 2 * atan2(sqrt($a), sqrt(max(0.0, 1.0 - $a)));
                if ($distance > $radiusKm) return null;
                return round($distance, 1);
            }
            return null;
        };

        $matches = [];
        foreach (($db['campaigns'] ?? []) as $c) {
            if (!in_array(strtolower((string) ($c['status'] ?? 'active')), ['active', 'funded'], true)) {
                continue;
            }
            $distance = $withinFilters($c);
            if ($distance !== null && $distance < 0) continue;
            if ($verifiedOnly && empty($c['verified'])) continue;
            if ($ageFilter !== '' && strtolower((string) ($c['ageBand'] ?? 'all_ages')) !== $ageFilter && strtolower((string) ($c['ageBand'] ?? 'all_ages')) !== 'all_ages') continue;
            if ($urgencyFilter !== '' && strtolower((string) ($c['urgency'] ?? 'moderate')) !== $urgencyFilter) continue;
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
            if ($parsed['raw'] !== '' && $scored['score'] <= (!empty($c['verified']) ? 15 : 10)) continue;
            $matches[] = array_merge($c, [
                'matchType' => 'campaign',
                'matchScore' => $scored['score'],
                'matchReasons' => $scored['reasons'],
                'distanceKm' => $distance,
            ]);
        }

        foreach (($db['requests'] ?? []) as $r) {
            if (in_array((string) ($r['status'] ?? ''), ['REJECTED', 'WITHDRAWN', 'CLOSED'], true)) {
                continue;
            }
            $distance = $withinFilters($r);
            if ($distance !== null && $distance < 0) continue;
            if ($verifiedOnly && empty($r['verified'])) continue;
            if ($ageFilter !== '' && strtolower((string) ($r['ageBand'] ?? 'all_ages')) !== $ageFilter && strtolower((string) ($r['ageBand'] ?? 'all_ages')) !== 'all_ages') continue;
            if ($urgencyFilter !== '' && strtolower((string) ($r['urgency'] ?? 'moderate')) !== $urgencyFilter) continue;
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
            if ($parsed['raw'] !== '' && $scored['score'] <= (!empty($r['verified']) ? 15 : 10)) continue;
            $matches[] = array_merge($r, [
                'matchType' => 'request',
                'matchScore' => $scored['score'],
                'matchReasons' => $scored['reasons'],
                'distanceKm' => $distance,
            ]);
        }

        usort($matches, static fn (array $a, array $b): int => ($b['matchScore'] <=> $a['matchScore']));
        return [
            'parsed' => $parsed,
            'total' => count($matches),
            'results' => array_slice($matches, 0, 30),
        ];
    }

    /**
     * Gather available resources and open needs, then propose allocations.
     *
     * Resources = admin-verified donations that still have stock.
     * Needs     = admin-approved, verified requests that still have an unpledged quantity.
     * Only like-for-like categories are matched (food only to food, water only to water ...).
     * Needs are served in priority order (urgency, then community urgency score, then oldest first)
     * and each need is filled from the best-fitting stock (same ward, then same province, then largest stock).
     * Nothing is written: this is a proposal that an administrator approves or rejects.
     *
     * @return array{resources:array,needs:array,matches:array,gaps:array,surplus:array,by_category:array,totals:array}
     */
    public static function buildAllocationPlan(array $db): array
    {
        $label = static fn (string $slug): string => function_exists('sisonke_category_label')
            ? sisonke_category_label($slug)
            : ucwords(str_replace('_', ' ', $slug));
        $urgencyWeight = ['critical' => 4, 'high' => 3, 'moderate' => 2, 'medium' => 2, 'low' => 1];
        $openStatuses = ['APPROVED_OPEN_FOR_SUPPORT', 'APPROVED', 'PARTIALLY_PLEDGED'];
        $deadStockStatuses = ['rejected', 'registered', 'plan_changed', 'delivered', 'impact_recorded'];

        $communities = [];
        foreach (($db['communities'] ?? []) as $c) {
            $communities[(int) ($c['id'] ?? 0)] = $c;
        }

        // ---- 1. Gather resources ----
        $stock = [];
        $pendingDonations = 0;
        foreach (($db['donations'] ?? []) as $d) {
            $status = strtolower((string) ($d['status'] ?? ''));
            if ($status === 'registered') {
                $pendingDonations++;
            }
            $avail = (int) ($d['quantityAvailable'] ?? 0);
            if ($avail <= 0 || in_array($status, $deadStockStatuses, true) || empty($d['verified'])) {
                continue;
            }
            $cid = (int) ($d['communityId'] ?? 0);
            $stock[(int) $d['id']] = [
                'id' => (int) $d['id'],
                'reference' => (string) ($d['reference'] ?? ('DON-' . $d['id'])),
                'category' => (string) ($d['category'] ?? 'food'),
                'item_name' => (string) ($d['itemName'] ?? ''),
                'unit' => (string) ($d['unit'] ?? 'units'),
                'community_id' => $cid,
                'province' => (string) ($communities[$cid]['province'] ?? ''),
                'donor_name' => (string) ($d['donorName'] ?? ''),
                'available' => $avail,
                'left' => $avail,
            ];
        }

        // ---- 2. Gather needs ----
        $needs = [];
        $pendingRequests = 0;
        foreach (($db['requests'] ?? []) as $r) {
            $status = strtoupper((string) ($r['status'] ?? ''));
            if ($status === 'PENDING_ADMIN_REVIEW') {
                $pendingRequests++;
            }
            if (!in_array($status, $openStatuses, true) || empty($r['verified'])) {
                continue;
            }
            $remaining = max(0, (int) ($r['targetQuantity'] ?? 0) - (int) ($r['pledgedQuantity'] ?? 0));
            if ($remaining <= 0) {
                continue;
            }
            $cid = (int) ($r['communityId'] ?? 0);
            $urgency = strtolower((string) ($r['urgency'] ?? 'medium'));
            $needs[] = [
                'id' => (int) $r['id'],
                'reference' => (string) ($r['reference'] ?? ('REQ-' . $r['id'])),
                'category' => (string) ($r['category'] ?? 'food'),
                'community_id' => $cid,
                'community_name' => (string) ($r['communityName'] ?? ($communities[$cid]['name'] ?? 'Community')),
                'province' => (string) ($r['province'] ?? ($communities[$cid]['province'] ?? '')),
                'country' => (string) ($r['country'] ?? 'South Africa'),
                'urgency' => $urgency,
                'urgency_weight' => $urgencyWeight[$urgency] ?? 2,
                'community_urgency' => (int) ($communities[$cid]['urgencyScore'] ?? 0),
                'created_at' => (string) ($r['createdAt'] ?? ''),
                'target' => (int) ($r['targetQuantity'] ?? 0),
                'remaining' => $remaining,
                'left' => $remaining,
            ];
        }
        usort($needs, static function (array $a, array $b): int {
            return [$b['urgency_weight'], $b['community_urgency'], $a['created_at']]
                <=> [$a['urgency_weight'], $a['community_urgency'], $b['created_at']];
        });

        // ---- 3. Match ----
        $matches = [];
        foreach ($needs as &$need) {
            $candidates = array_filter($stock, static fn (array $s): bool => $s['left'] > 0 && $s['category'] === $need['category']);
            usort($candidates, static function (array $a, array $b) use ($need): int {
                $rank = static fn (array $s): int => ($s['community_id'] === $need['community_id'] ? 2 : 0) + ($s['province'] !== '' && $s['province'] === $need['province'] ? 1 : 0);
                return [$rank($b), $b['left']] <=> [$rank($a), $a['left']];
            });
            foreach ($candidates as $cand) {
                if ($need['left'] <= 0) {
                    break;
                }
                $qty = min($need['left'], $stock[$cand['id']]['left']);
                $sameWard = $cand['community_id'] === $need['community_id'];
                $sameProvince = $cand['province'] !== '' && $cand['province'] === $need['province'];
                $coverage = (int) round($qty / max(1, $need['remaining']) * 10);
                $score = min(100, 60 + ($sameWard ? 20 : ($sameProvince ? 10 : 0)) + $need['urgency_weight'] * 2 + $coverage);
                $stockBefore = $stock[$cand['id']]['available'];
                $stock[$cand['id']]['left'] -= $qty;
                $need['left'] -= $qty;
                $where = $sameWard ? 'same ward' : ($sameProvince ? 'same province (' . $need['province'] . ')' : 'different province, transport needed');
                $matches[] = [
                    'donation_id' => $cand['id'],
                    'donation_reference' => $cand['reference'],
                    'item_name' => $cand['item_name'],
                    'unit' => $cand['unit'],
                    'assistance_request_id' => $need['id'],
                    'request_reference' => $need['reference'],
                    'community_id' => $need['community_id'],
                    'community_name' => $need['community_name'],
                    'category' => $need['category'],
                    'province' => $need['province'],
                    'country' => $need['country'],
                    'urgency' => $need['urgency'],
                    'households_needing' => $need['remaining'],
                    'available_qty' => $stockBefore,
                    'recommended_qty' => $qty,
                    'match_score' => $score,
                    'rationale' => sprintf(
                        '%s stock %s covers %d of the %d units still needed in %s (%s urgency, %s).',
                        $label($need['category']), $cand['reference'], $qty, $need['remaining'], $need['community_name'], $need['urgency'], $where
                    ),
                    '_need_idx_ref' => $need['id'],
                ];
            }
        }
        unset($need);

        // unmet per request, then back-fill projected_shortage on every match
        $unmetByReq = [];
        $gaps = [];
        foreach ($needs as $need) {
            $unmetByReq[$need['id']] = $need['left'];
            if ($need['left'] > 0) {
                $gaps[] = [
                    'assistance_request_id' => $need['id'],
                    'request_reference' => $need['reference'],
                    'community_name' => $need['community_name'],
                    'province' => $need['province'],
                    'category' => $need['category'],
                    'category_label' => $label($need['category']),
                    'urgency' => $need['urgency'],
                    'needed' => $need['remaining'],
                    'unmet' => $need['left'],
                ];
            }
        }
        foreach ($matches as &$m) {
            $m['projected_shortage'] = (int) ($unmetByReq[$m['_need_idx_ref']] ?? 0);
            unset($m['_need_idx_ref']);
        }
        unset($m);
        usort($matches, static fn (array $a, array $b): int => $b['match_score'] <=> $a['match_score']);

        // ---- 4. Summaries ----
        $byCat = [];
        $touch = static function (array &$byCat, string $cat) use ($label): void {
            $byCat[$cat] ??= ['category' => $cat, 'label' => $label($cat), 'available' => 0, 'needed' => 0, 'matched' => 0, 'unmet' => 0, 'surplus' => 0];
        };
        $surplus = [];
        $totalAvail = 0;
        foreach ($stock as $s) {
            $touch($byCat, $s['category']);
            $byCat[$s['category']]['available'] += $s['available'];
            $byCat[$s['category']]['surplus'] += $s['left'];
            $totalAvail += $s['available'];
            if ($s['left'] > 0) {
                $surplus[] = ['donation_reference' => $s['reference'], 'item_name' => $s['item_name'], 'category' => $s['category'], 'category_label' => $label($s['category']), 'left' => $s['left'], 'unit' => $s['unit']];
            }
        }
        $totalNeeded = 0;
        foreach ($needs as $n) {
            $touch($byCat, $n['category']);
            $byCat[$n['category']]['needed'] += $n['remaining'];
            $byCat[$n['category']]['unmet'] += $n['left'];
            $totalNeeded += $n['remaining'];
        }
        $matchedUnits = 0;
        foreach ($matches as $m) {
            $byCat[$m['category']]['matched'] += $m['recommended_qty'];
            $matchedUnits += $m['recommended_qty'];
        }
        ksort($byCat);

        return [
            'resources' => ['donation_lines' => count($stock), 'units_available' => $totalAvail, 'awaiting_acceptance' => $pendingDonations],
            'needs' => ['open_requests' => count($needs), 'units_needed' => $totalNeeded, 'awaiting_review' => $pendingRequests],
            'matches' => $matches,
            'gaps' => $gaps,
            'surplus' => $surplus,
            'by_category' => array_values($byCat),
            'totals' => [
                'matched_units' => $matchedUnits,
                'unmet_units' => max(0, $totalNeeded - $matchedUnits),
                'coverage_pct' => $totalNeeded > 0 ? (int) round($matchedUnits / $totalNeeded * 100) : 0,
            ],
        ];
    }
}
