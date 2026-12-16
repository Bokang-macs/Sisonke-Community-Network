<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Geolocation, Maps, Institutions & Locations API
 */

function api_handle_geo(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/maps/config') {
        json_response(array_merge(['ok' => true], GeolocationService::mapsConfig()));
    }

    if ($method === 'GET' && $path === '/geo/country-schema') {
        json_response([
            'ok' => true,
            'countries' => SISONKE_AFRICAN_COUNTRIES,
            'regionalOffices' => SISONKE_REGIONAL_OFFICES,
        ]);
    }

    if ($method === 'GET' && $path === '/geo/settlements') {
        json_response([
            'ok' => true,
            'settlements' => array_map('api_format_community', SisonkeStore::read()['communities'] ?? []),
        ]);
    }

    if ($method === 'GET' && $path === '/geo/search') {
        $q = (string) ($_GET['q'] ?? '');
        $results = GeolocationService::search($q);
        $places = array_map(static fn (array $p): array => [
            'display_name' => $p['label'] ?? 'Location',
            'name' => $p['label'] ?? '',
            'country' => $p['country'] ?? 'South Africa',
            'province' => $p['province'] ?? '',
            'lat' => (float) ($p['lat'] ?? -26.2041),
            'lng' => (float) ($p['lng'] ?? 28.0473),
            'place_id' => $p['place_id'] ?? '',
            'types' => $p['types'] ?? [],
            'source' => $p['source'] ?? 'local_directory',
        ], $results);
        json_response(['ok' => true, 'provider' => env_val('GOOGLE_MAPS_API_KEY') !== '' ? 'Google Geocoding + Sisonke directory' : 'Sisonke directory', 'places' => $places, 'results' => $results]);
    }

    if ($method === 'GET' && $path === '/geo/reverse') {
        $lat = (float) ($_GET['lat'] ?? -26.2041);
        $lng = (float) ($_GET['lng'] ?? 28.0473);
        $rev = GeolocationService::reverse($lat, $lng);
        json_response(array_merge([
            'ok' => true,
            'place_name' => $rev['label'],
            'formattedAddress' => $rev['label'],
            'provider' => env_val('GOOGLE_MAPS_API_KEY') !== '' ? 'google_maps' : 'leaflet_osm',
        ], $rev));
    }

    if ($method === 'POST' && in_array($path, ['/geo/confirm-location', '/geo/gemini-confirm'], true)) {
        $user = sisonke_require_api_user();
        $lat = (float) ($body['lat'] ?? -26.2041);
        $lng = (float) ($body['lng'] ?? 28.0473);
        $rev = GeolocationService::reverse($lat, $lng);
        SisonkeStore::update(static function (array &$db) use ($user, $lat, $lng, $rev): void {
            foreach ($db['users'] as &$u) {
                if ((int) ($u['id'] ?? 0) === (int) $user['id']) {
                    $u['lat'] = $lat;
                    $u['lng'] = $lng;
                    $u['locationConfirmed'] = true;
                    $u['formattedAddress'] = $rev['label'];
                    break;
                }
            }
        });
        json_response([
            'ok' => true,
            'confirmed' => true,
            'lat' => $lat,
            'lng' => $lng,
            'formattedAddress' => $rev['label'],
            'place_name' => $rev['label'],
            'country' => $rev['country'],
            'province' => $rev['province'],
        ]);
    }

    if ($method === 'GET' && $path === '/admin/geo/regions') {
        sisonke_require_admin();
        $db = SisonkeStore::read();
        $regions = array_values(array_unique(array_map(static fn (array $c): string => (string) ($c['province'] ?? ''), $db['communities'] ?? [])));
        json_response([
            'ok' => true,
            'regions' => $regions,
            'custom_regions' => $db['customRegions'] ?? [],
            'countriesCount' => count(SISONKE_AFRICAN_COUNTRIES),
        ]);
    }

    if ($method === 'POST' && $path === '/admin/geo/regions') {
        $user = sisonke_require_admin();
        $regionName = sisonke_clean_text($body['region_name'] ?? '', 100);
        if ($regionName === '') {
            json_response(['ok' => false, 'error' => 'Province / Region name is required.'], 400);
        }
        $row = SisonkeStore::update(static function (array &$db) use ($user, $body, $regionName): array {
            if (!isset($db['customRegions']) || !is_array($db['customRegions'])) {
                $db['customRegions'] = [];
            }
            $item = [
                'id' => SisonkeStore::nextId($db['customRegions']),
                'country_name' => sisonke_clean_text($body['country_name'] ?? 'South Africa', 80),
                'region_name' => $regionName,
                'district_name' => sisonke_clean_text($body['district_name'] ?? '', 80),
                'added_by' => (string) $user['fullName'],
                'created_at' => now_iso(),
            ];
            $db['customRegions'][] = $item;
            return $item;
        });
        json_response(['ok' => true, 'region' => $row], 201);
    }

    if ($method === 'GET' && $path === '/institutions') {
        $list = array_map(static fn (array $i): array => [
            'id' => (int) ($i['id'] ?? 0),
            'institution_name' => (string) ($i['name'] ?? ''),
            'name' => (string) ($i['name'] ?? ''),
            'institution_type' => (string) ($i['type'] ?? 'secondary'),
            'subtype' => (string) ($i['subtype'] ?? 'Public'),
            'district_or_city' => (string) ($i['city'] ?? ''),
            'province_or_region' => (string) ($i['province'] ?? 'Gauteng'),
            'country_name' => (string) ($i['country'] ?? 'South Africa'),
            'verification_status' => !empty($i['verified']) ? 'verified' : 'pending_review',
        ], SisonkeStore::read()['institutions'] ?? []);
        json_response(['ok' => true, 'types' => SISONKE_INSTITUTION_TYPES, 'institutions' => $list]);
    }

    if ($method === 'POST' && $path === '/institutions/request') {
        sisonke_require_api_user();
        $name = sisonke_clean_text($body['name'] ?? ($body['institution_name'] ?? ''), 160);
        if ($name === '') {
            json_response(['ok' => false, 'error' => 'Institution name required.'], 400);
        }
        $item = SisonkeStore::update(static function (array &$db) use ($body, $name): array {
            if (!isset($db['institutions']) || !is_array($db['institutions'])) {
                $db['institutions'] = [];
            }
            $row = [
                'id' => SisonkeStore::nextId($db['institutions']),
                'name' => $name,
                'type' => sisonke_clean_text($body['type'] ?? 'other_secondary', 60),
                'province' => sisonke_clean_text($body['province'] ?? 'Gauteng', 80),
                'country' => sisonke_clean_text($body['country'] ?? 'South Africa', 80),
                'verified' => false,
            ];
            $db['institutions'][] = $row;
            return $row;
        });
        json_response(['ok' => true, 'institution' => $item], 201);
    }

    if ($method === 'GET' && $path === '/locations') {
        $refLat = isset($_GET['lat']) && is_numeric($_GET['lat']) ? (float) $_GET['lat'] : null;
        $refLng = isset($_GET['lng']) && is_numeric($_GET['lng']) ? (float) $_GET['lng'] : null;
        $locs = array_map(
            static fn (array $l): array => api_format_location($l, $refLat, $refLng),
            SisonkeStore::read()['locations'] ?? []
        );
        json_response(['ok' => true, 'locations' => $locs]);
    }

    if ($method === 'POST' && $path === '/locations') {
        $user = sisonke_require_api_user();
        $name = sisonke_clean_text($body['name'] ?? '', 160);
        if ($name === '') {
            json_response(['ok' => false, 'error' => 'Location name required.'], 400);
        }
        $row = SisonkeStore::update(static function (array &$db) use ($user, $body, $name): array {
            $item = [
                'id' => SisonkeStore::nextId($db['locations']),
                'name' => $name,
                'type' => sisonke_clean_text($body['location_type'] ?? ($body['type'] ?? 'collection_point'), 60),
                'country' => sisonke_clean_text($body['country'] ?? 'South Africa', 80),
                'province' => sisonke_clean_text($body['province'] ?? 'Gauteng', 80),
                'municipality' => sisonke_clean_text($body['municipality'] ?? '', 80),
                'lat' => (float) ($body['lat'] ?? -26.2041),
                'lng' => (float) ($body['lng'] ?? 28.0473),
                'contact' => sisonke_clean_text($body['contact_summary'] ?? ($user['email'] ?? ''), 120),
                'hours' => sisonke_clean_text($body['operating_hours'] ?? 'Mon–Fri 08:00–16:00', 120),
                'verified' => sisonke_is_admin($user),
            ];
            $db['locations'][] = $item;
            return $item;
        });
        json_response(['ok' => true, 'location' => api_format_location($row)], 201);
    }

    return false;
}
