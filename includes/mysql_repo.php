<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — MySQL PDO Repository Bridge
 * Hydrates authoritative core tables from MySQL when sisonke_pdo() is reachable
 * using strict server-side prepared statements and explicit column whitelists
 * (zero SELECT *). Secondary collections remain stored in storage/sisonke_db.json.
 */

function sisonke_mysql_hydrate(array $db): array
{
    $pdo = sisonke_pdo();
    if ($pdo === null) {
        return $db;
    }

    // 1. Users (explicit column list; password_hash only used internally by login verification)
    try {
        $st = $pdo->prepare(
            'SELECT id, system_uid, full_name, email, password_hash, role_slug,
                    country_name, province_name, district_name, ward_name, township_name,
                    village_name, settlement_name, settlement_type, phone, avatar_url, is_minor, verification_status, popia_consent,
                    popia_consent_at, popia_policy_version, status, gps_lat, gps_lng, created_at
             FROM users
             ORDER BY id ASC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $existingByEmail = [];
            foreach (($db['users'] ?? []) as $eu) {
                $existingByEmail[strtolower((string) ($eu['email'] ?? ''))] = $eu;
            }
            $mapped = [];
            foreach ($rows as $row) {
                $emailKey = strtolower((string) ($row['email'] ?? ''));
                $prev = $existingByEmail[$emailKey] ?? [];
                $verifStatus = (string) ($row['verification_status'] ?? 'verified');
                $mapped[] = array_merge($prev, [
                    'id' => (int) $row['id'],
                    'system_uid' => (string) ($row['system_uid'] ?? sprintf('SIS-%04d', (int) $row['id'])),
                    'fullName' => (string) ($row['full_name'] ?? ''),
                    'email' => (string) ($row['email'] ?? ''),
                    'passwordHash' => (string) ($row['password_hash'] ?? ''),
                    'role' => normalize_role_slug((string) ($row['role_slug'] ?? 'community_member')),
                    'country' => (string) ($row['country_name'] ?? 'South Africa'),
                    'province' => (string) ($row['province_name'] ?? 'Gauteng'),
                    'district' => (string) ($row['district_name'] ?? ''),
                    'ward' => (string) ($row['ward_name'] ?? ''),
                    'township' => (string) ($row['township_name'] ?? ''),
                    'village' => (string) ($row['village_name'] ?? ''),
                    'settlement_name' => (string) ($row['settlement_name'] ?? ''),
                    'settlement_type' => (string) ($row['settlement_type'] ?? 'village'),
                    'phone' => (string) ($row['phone'] ?? ''),
                    'avatarUrl' => (string) ($row['avatar_url'] ?? ''),
                    'ageBand' => !empty($row['is_minor']) ? 'under_18' : (string) ($prev['ageBand'] ?? '21-35'),
                    'verified' => ($verifStatus === 'verified'),
                    'verificationStatus' => $verifStatus,
                    'popiaConsent' => !empty($row['popia_consent']),
                    'popiaConsentAt' => (string) ($row['popia_consent_at'] ?? ''),
                    'popiaPolicyVersion' => (string) ($row['popia_policy_version'] ?? ''),
                    'status' => (string) ($row['status'] ?? 'active'),
                    'lat' => $row['gps_lat'] !== null ? (float) $row['gps_lat'] : (float) ($prev['lat'] ?? -26.2041),
                    'lng' => $row['gps_lng'] !== null ? (float) $row['gps_lng'] : (float) ($prev['lng'] ?? 28.0473),
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ]);
            }
            $db['users'] = $mapped;
        }
    } catch (Throwable) {
        // Keep JSON users if table schema differs or is empty
    }

    // 2. Communities
    try {
        $st = $pdo->prepare(
            'SELECT c.id, c.name, co.name AS country_name, r.name AS province_name,
                    c.district, c.ward_name, c.township_name, c.village_name,
                    c.settlement_type, c.latitude, c.longitude, c.population_estimate,
                    c.household_estimate, c.facilities_summary, c.support_status
             FROM communities c
             LEFT JOIN countries co ON co.id = c.country_id
             LEFT JOIN regions r ON r.id = c.region_id
             ORDER BY c.id ASC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $existingById = [];
            foreach (($db['communities'] ?? []) as $ec) {
                $existingById[(int) ($ec['id'] ?? 0)] = $ec;
            }
            $mapped = [];
            foreach ($rows as $row) {
                $id = (int) $row['id'];
                $prev = $existingById[$id] ?? [];
                $mapped[] = array_merge($prev, [
                    'id' => $id,
                    'name' => (string) ($row['name'] ?? ''),
                    'country' => (string) ($row['country_name'] ?? 'South Africa'),
                    'province' => (string) ($row['province_name'] ?? 'Gauteng'),
                    'district' => (string) ($row['district'] ?? ''),
                    'ward' => (string) ($row['ward_name'] ?? ''),
                    'township' => (string) ($row['township_name'] ?? ''),
                    'village' => (string) ($row['village_name'] ?? ''),
                    'settlementType' => (string) ($row['settlement_type'] ?? 'township'),
                    'lat' => $row['latitude'] !== null ? (float) $row['latitude'] : (float) ($prev['lat'] ?? -26.2041),
                    'lng' => $row['longitude'] !== null ? (float) $row['longitude'] : (float) ($prev['lng'] ?? 28.0473),
                    'population' => (int) ($row['population_estimate'] ?? 0),
                    'households' => (int) ($row['household_estimate'] ?? 0),
                    'facilities' => (string) ($row['facilities_summary'] ?? ''),
                    'status' => (string) ($row['support_status'] ?? 'moderate'),
                    'verified' => true,
                ]);
            }
            $db['communities'] = $mapped;
        }
    } catch (Throwable) {
        // Fallback to JSON communities
    }

    // 3. Assistance Requests
    try {
        $st = $pdo->prepare(
            'SELECT ar.id, ar.reference_number, ar.community_id, c.name AS community_name,
                    ar.user_id, u.full_name AS member_name, ar.title, ar.category,
                    ar.ward_name, ar.province, ar.urgency, ar.urgent,
                    ar.households_affected, ar.target_quantity, ar.pledged_quantity,
                    ar.quantity_fulfilled, ar.details, ar.status, ar.created_at
             FROM assistance_requests ar
             LEFT JOIN communities c ON c.id = ar.community_id
             LEFT JOIN users u ON u.id = ar.user_id
             ORDER BY ar.id DESC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $existingById = [];
            foreach (($db['requests'] ?? []) as $er) {
                $existingById[(int) ($er['id'] ?? 0)] = $er;
            }
            $mapped = [];
            foreach ($rows as $row) {
                $id = (int) $row['id'];
                $prev = $existingById[$id] ?? [];
                $cat = normalize_category_slug((string) ($row['category'] ?? 'food'));
                $stStr = (string) ($row['status'] ?? 'PENDING_ADMIN_REVIEW');
                $mapped[] = array_merge($prev, [
                    'id' => $id,
                    'reference' => (string) ($row['reference_number'] ?? sprintf('REQ-%d', $id)),
                    'communityId' => (int) ($row['community_id'] ?? 1),
                    'communityName' => (string) ($row['community_name'] ?? ($prev['communityName'] ?? '')),
                    'userId' => (int) ($row['user_id'] ?? 0),
                    'memberName' => (string) ($row['member_name'] ?? ($prev['memberName'] ?? 'Community Member')),
                    'title' => (string) ($row['title'] ?? ($prev['title'] ?? 'Community Relief Request')),
                    'category' => $cat,
                    'ward' => (string) ($row['ward_name'] ?? ($prev['ward'] ?? '')),
                    'province' => (string) ($row['province'] ?? ($prev['province'] ?? 'Gauteng')),
                    'urgency' => (string) ($row['urgency'] ?? 'high'),
                    'urgent' => !empty($row['urgent']),
                    'householdsAffected' => (int) ($row['households_affected'] ?? 1),
                    'targetQuantity' => max(1, (int) ($row['target_quantity'] ?? 1)),
                    'pledgedQuantity' => (int) ($row['pledged_quantity'] ?? 0),
                    'fulfilledQuantity' => (int) ($row['quantity_fulfilled'] ?? 0),
                    'unit' => sisonke_category_unit($cat),
                    'details' => (string) ($row['details'] ?? ''),
                    'status' => $stStr,
                    'verified' => !str_contains(strtoupper($stStr), 'PENDING') && strtoupper($stStr) !== 'REJECTED',
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ]);
            }
            $db['requests'] = $mapped;
        }
    } catch (Throwable) {
        // Fallback to JSON requests
    }

    // 4. Opportunity applications
    try {
        $st = $pdo->prepare('SELECT id, opportunity_id, user_id, motivation, status, created_at FROM opportunity_applications ORDER BY id ASC');
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows)) {
            $db['opportunityApplications'] = array_map(static function (array $row): array {
                return [
                    'id' => (int) $row['id'],
                    'opportunityId' => (int) $row['opportunity_id'],
                    'userId' => (int) $row['user_id'],
                    'motivation' => (string) ($row['motivation'] ?? ''),
                    'status' => (string) ($row['status'] ?? 'submitted'),
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ];
            }, $rows);
        }
    } catch (Throwable) {
        // Fallback to JSON applications
    }

    // 5. Donations + Items
    try {
        $st = $pdo->prepare(
            'SELECT d.id, d.reference_number, d.donor_user_id, u.full_name AS donor_name,
                    d.status, d.notes, d.created_at,
                    di.item_name, di.quantity_total, di.quantity_available, di.unit_label,
                    rc.slug AS category_slug
             FROM donations d
             LEFT JOIN users u ON u.id = d.donor_user_id
             LEFT JOIN donation_items di ON di.donation_id = d.id
             LEFT JOIN resource_categories rc ON rc.id = di.category_id
             ORDER BY d.id DESC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $existingById = [];
            foreach (($db['donations'] ?? []) as $ed) {
                $existingById[(int) ($ed['id'] ?? 0)] = $ed;
            }
            $mapped = [];
            foreach ($rows as $row) {
                $id = (int) $row['id'];
                if (isset($mapped[$id])) {
                    continue;
                }
                $prev = $existingById[$id] ?? [];
                $cat = normalize_category_slug((string) ($row['category_slug'] ?? ($prev['category'] ?? 'food')));
                $stStr = (string) ($row['status'] ?? 'registered');
                $mapped[$id] = array_merge($prev, [
                    'id' => $id,
                    'reference' => (string) ($row['reference_number'] ?? sprintf('DON-%d', $id)),
                    'donorUserId' => (int) ($row['donor_user_id'] ?? 0),
                    'donorName' => (string) ($row['donor_name'] ?? 'Verified Donor'),
                    'category' => $cat,
                    'itemName' => (string) ($row['item_name'] ?? ($prev['itemName'] ?? sisonke_category_label($cat))),
                    'quantityTotal' => (int) ($row['quantity_total'] ?? ($prev['quantityTotal'] ?? 0)),
                    'quantityAvailable' => (int) ($row['quantity_available'] ?? ($prev['quantityAvailable'] ?? 0)),
                    'unit' => (string) ($row['unit_label'] ?? sisonke_category_unit($cat)),
                    'status' => $stStr,
                    'verified' => !in_array(strtolower($stStr), ['registered', 'pending_admin', 'rejected'], true),
                    'notes' => (string) ($row['notes'] ?? ''),
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ]);
            }
            $db['donations'] = array_values($mapped);
        }
    } catch (Throwable) {
        // Fallback to JSON donations
    }

    // 6. Notifications (most recent 100)
    try {
        $st = $pdo->prepare(
            'SELECT id, user_id, title, message, type, is_read, created_at
             FROM notifications
             ORDER BY id DESC
             LIMIT 100'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $mapped = [];
            foreach (array_reverse($rows) as $row) {
                $mapped[] = [
                    'id' => (int) $row['id'],
                    'userId' => (int) ($row['user_id'] ?? 0),
                    'title' => (string) ($row['title'] ?? 'Notification'),
                    'message' => (string) ($row['message'] ?? ''),
                    'type' => (string) ($row['type'] ?? 'info'),
                    'isRead' => !empty($row['is_read']),
                    'read' => !empty($row['is_read']),
                    'archived' => false,
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ];
            }
            $db['notifications'] = $mapped;
        }
    } catch (Throwable) {
        // Fallback to JSON notifications
    }

    return $db;
}

/**
 * Best-effort sync of newly created/updated core records back to MySQL PDO.
 * Uses prepared statements exclusively and never throws to callers if a secondary column differs.
 */
function sisonke_mysql_sync_mutation(array $before, array $after): void
{
    $pdo = sisonke_pdo();
    if ($pdo === null) {
        return;
    }

    // Sync newly registered or updated users
    try {
        $beforeUsers = [];
        foreach (($before['users'] ?? []) as $u) {
            $beforeUsers[(int) ($u['id'] ?? 0)] = $u;
        }
        foreach (($after['users'] ?? []) as $u) {
            $id = (int) ($u['id'] ?? 0);
            $email = strtolower(trim((string) ($u['email'] ?? '')));
            if ($email === '') {
                continue;
            }
            if (!isset($beforeUsers[$id])) {
                $st = $pdo->prepare(
                    'INSERT IGNORE INTO users
                     (full_name, email, password_hash, role_slug, country_name, province_name, district_name, ward_name, township_name, village_name, settlement_name, settlement_type, phone, avatar_url, popia_consent, popia_consent_at, popia_policy_version, verification_status, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $st->execute([
                    (string) ($u['fullName'] ?? 'Community User'),
                    $email,
                    (string) ($u['passwordHash'] ?? ''),
                    normalize_role_slug((string) ($u['role'] ?? 'community_member')),
                    (string) ($u['country'] ?? 'South Africa'),
                    (string) ($u['province'] ?? 'Gauteng'),
                    (string) ($u['district'] ?? ''),
                    (string) ($u['ward'] ?? 'Ward 1'),
                    (string) ($u['township'] ?? ''),
                    (string) ($u['village'] ?? ''),
                    (string) ($u['settlement_name'] ?? ''),
                    (string) ($u['settlement_type'] ?? 'village'),
                    (string) ($u['phone'] ?? ''),
                    (string) ($u['avatarUrl'] ?? ($u['avatar_url'] ?? '')),
                    !empty($u['popiaConsent']) ? 1 : 0,
                    !empty($u['popiaConsentAt']) ? gmdate('Y-m-d H:i:s', strtotime((string) $u['popiaConsentAt']) ?: time()) : null,
                    (string) ($u['popiaPolicyVersion'] ?? SISONKE_POPIA_POLICY_VERSION),
                    (string) ($u['verificationStatus'] ?? 'pending_review'),
                    (string) ($u['status'] ?? 'active'),
                ]);
            } elseif (
                ($beforeUsers[$id]['fullName'] ?? '') !== ($u['fullName'] ?? '') ||
                ($beforeUsers[$id]['phone'] ?? '') !== ($u['phone'] ?? '') ||
                ($beforeUsers[$id]['avatarUrl'] ?? '') !== ($u['avatarUrl'] ?? '') ||
                ($beforeUsers[$id]['verificationStatus'] ?? '') !== ($u['verificationStatus'] ?? '') ||
                ($beforeUsers[$id]['status'] ?? '') !== ($u['status'] ?? '') ||
                ($beforeUsers[$id]['role'] ?? '') !== ($u['role'] ?? '') ||
                ($beforeUsers[$id]['passwordHash'] ?? '') !== ($u['passwordHash'] ?? '')
            ) {
                $st = $pdo->prepare(
                    'UPDATE users
                     SET full_name = ?, country_name = ?, province_name = ?, district_name = ?, ward_name = ?, township_name = ?, village_name = ?, settlement_name = ?, settlement_type = ?, phone = ?, avatar_url = ?, role_slug = ?, verification_status = ?, status = ?, password_hash = ?
                     WHERE email = ?'
                );
                $st->execute([
                    (string) ($u['fullName'] ?? 'Community User'),
                    (string) ($u['country'] ?? 'South Africa'),
                    (string) ($u['province'] ?? 'Gauteng'),
                    (string) ($u['district'] ?? ''),
                    (string) ($u['ward'] ?? ''),
                    (string) ($u['township'] ?? ''),
                    (string) ($u['village'] ?? ''),
                    (string) ($u['settlement_name'] ?? ''),
                    (string) ($u['settlement_type'] ?? 'village'),
                    (string) ($u['phone'] ?? ''),
                    (string) ($u['avatarUrl'] ?? ($u['avatar_url'] ?? '')),
                    normalize_role_slug((string) ($u['role'] ?? 'community_member')),
                    (string) ($u['verificationStatus'] ?? 'pending_review'),
                    (string) ($u['status'] ?? 'active'),
                    (string) ($u['passwordHash'] ?? ''),
                    $email,
                ]);
            }
        }
    } catch (Throwable) {
        // Keep JSON persistence intact
    }

    // Sync assistance requests and opportunity applications created in JSON state.
    try {
        $beforeRequests = [];
        foreach (($before['requests'] ?? []) as $r) {
            $beforeRequests[(int) ($r['id'] ?? 0)] = $r;
        }
        foreach (($after['requests'] ?? []) as $r) {
            $id = (int) ($r['id'] ?? 0);
            if ($id <= 0 || isset($beforeRequests[$id])) {
                continue;
            }
            $st = $pdo->prepare('INSERT IGNORE INTO assistance_requests (id, reference_number, community_id, user_id, title, category, ward_name, province, urgency, households_affected, target_quantity, pledged_quantity, quantity_fulfilled, details, urgent, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([$id, (string) ($r['reference'] ?? 'REQ-' . $id), (int) ($r['communityId'] ?? 1), (int) ($r['userId'] ?? 0), (string) ($r['title'] ?? 'Community Relief Request'), (string) ($r['category'] ?? 'food'), (string) ($r['ward'] ?? ''), (string) ($r['province'] ?? ''), (string) ($r['urgency'] ?? 'medium'), max(1, (int) ($r['householdsAffected'] ?? 1)), max(1, (int) ($r['targetQuantity'] ?? 1)), (int) ($r['pledgedQuantity'] ?? 0), (int) ($r['fulfilledQuantity'] ?? 0), (string) ($r['details'] ?? ''), !empty($r['urgent']) ? 1 : 0, (string) ($r['status'] ?? 'PENDING_ADMIN_REVIEW')]);
        }
    } catch (Throwable) {
        // Keep JSON request persistence intact.
    }
    try {
        $beforeApps = [];
        foreach (($before['opportunityApplications'] ?? []) as $a) {
            $beforeApps[(int) ($a['id'] ?? 0)] = $a;
        }
        foreach (($after['opportunityApplications'] ?? []) as $a) {
            $id = (int) ($a['id'] ?? 0);
            if ($id <= 0 || isset($beforeApps[$id])) {
                continue;
            }
            $st = $pdo->prepare('INSERT IGNORE INTO opportunity_applications (id, opportunity_id, user_id, motivation, status) VALUES (?, ?, ?, ?, ?)');
            $st->execute([$id, (int) ($a['opportunityId'] ?? 0), (int) ($a['userId'] ?? 0), (string) ($a['motivation'] ?? ''), (string) ($a['status'] ?? 'submitted')]);
        }
    } catch (Throwable) {
        // Keep JSON application persistence intact.
    }

    // Sync newly appended audit logs
    try {
        $prevAuditCount = count($before['auditLogs'] ?? []);
        $currAudit = $after['auditLogs'] ?? [];
        if (count($currAudit) > $prevAuditCount) {
            $newEntries = array_slice($currAudit, $prevAuditCount);
            $st = $pdo->prepare(
                'INSERT INTO audit_logs (actor_user_id, action, details, ip_address) VALUES (?, ?, ?, ?)'
            );
            foreach ($newEntries as $a) {
                $actorId = !empty($a['actorUserId']) ? (int) $a['actorUserId'] : null;
                $st->execute([
                    $actorId,
                    substr((string) ($a['action'] ?? 'EVENT'), 0, 80),
                    substr((string) ($a['details'] ?? ($a['summary'] ?? '')), 0, 255),
                    substr((string) ($a['ip'] ?? '127.0.0.1'), 0, 45),
                ]);
            }
        }
    } catch (Throwable) {
        // Keep JSON audit log intact
    }
}
