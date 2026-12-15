<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Request Comment Threads & Community Help Offers API
 *
 * 1. Comments: admins, donors, volunteers and the requester can talk under a request.
 *    Phone numbers, e-mail addresses and ID numbers are redacted (zero-PII rule).
 * 2. Help offers: a verified community member or volunteer can offer to help another
 *    person or organisation's request. Nothing goes live until an Admin approves it.
 */

/** Removes phone numbers, e-mail addresses and 13-digit ID numbers from free text. */
function sisonke_redact_pii(string $text): string
{
    $text = preg_replace('/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i', '[email hidden]', $text) ?? $text;
    $text = preg_replace('/\b\d{13}\b/', '[ID hidden]', $text) ?? $text;
    $text = preg_replace_callback(
        '/(?<![\w])\+?\d[\d\s\-()]{7,}\d(?![\w])/',
        static function (array $m): string {
            return strlen((string) preg_replace('/\D/', '', $m[0])) >= 9 ? '[phone hidden]' : $m[0];
        },
        $text
    ) ?? $text;
    return $text;
}

function sisonke_cs_find(array $rows, int $id): ?array
{
    foreach ($rows as $r) {
        if ((int) ($r['id'] ?? 0) === $id) {
            return $r;
        }
    }
    return null;
}

/** Who may read or write the thread under a request. */
function sisonke_cs_can_access_thread(array $user, array $req): bool
{
    $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    if ($role === 'platform_admin') {
        return true;
    }
    if ((int) ($req['userId'] ?? 0) === (int) ($user['id'] ?? -1)) {
        return true;
    }
    // Donors and volunteers only see threads of requests an Admin has approved.
    return in_array($role, ['donor', 'volunteer'], true) && sisonke_approval_state($req) === 'approved';
}

function sisonke_cs_author_label(array $c, int $viewerId, array $req): string
{
    $role = (string) ($c['authorRole'] ?? 'community_member');
    $uid = (int) ($c['userId'] ?? 0);
    if ($uid === $viewerId) {
        return 'You';
    }
    return match ($role) {
        'platform_admin' => 'Admin · ' . (string) ($c['authorName'] ?? 'Sisonke Desk'),
        'donor' => 'Donor · ' . (string) ($c['authorName'] ?? 'Verified Donor'),
        'volunteer' => 'Volunteer · ' . explode(' ', trim((string) ($c['authorName'] ?? 'Volunteer')))[0],
        'system' => 'Sisonke Admin Desk',
        default => (int) ($req['userId'] ?? 0) === $uid ? 'Requester' : 'Community Member',
    };
}

function sisonke_cs_format_comment(array $c, int $viewerId, array $req): array
{
    return [
        'id' => (int) ($c['id'] ?? 0),
        'target_type' => (string) ($c['targetType'] ?? 'request'),
        'target_id' => (int) ($c['targetId'] ?? 0),
        'author_role' => (string) ($c['authorRole'] ?? 'community_member'),
        'author_label' => sisonke_cs_author_label($c, $viewerId, $req),
        'body' => (string) ($c['body'] ?? ''),
        'is_mine' => (int) ($c['userId'] ?? 0) === $viewerId,
        'created_at' => (string) ($c['createdAt'] ?? now_iso()),
    ];
}

/** Comments the signed-in person may read, newest last. Used by the dashboard payload. */
function sisonke_cs_dashboard_comments(array $db, array $user): array
{
    $uid = (int) ($user['id'] ?? 0);
    $out = [];
    $reqs = [];
    foreach (($db['requests'] ?? []) as $r) {
        $reqs[(int) ($r['id'] ?? 0)] = $r;
    }
    foreach (($db['comments'] ?? []) as $c) {
        if (($c['targetType'] ?? 'request') !== 'request') {
            continue;
        }
        $req = $reqs[(int) ($c['targetId'] ?? 0)] ?? null;
        if ($req === null || !sisonke_cs_can_access_thread($user, $req)) {
            continue;
        }
        $out[] = sisonke_cs_format_comment($c, $uid, $req);
    }
    return $out;
}

function sisonke_cs_format_offer(array $o, int $viewerId, bool $isAdmin, array $req): array
{
    $isMine = (int) ($o['offererUserId'] ?? 0) === $viewerId;
    $showName = $isMine || $isAdmin;
    return [
        'id' => (int) ($o['id'] ?? 0),
        'reference' => (string) ($o['reference'] ?? ''),
        'request_id' => (int) ($o['requestId'] ?? 0),
        'request_reference' => (string) ($o['requestReference'] ?? ''),
        'community_name' => (string) ($o['communityName'] ?? ''),
        'offerer_name' => $showName ? (string) ($o['offererName'] ?? 'Community Member') : 'A community member',
        'offerer_role' => (string) ($o['offererRole'] ?? 'community_member'),
        'is_mine' => $isMine,
        'description' => (string) ($o['description'] ?? ''),
        'quantity' => (int) ($o['quantity'] ?? 1),
        'delivery_method' => (string) ($o['deliveryMethod'] ?? ''),
        'note' => (string) ($o['note'] ?? ''),
        'status' => (string) ($o['status'] ?? 'pending_admin'),
        'admin_reason' => ($isMine || $isAdmin) ? (string) ($o['adminReason'] ?? '') : '',
        'created_at' => (string) ($o['createdAt'] ?? now_iso()),
    ];
}

/** Offers the signed-in person may see: all (admin), own, or approved ones on their own requests. */
function sisonke_cs_dashboard_offers(array $db, array $user): array
{
    $uid = (int) ($user['id'] ?? 0);
    $isAdmin = sisonke_is_admin($user);
    $out = [];
    foreach (($db['helpOffers'] ?? []) as $o) {
        $req = sisonke_cs_find($db['requests'] ?? [], (int) ($o['requestId'] ?? 0));
        if ($req === null) {
            continue;
        }
        $isMine = (int) ($o['offererUserId'] ?? 0) === $uid;
        $ownsRequest = (int) ($req['userId'] ?? 0) === $uid;
        $approved = ($o['status'] ?? '') === 'approved';
        if (!$isAdmin && !$isMine && !($ownsRequest && $approved)) {
            continue;
        }
        $out[] = sisonke_cs_format_offer($o, $uid, $isAdmin, $req);
    }
    return $out;
}

function api_handle_community_support(string $method, string $path, array $body): bool
{
    /* ---------- Comments ---------- */
    if ($method === 'GET' && $path === '/comments') {
        $user = sisonke_require_api_user();
        $reqId = (int) ($_GET['target_id'] ?? 0);
        $db = SisonkeStore::read();
        $req = sisonke_cs_find($db['requests'] ?? [], $reqId);
        if ($req === null || !sisonke_cs_can_access_thread($user, $req)) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        $list = [];
        foreach (($db['comments'] ?? []) as $c) {
            if (($c['targetType'] ?? 'request') === 'request' && (int) ($c['targetId'] ?? 0) === $reqId) {
                $list[] = sisonke_cs_format_comment($c, (int) $user['id'], $req);
            }
        }
        json_response(['ok' => true, 'comments' => $list]);
    }

    if ($method === 'POST' && $path === '/comments') {
        $user = sisonke_require_api_user();
        $reqId = (int) ($body['target_id'] ?? 0);
        $text = sisonke_clean_text($body['body'] ?? '', 1000);
        if (mb_strlen($text) < 2) {
            json_response(['ok' => false, 'error' => 'Please write a comment first.'], 422);
        }
        $res = SisonkeStore::update(static function (array &$db) use ($user, $reqId, $text): array {
            $req = sisonke_cs_find($db['requests'] ?? [], $reqId);
            if ($req === null || !sisonke_cs_can_access_thread($user, $req)) {
                return ['error' => 'Not found.', 'code' => 404];
            }
            if (!isset($db['comments']) || !is_array($db['comments'])) {
                $db['comments'] = [];
            }
            $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
            $clean = sisonke_redact_pii($text);
            $row = [
                'id' => SisonkeStore::nextId($db['comments']),
                'targetType' => 'request',
                'targetId' => $reqId,
                'userId' => (int) $user['id'],
                'authorName' => (string) ($user['fullName'] ?? 'Member'),
                'authorRole' => $role,
                'body' => $clean,
                'createdAt' => now_iso(),
            ];
            $db['comments'][] = $row;
            $ref = (string) ($req['reference'] ?? ('REQ-' . $reqId));
            $snippet = mb_substr($clean, 0, 120);
            if ((int) ($req['userId'] ?? 0) === (int) $user['id']) {
                NotificationService::notifyAdmins($db, "Requester replied on {$ref}", $snippet, 'info');
            } else {
                $who = $role === 'platform_admin' ? 'An administrator' : ($role === 'donor' ? 'A donor' : 'A volunteer');
                NotificationService::notifyUser($db, (int) ($req['userId'] ?? 0), "New comment on {$ref}", "{$who} wrote: {$snippet}", 'info');
            }
            return ['comment' => sisonke_cs_format_comment($row, (int) $user['id'], $req), 'redacted' => $clean !== $text];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true] + $res, 201);
    }

    /* ---------- Community help offers ---------- */
    if ($method === 'POST' && preg_match('#^/requests/(\d+)/offer-help$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $reqId = (int) $m[1];
        $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
        if (!in_array($role, ['community_member', 'volunteer'], true)) {
            json_response(['ok' => false, 'error' => 'Only community members and volunteers can offer help here.'], 403);
        }
        if (empty($user['verified']) && ($user['verificationStatus'] ?? '') !== 'verified') {
            json_response(['ok' => false, 'error' => 'Your account must be verified before you can offer help.'], 403);
        }
        $desc = sisonke_clean_text($body['description'] ?? '', 400);
        if (mb_strlen($desc) < 5) {
            json_response(['ok' => false, 'error' => 'Please describe what you can offer (at least 5 characters).'], 422);
        }
        $qty = max(1, min(10000, (int) ($body['quantity'] ?? 1)));
        $method_ = sisonke_clean_text($body['delivery_method'] ?? 'Drop-off at authorised collection point', 120);
        $note = sisonke_redact_pii(sisonke_clean_text($body['note'] ?? '', 500));

        $res = SisonkeStore::update(static function (array &$db) use ($user, $reqId, $role, $desc, $qty, $method_, $note): array {
            $req = sisonke_cs_find($db['requests'] ?? [], $reqId);
            if ($req === null) {
                return ['error' => 'Request not found.', 'code' => 404];
            }
            if ((int) ($req['userId'] ?? 0) === (int) $user['id']) {
                return ['error' => 'You cannot offer help on your own request.', 'code' => 422];
            }
            $st = api_normalize_request_status((string) ($req['status'] ?? ''));
            if (!in_array($st, ['approved_open_for_support', 'partially_pledged', 'fully_pledged', 'volunteer_assigned', 'in_transit'], true)) {
                return ['error' => 'This request is not open for community help right now.', 'code' => 422];
            }
            if (!isset($db['helpOffers']) || !is_array($db['helpOffers'])) {
                $db['helpOffers'] = [];
            }
            foreach ($db['helpOffers'] as $o) {
                if ((int) ($o['requestId'] ?? 0) === $reqId
                    && (int) ($o['offererUserId'] ?? 0) === (int) $user['id']
                    && in_array(($o['status'] ?? ''), ['pending_admin', 'approved'], true)) {
                    return ['error' => 'You already have an active offer on this request.', 'code' => 409];
                }
            }
            $id = SisonkeStore::nextId($db['helpOffers']);
            $row = [
                'id' => $id,
                'reference' => sprintf('HLP-%s-%04d', gmdate('Y'), $id),
                'requestId' => $reqId,
                'requestReference' => (string) ($req['reference'] ?? ''),
                'communityName' => (string) ($req['communityName'] ?? ''),
                'offererUserId' => (int) $user['id'],
                'offererName' => (string) ($user['fullName'] ?? 'Community Member'),
                'offererRole' => $role,
                'description' => sisonke_redact_pii($desc),
                'quantity' => $qty,
                'deliveryMethod' => $method_,
                'note' => $note,
                'status' => 'pending_admin',
                'createdAt' => now_iso(),
            ];
            $db['helpOffers'][] = $row;
            NotificationService::notifyAdmins(
                $db,
                'Community Help Offer ' . $row['reference'],
                $row['offererName'] . " offered help on {$row['requestReference']}: {$row['description']} (x{$qty}).",
                'info'
            );
            sisonke_append_audit($db, $user, 'HELP_OFFER_CREATED', 'help_offer', $id, "Offered help on {$row['requestReference']}");
            return ['offer' => sisonke_cs_format_offer($row, (int) $user['id'], false, $req)];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true] + $res, 201);
    }

    if ($method === 'POST' && preg_match('#^/help-offers/(\d+)/(decide|withdraw)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $offerId = (int) $m[1];
        $action = $m[2];
        $isAdmin = sisonke_is_admin($user);
        if ($action === 'decide' && !$isAdmin) {
            json_response(['ok' => false, 'error' => 'Administrator privileges are required for this action.'], 403);
        }
        $res = SisonkeStore::update(static function (array &$db) use ($user, $offerId, $action, $isAdmin, $body): array {
            foreach (($db['helpOffers'] ?? []) as $i => $o) {
                if ((int) ($o['id'] ?? 0) !== $offerId) {
                    continue;
                }
                $req = sisonke_cs_find($db['requests'] ?? [], (int) ($o['requestId'] ?? 0)) ?? [];
                $offer = &$db['helpOffers'][$i];
                $ref = (string) ($offer['reference'] ?? 'HLP');
                $reqRef = (string) ($offer['requestReference'] ?? '');
                if ($action === 'withdraw') {
                    if ((int) ($offer['offererUserId'] ?? 0) !== (int) $user['id']) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    $offer['status'] = 'withdrawn';
                    return ['offer' => sisonke_cs_format_offer($offer, (int) $user['id'], false, $req)];
                }
                $isReject = in_array(strtolower((string) ($body['decision'] ?? 'approve')), ['reject', 'decline'], true);
                $reason = sisonke_clean_text($body['reason'] ?? '', 500);
                if ($isReject && mb_strlen($reason) < 10) {
                    return ['error' => 'A reason of at least 10 characters is required when declining an offer.', 'code' => 422];
                }
                $offer['status'] = $isReject ? 'rejected' : 'approved';
                $offer['adminReason'] = $reason;
                $offer['decidedBy'] = (int) $user['id'];
                $offer['decidedAt'] = now_iso();
                NotificationService::notifyUser(
                    $db,
                    (int) ($offer['offererUserId'] ?? 0),
                    "Your offer {$ref} was " . ($isReject ? 'declined' : 'approved'),
                    $isReject ? $reason : "Thank you! Please follow the delivery method you chose ({$offer['deliveryMethod']}).",
                    $isReject ? 'warning' : 'success'
                );
                if (!$isReject) {
                    NotificationService::notifyUser(
                        $db,
                        (int) ($req['userId'] ?? 0),
                        "Community help approved for {$reqRef}",
                        'A community member has offered: ' . $offer['description'] . ' (x' . (int) $offer['quantity'] . ').',
                        'success'
                    );
                    if (!isset($db['comments']) || !is_array($db['comments'])) {
                        $db['comments'] = [];
                    }
                    $db['comments'][] = [
                        'id' => SisonkeStore::nextId($db['comments']),
                        'targetType' => 'request',
                        'targetId' => (int) ($offer['requestId'] ?? 0),
                        'userId' => 0,
                        'authorName' => 'Sisonke Admin Desk',
                        'authorRole' => 'system',
                        'body' => 'Admin approved a community help offer: ' . $offer['description'] . ' (x' . (int) $offer['quantity'] . ', ' . $offer['deliveryMethod'] . ').',
                        'createdAt' => now_iso(),
                    ];
                }
                sisonke_append_audit($db, $user, 'HELP_OFFER_DECISION', 'help_offer', $offerId, ($isReject ? 'Declined ' : 'Approved ') . $ref);
                return ['offer' => sisonke_cs_format_offer($offer, (int) $user['id'], true, $req)];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true] + $res);
    }

    return false;
}
