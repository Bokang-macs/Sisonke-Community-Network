<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Needs Search, Need Cards, Wishlists & Direct Connections API
 */

function api_handle_needs_connections(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/needs/search') {
        sisonke_require_api_user();
        $out = MatchingService::search(SisonkeStore::read(), (string) ($_GET['q'] ?? ''), [
            'category' => (string) ($_GET['category'] ?? ''),
            'province' => (string) ($_GET['province'] ?? ''),
            'beneficiaryGroup' => (string) ($_GET['group'] ?? ''),
        ]);
        json_response(array_merge(['ok' => true], $out));
    }

    if ($method === 'GET' && $path === '/needs/cards') {
        sisonke_require_api_user();
        $cards = SisonkeStore::read()['needCards'] ?? [];
        json_response(['ok' => true, 'cards' => $cards, 'needCards' => $cards]);
    }

    if ($method === 'POST' && $path === '/needs/cards') {
        $user = sisonke_require_api_user();
        $card = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            if (!isset($db['needCards']) || !is_array($db['needCards'])) {
                $db['needCards'] = [];
            }
            $item = [
                'id' => SisonkeStore::nextId($db['needCards']),
                'userId' => (int) $user['id'],
                'memberName' => (string) $user['fullName'],
                'title' => sisonke_clean_text($body['title'] ?? 'Community Need Card', 180),
                'category' => normalize_category_slug((string) ($body['category'] ?? 'food')),
                'beneficiaryGroup' => sisonke_clean_text($body['beneficiaryGroup'] ?? ($body['beneficiary_group'] ?? 'families'), 40),
                'ageBand' => sisonke_clean_text($body['ageBand'] ?? ($body['age_band'] ?? 'all_ages'), 20),
                'ward' => sisonke_clean_text($body['ward'] ?? ($user['ward'] ?? 'Ward 1'), 80),
                'province' => sisonke_clean_text($body['province'] ?? ($user['province'] ?? 'Gauteng'), 80),
                'quantity' => max(1, (int) ($body['quantity'] ?? 10)),
                'urgency' => sisonke_clean_text($body['urgency'] ?? 'high', 20),
                'status' => 'pending_admin',
                'admin_status' => 'pending_admin',
                'thanksCount' => 0,
                'createdAt' => now_iso(),
            ];
            array_unshift($db['needCards'], $item);
            return $item;
        });
        json_response(['ok' => true, 'card' => $card], 201);
    }

    if ($method === 'POST' && preg_match('#^/needs/cards/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $cardId = (int) $m[1];
        $action = $m[2];
        $card = SisonkeStore::update(static function (array &$db) use ($user, $cardId, $action, $body): ?array {
            foreach ($db['needCards'] as &$c) {
                if ((int) ($c['id'] ?? 0) !== $cardId) {
                    continue;
                }
                if ($action === 'decide' && sisonke_is_admin($user)) {
                    $c['status'] = strtolower((string) ($body['decision'] ?? 'approve')) === 'reject' ? 'rejected' : 'approved';
                    $c['admin_status'] = $c['status'];
                } elseif ($action === 'thank-you') {
                    $c['thanksCount'] = (int) ($c['thanksCount'] ?? 0) + 1;
                }
                return $c;
            }
            return null;
        });
        json_response(['ok' => true, 'card' => $card]);
    }

    if ($method === 'GET' && $path === '/needs/wishlist') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $items = array_values(array_filter(SisonkeStore::read()['wishlists'] ?? [], static fn (array $w): bool => (int) ($w['userId'] ?? 0) === $uid));
        json_response(['ok' => true, 'items' => $items]);
    }

    if ($method === 'POST' && $path === '/needs/wishlist') {
        $user = sisonke_require_api_user();
        $item = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            if (!isset($db['wishlists']) || !is_array($db['wishlists'])) {
                $db['wishlists'] = [];
            }
            $w = [
                'id' => SisonkeStore::nextId($db['wishlists']),
                'userId' => (int) $user['id'],
                'cardId' => $body['cardId'] ?? null,
                'title' => sisonke_clean_text($body['title'] ?? 'Saved Community Need', 160),
                'createdAt' => now_iso(),
            ];
            $db['wishlists'][] = $w;
            return $w;
        });
        json_response(['ok' => true, 'item' => $item], 201);
    }

    if ($method === 'DELETE' && preg_match('#^/needs/wishlist/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $wId = (int) $m[1];
        SisonkeStore::update(static function (array &$db) use ($user, $wId): void {
            $db['wishlists'] = array_values(array_filter(
                $db['wishlists'] ?? [],
                static fn (array $w): bool => !((int) ($w['id'] ?? 0) === $wId && (int) ($w['userId'] ?? 0) === (int) $user['id'])
            ));
        });
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/connections') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $list = sisonke_is_admin($user)
            ? ($db['connections'] ?? [])
            : array_values(array_filter(
                $db['connections'] ?? [],
                static fn (array $c): bool => (int) ($c['donorUserId'] ?? 0) === (int) $user['id'] || (int) ($c['memberUserId'] ?? 0) === (int) $user['id']
            ));
        json_response(['ok' => true, 'connections' => $list]);
    }

    if ($method === 'POST' && in_array($path, ['/connections', '/connections/offer'], true)) {
        $user = sisonke_require_api_user();
        $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
        $conn = SisonkeStore::update(static function (array &$db) use ($user, $role, $body): array {
            if (!isset($db['connections']) || !is_array($db['connections'])) {
                $db['connections'] = [];
            }
            $row = [
                'id' => SisonkeStore::nextId($db['connections']),
                'donorUserId' => $role === 'donor' ? (int) $user['id'] : (int) ($body['donorUserId'] ?? 5),
                'donorName' => $role === 'donor' ? (string) $user['fullName'] : 'Ubuntu Care Foundation',
                'memberUserId' => $role === 'community_member' ? (int) $user['id'] : (int) ($body['memberUserId'] ?? 2),
                'memberName' => sisonke_clean_text($body['memberName'] ?? 'Community Member', 120),
                'needCardId' => $body['needCardId'] ?? null,
                'requestId' => $body['requestId'] ?? null,
                'title' => sisonke_clean_text($body['title'] ?? 'Direct Support Connection', 180),
                'category' => normalize_category_slug((string) ($body['category'] ?? 'food')),
                'quantity' => max(1, (int) ($body['quantity'] ?? 10)),
                'status' => 'pending_admin',
                'messages' => [],
                'createdAt' => now_iso(),
            ];
            array_unshift($db['connections'], $row);
            NotificationService::notifyAdmins($db, 'New Connection Request', $user['fullName'] . ' proposed a direct support connection.', 'info');
            return $row;
        });
        json_response(['ok' => true, 'connection' => $conn], 201);
    }

    if ($method === 'GET' && preg_match('#^/connections/(\d+)/messages$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $cId = (int) $m[1];
        foreach ((SisonkeStore::read()['connections'] ?? []) as $c) {
            if ((int) ($c['id'] ?? 0) === $cId) {
                $isParty = $isAdmin || (int) ($c['donorUserId'] ?? 0) === $uid || (int) ($c['memberUserId'] ?? 0) === $uid;
                if (!$isParty) {
                    json_response(['ok' => false, 'error' => 'Not found.'], 404);
                }
                json_response(['ok' => true, 'messages' => $c['messages'] ?? []]);
            }
        }
        json_response(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method === 'POST' && preg_match('#^/connections/(\d+)/messages$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $cId = (int) $m[1];
        $text = sisonke_clean_text($body['message'] ?? ($body['text'] ?? ''), 1000);
        if ($text === '') {
            json_response(['ok' => false, 'error' => 'Message required.'], 400);
        }
        $msg = SisonkeStore::update(static function (array &$db) use ($user, $uid, $isAdmin, $cId, $text): ?array {
            foreach ($db['connections'] as &$c) {
                if ((int) ($c['id'] ?? 0) === $cId) {
                    $isParty = $isAdmin || (int) ($c['donorUserId'] ?? 0) === $uid || (int) ($c['memberUserId'] ?? 0) === $uid;
                    if (!$isParty) {
                        return null;
                    }
                    if (!isset($c['messages']) || !is_array($c['messages'])) {
                        $c['messages'] = [];
                    }
                    $entry = [
                        'id' => count($c['messages']) + 1,
                        'senderId' => $uid,
                        'senderName' => (string) $user['fullName'],
                        'text' => $text,
                        'createdAt' => now_iso(),
                    ];
                    $c['messages'][] = $entry;
                    return $entry;
                }
            }
            return null;
        });
        if ($msg === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'message' => $msg]);
    }

    if ($method === 'POST' && preg_match('#^/connections/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $cId = (int) $m[1];
        $act = $m[2];
        $conn = SisonkeStore::update(static function (array &$db) use ($uid, $isAdmin, $cId, $act, $body): ?array {
            foreach ($db['connections'] as &$c) {
                if ((int) ($c['id'] ?? 0) !== $cId) {
                    continue;
                }
                $isParty = $isAdmin || (int) ($c['donorUserId'] ?? 0) === $uid || (int) ($c['memberUserId'] ?? 0) === $uid;
                if (!$isParty) {
                    return null;
                }
                if (in_array($act, ['admin-decide', 'admin-resolve-receipt'], true)) {
                    if (!$isAdmin) {
                        return null;
                    }
                    $c['status'] = ($body['decision'] ?? '') === 'reject' ? 'rejected' : 'admin_approved';
                } elseif ($act === 'member-decide' && ($isAdmin || (int) ($c['memberUserId'] ?? 0) === $uid)) {
                    $c['status'] = ($body['decision'] ?? '') === 'reject' ? 'declined' : 'accepted';
                } elseif ($act === 'deliver' && ($isAdmin || (int) ($c['donorUserId'] ?? 0) === $uid)) {
                    $c['status'] = 'delivered';
                } elseif ($act === 'confirm-receipt' && ($isAdmin || (int) ($c['memberUserId'] ?? 0) === $uid)) {
                    $c['status'] = 'completed';
                } elseif ($act === 'block') {
                    $c['status'] = 'blocked';
                } elseif ($act === 'close') {
                    $c['status'] = 'closed';
                }
                return $c;
            }
            return null;
        });
        if ($conn === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'connection' => $conn]);
    }

    return false;
}
