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

    // 6. Donor discovery campaigns come from the imported/live MySQL campaign tables.
    try {
        $st = $pdo->prepare(
            'SELECT dc.id, dc.community_id, dc.organisation_id, dc.assistance_request_id,
                    dc.title, dc.description, dc.category, dc.beneficiary_group, dc.age_band,
                    dc.province, dc.municipality, dc.target_quantity, dc.pledged_quantity,
                    dc.fulfilled_quantity, dc.beneficiary_count, dc.urgency_level,
                    dc.is_verified, dc.status, dc.created_at,
                    o.name AS organisation_name, o.verified AS organisation_verified,
                    c.latitude, c.longitude, co.name AS country_name
             FROM donation_campaigns dc
             LEFT JOIN organisations o ON o.id = dc.organisation_id
             LEFT JOIN communities c ON c.id = dc.community_id
             LEFT JOIN countries co ON co.id = c.country_id
             ORDER BY dc.id ASC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $previous = [];
            foreach (($db['campaigns'] ?? []) as $campaign) $previous[(int) ($campaign['id'] ?? 0)] = $campaign;
            $campaigns = [];
            foreach ($rows as $row) {
                $id = (int) $row['id'];
                $prev = $previous[$id] ?? [];
                $campaigns[] = array_merge($prev, [
                    'id' => $id,
                    'communityId' => (int) ($row['community_id'] ?? 0),
                    'requestId' => $row['assistance_request_id'] !== null ? (int) $row['assistance_request_id'] : null,
                    'organisationName' => (string) ($row['organisation_name'] ?? 'Verified Community Partner'),
                    'title' => (string) ($row['title'] ?? ''),
                    'description' => (string) ($row['description'] ?? ''),
                    'category' => normalize_category_slug((string) ($row['category'] ?? 'other')),
                    'beneficiaryGroup' => (string) ($row['beneficiary_group'] ?? 'families'),
                    'ageBand' => (string) ($row['age_band'] ?? 'all_ages'),
                    'province' => (string) ($row['province'] ?? ''),
                    'municipality' => (string) ($row['municipality'] ?? ''),
                    'country' => (string) ($row['country_name'] ?? 'South Africa'),
                    'targetQuantity' => (int) ($row['target_quantity'] ?? 0),
                    'pledgedQuantity' => (int) ($row['pledged_quantity'] ?? 0),
                    'fulfilledQuantity' => (int) ($row['fulfilled_quantity'] ?? 0),
                    'beneficiaryCount' => (int) ($row['beneficiary_count'] ?? 0),
                    'urgency' => (string) ($row['urgency_level'] ?? 'moderate'),
                    'verified' => !empty($row['is_verified']) && !empty($row['organisation_verified']),
                    'status' => (string) ($row['status'] ?? 'draft'),
                    'lat' => $row['latitude'] !== null ? (float) $row['latitude'] : null,
                    'lng' => $row['longitude'] !== null ? (float) $row['longitude'] : null,
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ]);
            }
            $db['campaigns'] = $campaigns;
        }
    } catch (Throwable) {
        // Keep the transactional MySQL app_state copy if a legacy schema lacks campaign columns.
    }

    // Donor pledge records are read from MySQL so the donor and admin views share one source.
    try {
        $st = $pdo->prepare(
            'SELECT dp.id, dp.reference_number, dp.donor_user_id, dp.campaign_id,
                    dp.pledge_type, dp.item_description, dp.quantity, dp.monetary_amount,
                    dp.currency_code, dp.delivery_method, dp.notes, dp.status, dp.created_at,
                    dc.title AS campaign_title, dc.category, dc.assistance_request_id,
                    u.full_name AS donor_name
             FROM donation_pledges dp
             LEFT JOIN donation_campaigns dc ON dc.id = dp.campaign_id
             LEFT JOIN users u ON u.id = dp.donor_user_id
             ORDER BY dp.id DESC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $db['pledges'] = array_map(static function (array $row): array {
                return [
                    'id' => (int) $row['id'],
                    'reference' => (string) ($row['reference_number'] ?? ''),
                    'donorUserId' => (int) ($row['donor_user_id'] ?? 0),
                    'donorName' => (string) ($row['donor_name'] ?? 'Verified Donor'),
                    'campaignId' => (int) ($row['campaign_id'] ?? 0),
                    'campaignTitle' => (string) ($row['campaign_title'] ?? ''),
                    'requestId' => $row['assistance_request_id'] !== null ? (int) $row['assistance_request_id'] : null,
                    'category' => normalize_category_slug((string) ($row['category'] ?? 'other')),
                    'pledgeType' => (string) ($row['pledge_type'] ?? 'physical_goods'),
                    'itemDescription' => (string) ($row['item_description'] ?? ''),
                    'quantity' => (int) ($row['quantity'] ?? 0),
                    'monetaryAmount' => $row['monetary_amount'] !== null ? (float) $row['monetary_amount'] : null,
                    'currency' => (string) ($row['currency_code'] ?? 'ZAR'),
                    'deliveryMethod' => (string) ($row['delivery_method'] ?? ''),
                    'notes' => (string) ($row['notes'] ?? ''),
                    'status' => (string) ($row['status'] ?? 'pending_admin'),
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ];
            }, $rows);
        }
    } catch (Throwable) {
        // Keep the MySQL app_state pledge collection if a legacy schema differs.
    }

    // 6. Delivery declarations and beneficiary confirmations. A delivery stays pending
    // until its own relational receipt row confirms it; demo records seed the same flow.
    try {
        $st = $pdo->prepare(
            'SELECT dc.id, dc.reference_number, dc.request_id, dc.pledge_id, dc.community_id,
                    c.district AS district_name, dc.ward_name, dc.category, dc.volunteer_user_id, u.full_name AS volunteer_name,
                    dc.quantity_dispatched, dc.quantity_delivered, dc.households_reached,
                    dc.turnaround_hours, dc.status, dc.volunteer_notes, dc.member_confirmed,
                    dc.member_confirmed_at, dc.thank_you_message, dc.delivered_at, dc.created_at,
                    bdc.beneficiary_user_id, bdc.response, bdc.expected_quantity,
                    bdc.actual_quantity_received, bdc.feedback, bdc.confirmed_at
             FROM delivery_confirmations dc
             LEFT JOIN communities c ON c.id = dc.community_id
             LEFT JOIN users u ON u.id = dc.volunteer_user_id
             LEFT JOIN beneficiary_delivery_confirmations bdc ON bdc.delivery_id = dc.id
             ORDER BY dc.id ASC'
        );
        $st->execute();
        $rows = $st->fetchAll();
        if (is_array($rows) && count($rows) > 0) {
            $db['deliveries'] = array_map(static function (array $row): array {
                $response = strtoupper((string) ($row['response'] ?? ''));
                return [
                    'id' => (int) $row['id'],
                    'reference' => (string) ($row['reference_number'] ?? ''),
                    'requestId' => $row['request_id'] !== null ? (int) $row['request_id'] : null,
                    'pledgeId' => $row['pledge_id'] !== null ? (int) $row['pledge_id'] : null,
                    'communityId' => (int) ($row['community_id'] ?? 0),
                    'ward' => (string) ($row['ward_name'] ?? 'Other district'),
                    'district' => (string) (($row['district_name'] ?? '') ?: ($row['ward_name'] ?? 'Other district')),
                    'category' => normalize_category_slug((string) ($row['category'] ?? 'other')),
                    'volunteerUserId' => $row['volunteer_user_id'] !== null ? (int) $row['volunteer_user_id'] : null,
                    'volunteerName' => (string) ($row['volunteer_name'] ?? ''),
                    'dispatched' => (int) ($row['quantity_dispatched'] ?? 0),
                    'delivered' => (int) ($row['quantity_delivered'] ?? 0),
                    'householdsReached' => (int) ($row['households_reached'] ?? 0),
                    'turnaroundHours' => (float) ($row['turnaround_hours'] ?? 0),
                    'status' => (string) ($row['status'] ?? 'DELIVERED'),
                    'notes' => (string) ($row['volunteer_notes'] ?? ''),
                    'memberConfirmed' => $response === 'YES' || ($response === '' && !empty($row['member_confirmed'])),
                    'confirmationStatus' => in_array($response, ['YES', 'PARTIALLY', 'NO'], true) ? $response : 'PENDING',
                    'confirmedBy' => $row['beneficiary_user_id'] !== null ? (int) $row['beneficiary_user_id'] : null,
                    'expectedQuantity' => $row['expected_quantity'] !== null ? (int) $row['expected_quantity'] : (int) ($row['quantity_dispatched'] ?? 0),
                    'actualQuantityReceived' => $row['actual_quantity_received'] !== null ? (int) $row['actual_quantity_received'] : 0,
                    'feedback' => (string) ($row['feedback'] ?? ''),
                    'confirmedAt' => (string) ($row['confirmed_at'] ?? ($row['member_confirmed_at'] ?? '')),
                    'thankYouMessage' => (string) ($row['thank_you_message'] ?? ''),
                    'deliveredAt' => (string) ($row['delivered_at'] ?? ($row['created_at'] ?? now_iso())),
                    'createdAt' => (string) ($row['created_at'] ?? now_iso()),
                ];
            }, $rows);
        }
    } catch (Throwable) {
        // Keep the transactionally stored delivery records if an older schema differs.
    }

    // 7. Notifications (most recent 100)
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

    // Keep MySQL assistance_requests current for both new submissions and every later workflow decision.
    try {
        $beforeRequests = [];
        foreach (($before['requests'] ?? []) as $r) {
            $beforeRequests[(int) ($r['id'] ?? 0)] = $r;
        }
        foreach (($after['requests'] ?? []) as $r) {
            $id = (int) ($r['id'] ?? 0);
            if ($id <= 0) continue;
            $values = [
                (string) ($r['reference'] ?? 'REQ-' . $id), (int) ($r['communityId'] ?? 1), (int) ($r['userId'] ?? 0),
                (string) ($r['title'] ?? 'Community Relief Request'), (string) ($r['category'] ?? 'food'),
                (string) ($r['ward'] ?? ''), (string) ($r['province'] ?? ''), (string) ($r['urgency'] ?? 'medium'),
                max(1, (int) ($r['householdsAffected'] ?? 1)), max(1, (int) ($r['targetQuantity'] ?? 1)),
                (int) ($r['pledgedQuantity'] ?? 0), (int) ($r['fulfilledQuantity'] ?? 0),
                (string) ($r['details'] ?? ''), !empty($r['urgent']) ? 1 : 0, (string) ($r['status'] ?? 'PENDING_ADMIN_REVIEW'),
            ];
            if (!isset($beforeRequests[$id])) {
                $st = $pdo->prepare('INSERT IGNORE INTO assistance_requests (id, reference_number, community_id, user_id, title, category, ward_name, province, urgency, households_affected, target_quantity, pledged_quantity, quantity_fulfilled, details, urgent, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $st->execute(array_merge([$id], $values));
                continue;
            }
            $old = $beforeRequests[$id];
            $oldComparable = [
                (string) ($old['reference'] ?? 'REQ-' . $id), (int) ($old['communityId'] ?? 1), (int) ($old['userId'] ?? 0),
                (string) ($old['title'] ?? 'Community Relief Request'), (string) ($old['category'] ?? 'food'),
                (string) ($old['ward'] ?? ''), (string) ($old['province'] ?? ''), (string) ($old['urgency'] ?? 'medium'),
                max(1, (int) ($old['householdsAffected'] ?? 1)), max(1, (int) ($old['targetQuantity'] ?? 1)),
                (int) ($old['pledgedQuantity'] ?? 0), (int) ($old['fulfilledQuantity'] ?? 0),
                (string) ($old['details'] ?? ''), !empty($old['urgent']) ? 1 : 0, (string) ($old['status'] ?? 'PENDING_ADMIN_REVIEW'),
            ];
            if ($oldComparable !== $values) {
                $st = $pdo->prepare('UPDATE assistance_requests SET reference_number=?, community_id=?, user_id=?, title=?, category=?, ward_name=?, province=?, urgency=?, households_affected=?, target_quantity=?, pledged_quantity=?, quantity_fulfilled=?, details=?, urgent=?, status=? WHERE id=?');
                $st->execute(array_merge($values, [$id]));
            }
            $oldStatus = (string) ($old['status'] ?? 'PENDING_ADMIN_REVIEW');
            $newStatus = (string) ($r['status'] ?? 'PENDING_ADMIN_REVIEW');
            if ($oldStatus !== $newStatus) {
                $history = $pdo->prepare('INSERT INTO request_status_history (request_id, actor_user_id, from_status, to_status, note) VALUES (?, ?, ?, ?, ?)');
                $history->execute([$id, !empty($r['reviewedBy']) ? (int) $r['reviewedBy'] : null, $oldStatus, $newStatus, sisonke_clean_text($r['adminNote'] ?? $r['receiptNote'] ?? '', 400)]);
            }
            if (!empty($r['reviewedBy']) && (($old['reviewedAt'] ?? '') !== ($r['reviewedAt'] ?? ''))) {
                $decision = strtoupper($newStatus) === 'REJECTED' ? 'rejected' : 'approved';
                $review = $pdo->prepare('INSERT INTO request_reviews (request_id, admin_user_id, approval_stage, decision, previous_status, new_status, notes, rejection_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
                $review->execute([$id, (int) $r['reviewedBy'], 'stage_1_verification', $decision, $oldStatus, $newStatus, sisonke_clean_text($r['adminNote'] ?? '', 2000), $decision === 'rejected' ? sisonke_clean_text($r['adminNote'] ?? '', 500) : null]);
            }
        }
    } catch (Throwable) {
        // app_state remains the transactionally authoritative copy if a legacy relational schema differs.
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

    // Pledges and campaign availability are also kept in their normalized MySQL tables.
    try {
        $beforePledges = [];
        foreach (($before['pledges'] ?? []) as $pledge) $beforePledges[(string) ($pledge['reference'] ?? '')] = $pledge;
        foreach (($after['pledges'] ?? []) as $pledge) {
            $reference = (string) ($pledge['reference'] ?? '');
            $campaignId = (int) ($pledge['campaignId'] ?? 0);
            $donorId = (int) ($pledge['donorUserId'] ?? 0);
            if ($reference === '' || $campaignId <= 0 || $donorId <= 0) continue;
            $previous = $beforePledges[$reference] ?? null;
            $status = strtolower((string) ($pledge['status'] ?? 'pending_admin'));
            if ($previous === null) {
                $insert = $pdo->prepare('INSERT IGNORE INTO donation_pledges (reference_number, donor_user_id, campaign_id, pledge_type, item_description, quantity, monetary_amount, currency_code, delivery_method, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $insert->execute([
                    $reference, $donorId, $campaignId,
                    in_array(($pledge['pledgeType'] ?? 'physical_goods'), ['physical_goods', 'monetary'], true) ? $pledge['pledgeType'] : 'physical_goods',
                    (string) ($pledge['itemDescription'] ?? 'Community assistance pledge'), max(1, (int) ($pledge['quantity'] ?? 1)),
                    isset($pledge['monetaryAmount']) ? (float) $pledge['monetaryAmount'] : null, 'ZAR',
                    (string) ($pledge['deliveryMethod'] ?? ''), (string) ($pledge['notes'] ?? ''),
                    in_array($status, ['pending_admin', 'pledged', 'confirmed', 'in_transit', 'received', 'distributed', 'cancelled', 'rejected'], true) ? $status : 'pending_admin',
                ]);
            } elseif (
                ($previous['status'] ?? '') !== ($pledge['status'] ?? '') ||
                ($previous['notes'] ?? '') !== ($pledge['notes'] ?? '') ||
                ($previous['planChangeNote'] ?? '') !== ($pledge['planChangeNote'] ?? '')
            ) {
                $notes = trim((string) ($pledge['notes'] ?? ''));
                if (!empty($pledge['planChangeNote'])) $notes = trim($notes . "\nPlan change: " . (string) $pledge['planChangeNote']);
                $update = $pdo->prepare('UPDATE donation_pledges SET status=?, notes=? WHERE reference_number=?');
                $update->execute([$status, $notes, $reference]);
            }
        }
    } catch (Throwable) {
        // app_state remains the database-backed operational record if a legacy pledge table differs.
    }

    try {
        $beforeCampaigns = [];
        foreach (($before['campaigns'] ?? []) as $campaign) $beforeCampaigns[(int) ($campaign['id'] ?? 0)] = $campaign;
        $updateCampaign = $pdo->prepare('UPDATE donation_campaigns SET pledged_quantity=?, status=? WHERE id=?');
        foreach (($after['campaigns'] ?? []) as $campaign) {
            $id = (int) ($campaign['id'] ?? 0);
            $old = $beforeCampaigns[$id] ?? null;
            if ($id <= 0 || $old === null || ($old['pledgedQuantity'] ?? null) === ($campaign['pledgedQuantity'] ?? null) && ($old['status'] ?? null) === ($campaign['status'] ?? null)) continue;
            $updateCampaign->execute([(int) ($campaign['pledgedQuantity'] ?? 0), (string) ($campaign['status'] ?? 'active'), $id]);
        }
    } catch (Throwable) {
        // The transactional MySQL app_state remains the source used by API readers.
    }

    // Persist delivery declarations and beneficiary receipt answers in the relational audit tables.
    try {
        $beforeDeliveries = [];
        foreach (($before['deliveries'] ?? []) as $delivery) $beforeDeliveries[(string) ($delivery['reference'] ?? '')] = $delivery;
        $insertDelivery = $pdo->prepare('INSERT IGNORE INTO delivery_confirmations (reference_number, request_id, community_id, ward_name, category, volunteer_user_id, quantity_dispatched, quantity_delivered, households_reached, delivered_at, turnaround_hours, status, volunteer_notes, member_confirmed, member_confirmed_at, thank_you_message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $updateDelivery = $pdo->prepare('UPDATE delivery_confirmations SET request_id=?, community_id=?, ward_name=?, category=?, volunteer_user_id=?, quantity_dispatched=?, quantity_delivered=?, households_reached=?, delivered_at=?, turnaround_hours=?, status=?, volunteer_notes=?, member_confirmed=?, member_confirmed_at=?, thank_you_message=? WHERE reference_number=?');
        $findDelivery = $pdo->prepare('SELECT id FROM delivery_confirmations WHERE reference_number=? LIMIT 1');
        $insertReceipt = $pdo->prepare('INSERT INTO beneficiary_delivery_confirmations (delivery_id, request_id, beneficiary_user_id, response, expected_quantity, actual_quantity_received, feedback, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE beneficiary_user_id=VALUES(beneficiary_user_id), response=VALUES(response), expected_quantity=VALUES(expected_quantity), actual_quantity_received=VALUES(actual_quantity_received), feedback=VALUES(feedback), confirmed_at=VALUES(confirmed_at)');
        foreach (($after['deliveries'] ?? []) as $delivery) {
            $reference = (string) ($delivery['reference'] ?? '');
            if ($reference === '') continue;
            $old = $beforeDeliveries[$reference] ?? null;
            $changed = $old === null || ($old['status'] ?? '') !== ($delivery['status'] ?? '') || ($old['confirmationStatus'] ?? '') !== ($delivery['confirmationStatus'] ?? '') || ($old['delivered'] ?? null) !== ($delivery['delivered'] ?? null) || ($old['confirmedAt'] ?? '') !== ($delivery['confirmedAt'] ?? '');
            if (!$changed) continue;
            $timestamp = static function ($value): ?string {
                $time = is_string($value) ? strtotime($value) : false;
                return $time === false ? null : gmdate('Y-m-d H:i:s', $time);
            };
            $requestId = !empty($delivery['requestId']) ? (int) $delivery['requestId'] : null;
            $communityId = max(1, (int) ($delivery['communityId'] ?? 1));
            $volunteerId = !empty($delivery['volunteerUserId']) ? (int) $delivery['volunteerUserId'] : null;
            $notes = sisonke_clean_text($delivery['notes'] ?? '', 2000);
            if ($old === null) {
                $insertDelivery->execute([$reference, $requestId, $communityId, sisonke_clean_text($delivery['ward'] ?? 'Community Ward', 140), normalize_category_slug((string) ($delivery['category'] ?? 'other')), $volunteerId, max(0, (int) ($delivery['dispatched'] ?? 0)), max(0, (int) ($delivery['delivered'] ?? 0)), max(0, (int) ($delivery['householdsReached'] ?? 0)), $timestamp($delivery['deliveredAt'] ?? null), isset($delivery['turnaroundHours']) ? (float) $delivery['turnaroundHours'] : null, (string) ($delivery['status'] ?? 'AWAITING_BENEFICIARY_CONFIRMATION'), $notes, !empty($delivery['memberConfirmed']) ? 1 : 0, $timestamp($delivery['confirmedAt'] ?? null), sisonke_clean_text($delivery['thankYouMessage'] ?? '', 400)]);
            }
            $updateDelivery->execute([$requestId, $communityId, sisonke_clean_text($delivery['ward'] ?? 'Community Ward', 140), normalize_category_slug((string) ($delivery['category'] ?? 'other')), $volunteerId, max(0, (int) ($delivery['dispatched'] ?? 0)), max(0, (int) ($delivery['delivered'] ?? 0)), max(0, (int) ($delivery['householdsReached'] ?? 0)), $timestamp($delivery['deliveredAt'] ?? null), isset($delivery['turnaroundHours']) ? (float) $delivery['turnaroundHours'] : null, (string) ($delivery['status'] ?? 'AWAITING_BENEFICIARY_CONFIRMATION'), $notes, !empty($delivery['memberConfirmed']) ? 1 : 0, $timestamp($delivery['confirmedAt'] ?? null), sisonke_clean_text($delivery['thankYouMessage'] ?? '', 400), $reference]);
            $findDelivery->execute([$reference]);
            $sqlDeliveryId = (int) $findDelivery->fetchColumn();
            $response = (string) ($delivery['confirmationStatus'] ?? '');
            if ($sqlDeliveryId > 0 && $requestId !== null && !empty($delivery['confirmedBy']) && in_array($response, ['YES', 'PARTIALLY', 'NO'], true)) {
                $insertReceipt->execute([$sqlDeliveryId, $requestId, (int) $delivery['confirmedBy'], $response, max(0, (int) ($delivery['expectedQuantity'] ?? $delivery['dispatched'] ?? 0)), max(0, (int) ($delivery['actualQuantityReceived'] ?? 0)), sisonke_clean_text($delivery['feedback'] ?? '', 4000), $timestamp($delivery['confirmedAt'] ?? null) ?? gmdate('Y-m-d H:i:s')]);
                if ($response === 'NO') {
                    $investigation = $pdo->prepare("SELECT id FROM delivery_investigations WHERE delivery_id=? AND status<>'RESOLVED' LIMIT 1");
                    $investigation->execute([$sqlDeliveryId]);
                    if ($investigation->fetchColumn() === false) {
                        $adminId = 0;
                        foreach (($after['users'] ?? []) as $actor) if (($actor['role'] ?? '') === 'platform_admin') { $adminId = (int) $actor['id']; break; }
                        if ($adminId > 0) {
                            $createInvestigation = $pdo->prepare("INSERT INTO delivery_investigations (delivery_id, opened_by_user_id, reason, status) VALUES (?, ?, ?, 'OPEN')");
                            $createInvestigation->execute([$sqlDeliveryId, $adminId, sisonke_clean_text($delivery['feedback'] ?? 'Beneficiary reported non-receipt.', 4000)]);
                        }
                    }
                }
            }
        }
    } catch (Throwable) {
        // Beneficiary confirmations remain saved in the transactionally committed MySQL app_state if an older schema is deployed.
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
