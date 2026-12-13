<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Geolocation & Maps Configuration Service
 */

require_once dirname(__DIR__) . '/config/environment.php';
require_once dirname(__DIR__) . '/config/constants.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/includes/helpers.php';

final class GeolocationService
{
    public static function mapsConfig(): array
    {
        $gKey = env_val('GOOGLE_MAPS_API_KEY');
        return [
            'provider' => $gKey !== '' ? 'google_maps' : 'leaflet_osm',
            'googleMapsAvailable' => $gKey !== '',
            'googleMapsApiKey' => $gKey !== '' ? $gKey : null,
            'defaultCenter' => ['lat' => -26.2041, 'lng' => 28.0473, 'zoom' => 6],
            'regionalOffices' => SISONKE_REGIONAL_OFFICES,
            'africanCountries' => SISONKE_AFRICAN_COUNTRIES,
        ];
    }

    public static function search(string $query): array
    {
        $q = strtolower(trim($query));
        $db = SisonkeStore::read();
        $results = [];

        foreach (($db['communities'] ?? []) as $c) {
            $blob = strtolower(($c['name'] ?? '') . ' ' . ($c['province'] ?? '') . ' ' . ($c['township'] ?? '') . ' ' . ($c['country'] ?? ''));
            if ($q === '' || str_contains($blob, $q)) {
                $results[] = [
                    'label' => $c['name'] . ', ' . ($c['province'] ?? $c['country'] ?? ''),
                    'lat' => (float) ($c['lat'] ?? -26.2041),
                    'lng' => (float) ($c['lng'] ?? 28.0473),
                    'province' => $c['province'] ?? '',
                    'country' => $c['country'] ?? 'South Africa',
                    'source' => 'community',
                ];
            }
        }

        foreach (SISONKE_REGIONAL_OFFICES as $o) {
            $blob = strtolower($o['name'] . ' ' . $o['province'] . ' ' . $o['address']);
            if ($q !== '' && str_contains($blob, $q)) {
                $results[] = [
                    'label' => $o['name'] . ' (' . $o['province'] . ')',
                    'lat' => (float) $o['lat'],
                    'lng' => (float) $o['lng'],
                    'province' => $o['province'],
                    'country' => 'South Africa',
                    'source' => 'regional_office',
                ];
            }
        }

        foreach (SISONKE_AFRICAN_COUNTRIES as $ct) {
            if ($q !== '' && (str_contains(strtolower($ct['name']), $q) || strtolower($ct['iso']) === $q)) {
                $results[] = [
                    'label' => $ct['name'] . ' (' . $ct['region'] . ')',
                    'lat' => (float) $ct['lat'],
                    'lng' => (float) $ct['lng'],
                    'province' => $ct['division_label'],
                    'country' => $ct['name'],
                    'source' => 'country',
                ];
            }
        }

        return array_slice($results, 0, 20);
    }

    public static function reverse(float $lat, float $lng): array
    {
        $db = SisonkeStore::read();
        $nearest = null;
        $minDist = INF;

        foreach (($db['communities'] ?? []) as $c) {
            $d = sisonke_haversine_km($lat, $lng, (float) ($c['lat'] ?? 0), (float) ($c['lng'] ?? 0));
            if ($d < $minDist) {
                $minDist = $d;
                $nearest = $c;
            }
        }

        return [
            'lat' => $lat,
            'lng' => $lng,
            'distanceKm' => $nearest ? $minDist : null,
            'ward' => $nearest['ward'] ?? 'Unknown Ward',
            'township' => $nearest['township'] ?? ($nearest['district'] ?? ''),
            'province' => $nearest['province'] ?? 'Gauteng',
            'country' => $nearest['country'] ?? 'South Africa',
            'label' => $nearest ? ($nearest['name'] . ' (~' . $minDist . ' km)') : sprintf('%.4f, %.4f', $lat, $lng),
        ];
    }
}
