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
        $rawQuery = trim($query);
        $q = strtolower($rawQuery);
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

        // Use the configured Google Geocoding key server-side for global place results.
        // The key is never included in the response or browser URL.
        $googleKey = env_val('GOOGLE_MAPS_API_KEY');
        if ($rawQuery !== '' && $googleKey !== '' && function_exists('curl_init') && strlen($rawQuery) >= 3) {
            $url = 'https://maps.googleapis.com/maps/api/geocode/json?address=' . rawurlencode($rawQuery) . '&key=' . rawurlencode($googleKey);
            if (sisonke_validate_outbound_url($url)) {
                $ch = curl_init($url);
                curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 7, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_HTTPHEADER => ['Accept: application/json']]);
                $body = curl_exec($ch);
                $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                $decoded = is_string($body) ? json_decode($body, true) : null;
                if ($code === 200 && is_array($decoded) && ($decoded['status'] ?? '') === 'OK') {
                    foreach (array_slice($decoded['results'] ?? [], 0, 8) as $place) {
                        $loc = $place['geometry']['location'] ?? [];
                        if (!is_numeric($loc['lat'] ?? null) || !is_numeric($loc['lng'] ?? null)) continue;
                        $components = [];
                        foreach (($place['address_components'] ?? []) as $component) {
                            foreach (($component['types'] ?? []) as $componentType) $components[$componentType] = $component['long_name'] ?? '';
                        }
                        $results[] = [
                            'label' => (string) ($place['formatted_address'] ?? $rawQuery),
                            'lat' => (float) $loc['lat'], 'lng' => (float) $loc['lng'],
                            'province' => (string) ($components['administrative_area_level_1'] ?? ''),
                            'country' => (string) ($components['country'] ?? ''),
                            'place_id' => (string) ($place['place_id'] ?? ''),
                            'types' => array_values(array_slice($place['types'] ?? [], 0, 8)),
                            'source' => 'google_geocoding',
                        ];
                    }
                }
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
