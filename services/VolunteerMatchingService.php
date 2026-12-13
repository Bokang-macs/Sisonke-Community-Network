<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Volunteer Skill & Proximity Ranking Service
 */

require_once dirname(__DIR__) . '/includes/helpers.php';

final class VolunteerMatchingService
{
    public static function rankAssignmentsForUser(array $db, array $user): array
    {
        $uLat = (float) ($user['lat'] ?? -26.2041);
        $uLng = (float) ($user['lng'] ?? 28.0473);
        $uSkills = array_map('strtolower', is_array($user['skills'] ?? null) ? $user['skills'] : []);
        $uInterests = array_map('strtolower', is_array($user['interests'] ?? null) ? $user['interests'] : []);
        $radius = (float) ($user['radiusKm'] ?? 40);

        $results = [];
        foreach (($db['volunteerAssignments'] ?? []) as $task) {
            $tLat = (float) ($task['lat'] ?? $uLat);
            $tLng = (float) ($task['lng'] ?? $uLng);
            $distanceKm = sisonke_haversine_km($uLat, $uLng, $tLat, $tLng);

            $score = 40;
            $reasons = [];

            if ($distanceKm <= $radius) {
                $score += 25;
                $reasons[] = "Within {$distanceKm} km radius";
            } elseif ($distanceKm <= ($radius * 2)) {
                $score += 10;
            }

            $reqSkills = array_map('strtolower', is_array($task['requiredSkills'] ?? null) ? $task['requiredSkills'] : []);
            $matchedSkills = [];
            foreach ($reqSkills as $rs) {
                foreach ($uSkills as $us) {
                    if (str_contains($us, $rs) || str_contains($rs, $us)) {
                        $matchedSkills[] = $rs;
                    }
                }
            }
            if ($matchedSkills !== []) {
                $score += min(25, count($matchedSkills) * 12);
                $reasons[] = 'Skill match: ' . implode(', ', array_unique($matchedSkills));
            }

            $cat = strtolower((string) ($task['category'] ?? ''));
            if ($cat !== '' && in_array($cat, $uInterests, true)) {
                $score += 10;
                $reasons[] = 'Matches interest';
            }

            if (strtolower((string) ($task['urgency'] ?? '')) === 'critical') {
                $score += 8;
                $reasons[] = 'Urgent dispatch';
            }

            $results[] = array_merge($task, [
                'distanceKm' => $distanceKm,
                'matchScore' => min(100, $score),
                'matchReasons' => $reasons,
            ]);
        }

        usort($results, static fn (array $a, array $b): int => ($b['matchScore'] <=> $a['matchScore']));
        return $results;
    }
}
