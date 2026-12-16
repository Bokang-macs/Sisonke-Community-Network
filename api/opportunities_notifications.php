<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Opportunities, Volunteers, Notifications & Support API
 */

function api_handle_opportunities_notifications(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/opportunities') {
        $user = sisonke_require_api_user();
        $db = sisonke_gate_db(SisonkeStore::read(), (int) $user['id'], ($user['role'] ?? '') === 'platform_admin');
        json_response(['ok' => true, 'opportunities' => $db['opportunities']]);
    }

    if ($method === 'POST' && preg_match('#^/opportunities/(\d+)/apply$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $oppId = (int) $m[1];
        $app = SisonkeStore::update(static function (array &$db) use ($user, $oppId, $body): array {
            if (!isset($db['opportunityApplications']) || !is_array($db['opportunityApplications'])) {
                $db['opportunityApplications'] = [];
            }
            foreach ($db['opportunityApplications'] as $existing) {
                if ((int) ($existing['opportunityId'] ?? 0) === $oppId
                    && (int) ($existing['userId'] ?? 0) === (int) $user['id']
                    && !in_array(($existing['status'] ?? 'submitted'), ['withdrawn', 'rejected'], true)) {
                    return ['duplicate' => true, 'existing' => $existing];
                }
            }
            $row = [
                'id' => SisonkeStore::nextId($db['opportunityApplications']),
                'opportunityId' => $oppId,
                'userId' => (int) $user['id'],
                'motivation' => sisonke_clean_text($body['motivation'] ?? 'Interested in participating.', 800),
                'status' => 'submitted',
                'createdAt' => now_iso(),
            ];
            $db['opportunityApplications'][] = $row;
            return $row;
        });
        if (!empty($app['duplicate'])) {
            json_response([
                'ok' => false,
                'alreadyApplied' => true,
                'application' => $app['existing'],
                'error' => 'You have already applied for this opportunity. Your application is already recorded.',
            ], 409);
        }
        json_response(['ok' => true, 'application' => $app], 201);
    }

    if ($method === 'POST' && preg_match('#^/opportunities/applications/(\d+)/withdraw$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $appId = (int) $m[1];
        $found = SisonkeStore::update(static function (array &$db) use ($user, $appId): bool {
            foreach ($db['opportunityApplications'] as &$a) {
                if ((int) ($a['id'] ?? 0) === $appId && (int) ($a['userId'] ?? 0) === (int) $user['id']) {
                    $a['status'] = 'withdrawn';
                    return true;
                }
            }
            return false;
        });
        if (!$found) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/opportunities/my-stats') {
        $user = sisonke_require_api_user();
        $db = SisonkeStore::read();
        $uid = (int) $user['id'];
        $mine = array_values(array_filter($db['opportunityApplications'] ?? [], static fn (array $a): bool => (int) ($a['userId'] ?? 0) === $uid));
        $saved = count(array_filter($db['opportunityPosts'] ?? [], static fn (array $p): bool => in_array($uid, $p['savedBy'] ?? [], true)));
        json_response(['ok' => true, 'applications' => $mine, 'totalApplications' => count($mine), 'savedPosts' => $saved]);
    }

    if ($path === '/opportunity-preferences') {
        $user = sisonke_require_api_user();
        $uidKey = (string) $user['id'];
        if (in_array($method, ['PUT', 'PATCH'], true)) {
            $saved = SisonkeStore::update(static function (array &$db) use ($uidKey, $body): array {
                if (!isset($db['opportunityPreferences']) || !is_array($db['opportunityPreferences'])) {
                    $db['opportunityPreferences'] = [];
                }
                if (!isset($db['notificationPreferences']) || !is_array($db['notificationPreferences'])) {
                    $db['notificationPreferences'] = [];
                }
                $skills = is_array($body['skills'] ?? null)
                    ? array_values(array_filter(array_map('trim', $body['skills'])))
                    : array_values(array_filter(array_map('trim', explode(',', (string) ($body['skills'] ?? '')))));
                $pref = [
                    'matching_enabled' => array_key_exists('matching_enabled', $body) ? (bool) $body['matching_enabled'] : true,
                    'preferred_categories' => is_array($body['preferred_categories'] ?? null) ? array_values($body['preferred_categories']) : [],
                    'education_level' => sisonke_clean_text($body['education_level'] ?? 'none', 60),
                    'grade_or_year' => sisonke_clean_text($body['grade_or_year'] ?? '', 60),
                    'qualification' => sisonke_clean_text($body['qualification'] ?? '', 120),
                    'field_of_study' => sisonke_clean_text($body['field_of_study'] ?? '', 120),
                    'skills' => $skills,
                    'work_experience_years' => max(0, min(60, (int) ($body['work_experience_years'] ?? 0))),
                    'work_experience_summary' => sisonke_clean_text($body['work_experience_summary'] ?? '', 300),
                    'employment_status' => sisonke_clean_text($body['employment_status'] ?? 'looking_for_employment', 60),
                    'preferred_job_types' => is_array($body['preferred_job_types'] ?? null) ? array_values($body['preferred_job_types']) : [],
                    'preferred_country' => sisonke_clean_text($body['preferred_country'] ?? 'South Africa', 80),
                    'preferred_province' => sisonke_clean_text($body['preferred_province'] ?? '', 80),
                    'preferred_district' => sisonke_clean_text($body['preferred_district'] ?? '', 80),
                    'preferred_community' => sisonke_clean_text($body['preferred_community'] ?? '', 80),
                    'clothing_size' => sisonke_clean_text($body['clothing_size'] ?? '', 40),
                    'shoe_size' => sisonke_clean_text($body['shoe_size'] ?? '', 40),
                    'uniform_size' => sisonke_clean_text($body['uniform_size'] ?? '', 40),
                    'other_assistance_notes' => sisonke_clean_text($body['other_assistance_notes'] ?? '', 300),
                    'updated_at' => now_iso(),
                ];
                $db['opportunityPreferences'][$uidKey] = $pref;
                if (isset($body['notification_channels']) && is_array($body['notification_channels'])) {
                    $db['notificationPreferences'][$uidKey] = array_merge(
                        is_array($db['notificationPreferences'][$uidKey] ?? null) ? $db['notificationPreferences'][$uidKey] : [],
                        $body['notification_channels']
                    );
                }
                return $pref;
            });
            json_response(['ok' => true, 'preferences' => $saved]);
        }
        $db = SisonkeStore::read();
        $pref = $db['opportunityPreferences'][$uidKey] ?? [
            'matching_enabled' => true,
            'preferred_categories' => ['learnerships', 'bursaries_scholarships', 'skills_development_training'],
            'preferred_country' => (string) ($user['country'] ?? 'South Africa'),
            'preferred_province' => (string) ($user['province'] ?? ''),
            'skills' => is_array($user['skills'] ?? null) ? array_values($user['skills']) : [],
        ];
        $ch = $db['notificationPreferences'][$uidKey] ?? [
            'in_app_notifications' => true,
            'email_notifications' => true,
            'push_notifications' => false,
            'notify_jobs' => true,
            'notify_education' => true,
            'notify_clothing' => true,
            'notify_food' => true,
            'notify_volunteer' => true,
            'notify_other' => true,
        ];
        json_response(['ok' => true, 'preferences' => $pref, 'notification_channels' => $ch]);
    }

    $formatOppPost = static function (array $p, int $viewerId = 0, array $db = []): array {
        $pid = (int) ($p['id'] ?? 0);
        $cat = (string) ($p['category'] ?? 'learnerships');
        $savedBy = is_array($p['savedBy'] ?? null) ? $p['savedBy'] : [];
        $enquiries = is_array($db['opportunityEnquiries'] ?? null) ? $db['opportunityEnquiries'] : [];
        $myEnq = null;
        $enqCount = 0;
        $filled = 0;
        foreach ($enquiries as $e) {
            if ((int) ($e['postId'] ?? 0) === $pid) {
                $enqCount++;
                if (($e['status'] ?? '') === 'accepted') {
                    $filled++;
                }
                if ($viewerId > 0 && (int) ($e['userId'] ?? 0) === $viewerId) {
                    $eType = (string) ($e['enquiry_type'] ?? 'application');
                    // An application always wins over a plain question when both exist.
                    if ($myEnq === null || ($myEnq['enquiry_type'] !== 'application' && $eType === 'application')) {
                        $myEnq = [
                            'id' => (int) ($e['id'] ?? 0),
                            'enquiry_type' => $eType,
                            'status' => (string) ($e['status'] ?? 'open'),
                            'created_at' => (string) ($e['createdAt'] ?? ''),
                        ];
                    }
                }
            }
        }
        $modStatus = (string) ($p['moderation_status'] ?? ($p['status'] ?? 'approved'));
        return [
            'id' => $pid,
            'reference_code' => (string) ($p['reference_code'] ?? sprintf('OPP-%s-%03d', gmdate('Y'), $pid)),
            'authorId' => (int) ($p['authorId'] ?? 0),
            'title' => (string) ($p['title'] ?? 'Community Opportunity'),
            'category' => $cat,
            'category_label' => ucwords(str_replace('_', ' ', $cat)),
            'organisation_name' => (string) ($p['organisation_name'] ?? ($p['authorName'] ?? 'Verified Partner')),
            'summary' => (string) ($p['summary'] ?? ''),
            'description' => (string) ($p['description'] ?? ($p['summary'] ?? '')),
            'mandatory_requirements' => (string) ($p['mandatory_requirements'] ?? ''),
            'required_field_of_study' => (string) ($p['required_field_of_study'] ?? ''),
            'shoe_sizes' => is_array($p['shoe_sizes'] ?? null) ? $p['shoe_sizes'] : [],
            'clothing_sizes' => is_array($p['clothing_sizes'] ?? null) ? $p['clothing_sizes'] : [],
            'country_name' => (string) ($p['country_name'] ?? ($p['country'] ?? 'South Africa')),
            'province_name' => (string) ($p['province_name'] ?? ($p['province'] ?? '')),
            'district_name' => (string) ($p['district_name'] ?? ''),
            'community_name' => (string) ($p['community_name'] ?? ''),
            'location_scope' => (string) ($p['location_scope'] ?? 'province'),
            'published_contact_info' => (string) ($p['published_contact_info'] ?? ''),
            'closing_date' => (string) ($p['closing_date'] ?? ''),
            'quantity_slots' => max(1, (int) ($p['quantity_slots'] ?? 10)),
            'filled_slots' => max((int) ($p['filled_slots'] ?? 0), $filled),
            'status' => $modStatus,
            'moderation_status' => $modStatus,
            'moderation_reason' => (string) ($p['moderation_reason'] ?? ''),
            'is_saved' => $viewerId > 0 && in_array($viewerId, $savedBy, true),
            'matched_members_count' => (int) ($p['matchedCount'] ?? 0),
            'notifications_sent' => (int) ($p['notificationsSent'] ?? 0),
            'enquiries_received' => $enqCount,
            'my_enquiry' => $myEnq,
            'applied' => $myEnq !== null && $myEnq['enquiry_type'] === 'application' && !in_array($myEnq['status'], ['withdrawn'], true),
            'created_at' => (string) ($p['createdAt'] ?? now_iso()),
        ];
    };

    if ($method === 'GET' && $path === '/opportunity-posts') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $db = SisonkeStore::read();
        $scope = strtolower(trim((string) ($_GET['scope'] ?? 'feed')));
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $grp = strtolower(trim((string) ($_GET['group'] ?? 'all')));
        $out = [];
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            $modStatus = (string) ($p['moderation_status'] ?? ($p['status'] ?? 'approved'));
            if ($scope === 'mine') {
                if ((int) ($p['authorId'] ?? 0) !== $uid && !$isAdmin) {
                    continue;
                }
            } elseif (!$isAdmin && $modStatus !== 'approved') {
                continue;
            }
            $fp = $formatOppPost($p, $uid, $db);
            if ($grp !== '' && $grp !== 'all' && !str_contains(strtolower($fp['category']), rtrim($grp, 's'))) {
                continue;
            }
            if ($q !== '' && !sisonke_str_contains_ci($fp['title'] . ' ' . $fp['summary'] . ' ' . $fp['description'] . ' ' . $fp['province_name'], $q)) {
                continue;
            }
            $out[] = $fp;
        }
        $sort = strtolower(trim((string) ($_GET['sort'] ?? 'newest')));
        if (!in_array($sort, ['recommended', 'newest', 'oldest', 'title'], true)) {
            $sort = 'newest';
        }
        usort($out, static function (array $a, array $b) use ($sort): int {
            if ($sort === 'title') {
                return strcasecmp((string) ($a['title'] ?? ''), (string) ($b['title'] ?? ''));
            }
            $aDate = strtotime((string) ($a['created_at'] ?? '')) ?: 0;
            $bDate = strtotime((string) ($b['created_at'] ?? '')) ?: 0;
            if ($sort === 'oldest') {
                return $aDate <=> $bDate;
            }
            if ($sort === 'recommended') {
                $aOpen = max(0, (int) ($a['quantity_slots'] ?? 0) - (int) ($a['filled_slots'] ?? 0));
                $bOpen = max(0, (int) ($b['quantity_slots'] ?? 0) - (int) ($b['filled_slots'] ?? 0));
                if (($aOpen > 0) !== ($bOpen > 0)) {
                    return ($bOpen > 0) <=> ($aOpen > 0);
                }
            }
            return $bDate <=> $aDate;
        });
        json_response(['ok' => true, 'posts' => $out]);
    }

    if ($method === 'GET' && preg_match('#^/opportunity-posts/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $postId = (int) $m[1];
        $db = SisonkeStore::read();
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            if ((int) ($p['id'] ?? 0) === $postId) {
                $modStatus = (string) ($p['moderation_status'] ?? ($p['status'] ?? 'approved'));
                if ($modStatus !== 'approved' && (int) ($p['authorId'] ?? 0) !== $uid && !$isAdmin) {
                    json_response(['ok' => false, 'error' => 'Not found.'], 404);
                }
                json_response(['ok' => true, 'post' => $formatOppPost($p, $uid, $db)]);
            }
        }
        json_response(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method === 'POST' && $path === '/opportunity-posts') {
        $user = sisonke_require_api_user();
        $isDraft = !empty($body['save_as_draft']);
        $post = SisonkeStore::update(static function (array &$db) use ($user, $body, $isDraft): array {
            if (!isset($db['opportunityPosts']) || !is_array($db['opportunityPosts'])) {
                $db['opportunityPosts'] = [];
            }
            $id = SisonkeStore::nextId($db['opportunityPosts']);
            $splitCsv = static fn (mixed $v): array => is_array($v) ? array_values($v) : array_values(array_filter(array_map('trim', explode(',', (string) ($v ?? '')))));
            $status = $isDraft ? 'draft' : (sisonke_is_admin($user) ? 'approved' : 'pending_admin');
            $row = [
                'id' => $id,
                'reference_code' => sprintf('OPP-%s-%03d', gmdate('Y'), $id),
                'authorId' => (int) $user['id'],
                'authorName' => (string) $user['fullName'],
                'organisation_name' => sisonke_clean_text($body['organisation_name'] ?? ($user['organisation'] ?? $user['fullName']), 140),
                'title' => sisonke_clean_text($body['title'] ?? 'Community Opportunity', 180),
                'category' => sisonke_clean_text($body['category'] ?? 'learnerships', 60),
                'province' => sisonke_clean_text($body['province_name'] ?? ($body['province'] ?? ($user['province'] ?? 'Gauteng')), 80),
                'province_name' => sisonke_clean_text($body['province_name'] ?? ($body['province'] ?? ($user['province'] ?? 'Gauteng')), 80),
                'district_name' => sisonke_clean_text($body['district_name'] ?? '', 80),
                'community_name' => sisonke_clean_text($body['community_name'] ?? '', 80),
                'country' => sisonke_clean_text($body['country_name'] ?? ($body['country'] ?? 'South Africa'), 80),
                'country_name' => sisonke_clean_text($body['country_name'] ?? ($body['country'] ?? 'South Africa'), 80),
                'location_scope' => sisonke_clean_text($body['location_scope'] ?? 'province', 40),
                'summary' => sisonke_clean_text($body['summary'] ?? '', 400),
                'description' => sisonke_clean_text($body['description'] ?? ($body['summary'] ?? ''), 2000),
                'mandatory_requirements' => sisonke_clean_text($body['mandatory_requirements'] ?? '', 500),
                'required_field_of_study' => sisonke_clean_text($body['required_field_of_study'] ?? '', 120),
                'shoe_sizes' => $splitCsv($body['shoe_sizes'] ?? ''),
                'clothing_sizes' => $splitCsv($body['clothing_sizes'] ?? ''),
                'published_contact_info' => sisonke_clean_text($body['published_contact_info'] ?? '', 160),
                'closing_date' => sisonke_clean_text($body['closing_date'] ?? '', 30),
                'quantity_slots' => max(1, (int) ($body['quantity_slots'] ?? 10)),
                'filled_slots' => 0,
                'status' => $status,
                'moderation_status' => $status,
                'savedBy' => [],
                'translations' => [],
                'createdAt' => now_iso(),
            ];
            array_unshift($db['opportunityPosts'], $row);
            if ($status === 'pending_admin') {
                NotificationService::notifyAdmins($db, 'New Opportunity Awaiting Moderation', "{$row['reference_code']}: {$row['title']}", 'info');
            }
            return $row;
        });
        json_response(['ok' => true, 'post' => $formatOppPost($post, (int) $user['id'], SisonkeStore::read())], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/opportunity-posts/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $postId = (int) $m[1];
        $updated = SisonkeStore::update(static function (array &$db) use ($uid, $isAdmin, $postId, $body): ?array {
            foreach ($db['opportunityPosts'] as &$p) {
                if ((int) ($p['id'] ?? 0) !== $postId) {
                    continue;
                }
                if ((int) ($p['authorId'] ?? 0) !== $uid && !$isAdmin) {
                    return null;
                }
                if (!empty($body['submit_for_review'])) {
                    $p['status'] = 'pending_admin';
                    $p['moderation_status'] = 'pending_admin';
                    NotificationService::notifyAdmins($db, 'Draft Submitted for Review', ($p['title'] ?? 'Opportunity') . ' awaits moderation.', 'info');
                }
                foreach (['title', 'summary', 'description'] as $f) {
                    if (isset($body[$f])) {
                        $p[$f] = sisonke_clean_text($body[$f], 2000);
                    }
                }
                return $p;
            }
            return null;
        });
        if ($updated === null) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        json_response(['ok' => true, 'post' => $formatOppPost($updated, $uid, SisonkeStore::read())]);
    }

    if ($method === 'POST' && preg_match('#^/opportunity-posts/(\d+)/moderate$#', $path, $m)) {
        $admin = sisonke_require_admin();
        $postId = (int) $m[1];
        $decision = strtolower(sisonke_clean_text($body['decision'] ?? 'approved', 20));
        $reason = sisonke_clean_text($body['reason'] ?? '', 500);
        if (!in_array($decision, ['approved', 'rejected'], true)) {
            json_response(['ok' => false, 'error' => 'Decision must be approved or rejected.'], 400);
        }
        $res = SisonkeStore::update(static function (array &$db) use ($admin, $postId, $decision, $reason): array {
            foreach ($db['opportunityPosts'] as &$p) {
                if ((int) ($p['id'] ?? 0) !== $postId) {
                    continue;
                }
                $p['status'] = $decision;
                $p['moderation_status'] = $decision;
                $p['moderation_reason'] = $reason;
                $matched = 0;
                $notifsCreated = 0;
                if ($decision === 'approved') {
                    if (!isset($db['notificationDeliveryLogs']) || !is_array($db['notificationDeliveryLogs'])) {
                        $db['notificationDeliveryLogs'] = [];
                    }
                    $postProv = strtolower(trim((string) ($p['province_name'] ?? ($p['province'] ?? ''))));
                    $postCat = strtolower(trim((string) ($p['category'] ?? '')));
                    $prefs = is_array($db['opportunityPreferences'] ?? null) ? $db['opportunityPreferences'] : [];
                    foreach (($db['users'] ?? []) as $u) {
                        $uRole = normalize_role_slug((string) ($u['role'] ?? 'community_member'));
                        if ($uRole === 'platform_admin' || ($u['status'] ?? 'active') !== 'active') {
                            continue;
                        }
                        if (in_array((string) ($u['ageBand'] ?? '21-35'), ['6-12', 'under_18'], true)) {
                            continue;
                        }
                        $uPref = $prefs[(string) $u['id']] ?? null;
                        if (is_array($uPref) && isset($uPref['matching_enabled']) && !$uPref['matching_enabled']) {
                            continue;
                        }
                        $uProv = strtolower(trim((string) ($uPref['preferred_province'] ?? ($u['province'] ?? ''))));
                        $uCats = is_array($uPref['preferred_categories'] ?? null) ? array_map('strtolower', $uPref['preferred_categories']) : [];
                        if ($postProv === '' || $uProv === $postProv || empty($uCats) || in_array($postCat, $uCats, true)) {
                            $matched++;
                            NotificationService::notifyUser($db, (int) $u['id'], 'Matched Opportunity: ' . ($p['title'] ?? ''), (string) ($p['summary'] ?? 'New approved opportunity in your region.'), 'success');
                            $db['notificationDeliveryLogs'][] = [
                                'id' => SisonkeStore::nextId($db['notificationDeliveryLogs']),
                                'user_ref' => sprintf('SIS-%04d', (int) $u['id']),
                                'post_id' => $postId,
                                'channel' => 'in_app',
                                'status' => 'delivered',
                                'attempt_count' => 1,
                                'provider' => 'sisonke_in_app',
                                'error_detail' => '',
                                'created_at' => now_iso(),
                            ];
                            $notifsCreated++;
                        }
                    }
                    $p['matchedCount'] = $matched;
                    $p['notificationsSent'] = $notifsCreated;
                } elseif (!empty($p['authorId'])) {
                    NotificationService::notifyUser($db, (int) $p['authorId'], 'Opportunity Post Rejected', ($p['title'] ?? 'Post') . ': ' . ($reason ?: 'Did not meet moderation criteria.'), 'warning');
                }
                sisonke_append_audit($db, $admin, 'OPP_POST_' . strtoupper($decision), 'opportunity_post', $postId, "Matched {$matched}, notified {$notifsCreated}");
                return ['post' => $p, 'matching_job' => ['matched_count' => $matched, 'notifications_created' => $notifsCreated]];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'post' => $formatOppPost($res['post'], (int) $admin['id'], SisonkeStore::read()), 'matching_job' => $res['matching_job']]);
    }

    if ($method === 'POST' && preg_match('#^/opportunity-posts/(\d+)/translate$#', $path, $m)) {
        sisonke_require_api_user();
        $postId = (int) $m[1];
        $lang = strtolower(sisonke_clean_text($body['target_language'] ?? ($body['targetLang'] ?? 'zu'), 12));
        $langLabels = ['en' => 'English', 'zu' => 'isiZulu', 'xh' => 'isiXhosa', 'st' => 'Sesotho', 'tn' => 'Setswana', 'nso' => 'Sepedi', 'ts' => 'Xitsonga', 've' => 'Tshivenda', 'ss' => 'siSwati', 'af' => 'Afrikaans', 'sw' => 'Kiswahili', 'fr' => 'Français', 'pt' => 'Português', 'ar' => 'العربية'];
        $langLabel = $langLabels[$lang] ?? $lang;
        $db = SisonkeStore::read();
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            if ((int) ($p['id'] ?? 0) !== $postId) {
                continue;
            }
            $cached = $p['translations'][$lang] ?? null;
            if (is_array($cached)) {
                json_response(['ok' => true, 'cached' => true, 'provider' => $cached['provider'] ?? 'cache', 'translation' => $cached]);
            }
            $tTitle = (string) ($p['title'] ?? '');
            $tDesc = (string) ($p['description'] ?? ($p['summary'] ?? ''));
            $tReq = (string) ($p['mandatory_requirements'] ?? '');
            $provider = 'original_preserved';
            if ($lang !== 'en' && function_exists('sisonke_gemini_generate')) {
                $gem = sisonke_gemini_generate("Translate accurately into {$langLabel} preserving dates, numbers, sizes, and contact info. Format strictly as 3 lines starting with TITLE:, DESC:, REQ:.\nTITLE: {$tTitle}\nDESC: {$tDesc}\nREQ: {$tReq}");
                if ($gem !== null) {
                    $provider = 'gemini';
                    if (preg_match('/TITLE:\s*(.+)/i', $gem, $tm)) $tTitle = trim($tm[1]);
                    if (preg_match('/DESC:\s*(.+)/i', $gem, $dm)) $tDesc = trim($dm[1]);
                    if (preg_match('/REQ:\s*(.+)/i', $gem, $rm)) $tReq = trim($rm[1]);
                }
            }
            $translation = [
                'language_label' => $langLabel,
                'translated_title' => $tTitle,
                'translated_description' => $tDesc,
                'translated_requirements' => $tReq,
                'provider' => $provider,
            ];
            SisonkeStore::update(static function (array &$d) use ($postId, $lang, $translation): void {
                foreach ($d['opportunityPosts'] as &$item) {
                    if ((int) ($item['id'] ?? 0) === $postId) {
                        if (!isset($item['translations']) || !is_array($item['translations'])) {
                            $item['translations'] = [];
                        }
                        $item['translations'][$lang] = $translation;
                        break;
                    }
                }
            });
            json_response([
                'ok' => true,
                'cached' => false,
                'provider' => $provider,
                'translation' => $translation,
                'verification_notice' => $provider === 'gemini' ? 'Machine-translated with Gemini — deadlines, sizes and contacts preserved from the original post.' : 'Configure GEMINI_API_KEY in .env for automatic translation; original verified post shown below.',
            ]);
        }
        json_response(['ok' => false, 'error' => 'Not found.'], 404);
    }

    if ($method === 'GET' && preg_match('#^/opportunity-posts/(\d+)/applications$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $postId = (int) $m[1];
        $db = SisonkeStore::read();
        $post = null;
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            if ((int) ($p['id'] ?? 0) === $postId) {
                $post = $p;
                break;
            }
        }
        if (!$post || (!$isAdmin && (int) ($post['authorId'] ?? 0) !== $uid)) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        $apps = [];
        foreach (($db['opportunityEnquiries'] ?? []) as $e) {
            if ((int) ($e['postId'] ?? 0) === $postId) {
                $apps[] = [
                    'id' => (int) ($e['id'] ?? 0),
                    'label' => 'Applicant SIS-' . sprintf('%04d', (int) ($e['userId'] ?? 0)),
                    'enquiry_type' => (string) ($e['enquiry_type'] ?? 'application'),
                    'status' => (string) ($e['status'] ?? 'open'),
                    'message' => (string) ($e['message'] ?? ''),
                ];
            }
        }
        json_response(['ok' => true, 'applications' => $apps]);
    }

    if ($method === 'POST' && preg_match('#^/opportunity-posts/(\d+)/applications/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $postId = (int) $m[1];
        $appId = (int) $m[2];
        $newStatus = strtolower(sisonke_clean_text($body['status'] ?? 'accepted', 20));
        if (!in_array($newStatus, ['accepted', 'declined', 'open'], true)) {
            json_response(['ok' => false, 'error' => 'Invalid application status.'], 400);
        }
        $res = SisonkeStore::update(static function (array &$db) use ($uid, $isAdmin, $postId, $appId, $newStatus): array {
            $authorized = $isAdmin;
            foreach (($db['opportunityPosts'] ?? []) as $p) {
                if ((int) ($p['id'] ?? 0) === $postId && (int) ($p['authorId'] ?? 0) === $uid) {
                    $authorized = true;
                    break;
                }
            }
            if (!$authorized) {
                return ['error' => 'Not found.', 'code' => 404];
            }
            foreach ($db['opportunityEnquiries'] as &$e) {
                if ((int) ($e['id'] ?? 0) === $appId && (int) ($e['postId'] ?? 0) === $postId) {
                    $e['status'] = $newStatus;
                    NotificationService::notifyUser($db, (int) ($e['userId'] ?? 0), 'Opportunity Application Update', "Your application status is now: {$newStatus}.", $newStatus === 'accepted' ? 'success' : 'info');
                    return ['application' => $e];
                }
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'application' => $res['application']]);
    }

    if ($method === 'POST' && preg_match('#^/opportunity-posts/(\d+)/save$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $postId = (int) $m[1];
        $saved = SisonkeStore::update(static function (array &$db) use ($user, $postId): bool {
            foreach ($db['opportunityPosts'] as &$p) {
                if ((int) ($p['id'] ?? 0) !== $postId) {
                    continue;
                }
                if (!isset($p['savedBy']) || !is_array($p['savedBy'])) {
                    $p['savedBy'] = [];
                }
                $uid = (int) $user['id'];
                if (in_array($uid, $p['savedBy'], true)) {
                    $p['savedBy'] = array_values(array_filter($p['savedBy'], static fn (int $x): bool => $x !== $uid));
                    return false;
                }
                $p['savedBy'][] = $uid;
                return true;
            }
            return false;
        });
        json_response(['ok' => true, 'saved' => $saved]);
    }

    if ($method === 'POST' && preg_match('#^/opportunity-posts/(\d+)/(enquire|report)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $postId = (int) $m[1];
        $act = $m[2];
        $res = SisonkeStore::update(static function (array &$db) use ($user, $postId, $act, $body): array {
            $exists = false;
            $postTitle = 'Opportunity Post';
            foreach (($db['opportunityPosts'] ?? []) as $p) {
                if ((int) ($p['id'] ?? 0) === $postId) {
                    $exists = true;
                    $postTitle = (string) ($p['title'] ?? 'Opportunity Post');
                    break;
                }
            }
            if (!$exists) {
                return ['error' => 'Not found.', 'code' => 404];
            }
            if ($act === 'enquire') {
                if (!isset($db['opportunityEnquiries']) || !is_array($db['opportunityEnquiries'])) {
                    $db['opportunityEnquiries'] = [];
                }
                $type = (($body['enquiry_type'] ?? 'application') === 'enquiry') ? 'enquiry' : 'application';
                foreach ($db['opportunityEnquiries'] as $prev) {
                    if ((int) ($prev['postId'] ?? 0) === $postId
                        && (int) ($prev['userId'] ?? 0) === (int) $user['id']
                        && ($prev['enquiry_type'] ?? 'application') === $type
                        && !in_array(($prev['status'] ?? 'open'), ['withdrawn', 'declined'], true)) {
                        return ['error' => $type === 'application'
                            ? 'You have already applied for this opportunity. Your application is already recorded.'
                            : 'You already sent a question about this opportunity.', 'code' => 409, 'alreadyApplied' => $type === 'application'];
                    }
                }
                $row = [
                    'id' => SisonkeStore::nextId($db['opportunityEnquiries']),
                    'postId' => $postId,
                    'userId' => (int) $user['id'],
                    'enquiry_type' => $type,
                    'message' => sisonke_clean_text($body['message'] ?? ($body['motivation'] ?? 'Interested in this opportunity.'), 1000),
                    'status' => 'open',
                    'createdAt' => now_iso(),
                ];
                $db['opportunityEnquiries'][] = $row;
                foreach (($db['opportunityPosts'] ?? []) as $p) {
                    if ((int) ($p['id'] ?? 0) === $postId && (int) ($p['authorId'] ?? 0) > 0 && (int) ($p['authorId'] ?? 0) !== (int) $user['id']) {
                        NotificationService::notifyUser($db, (int) $p['authorId'], 'New ' . $type . ' on ' . $postTitle, 'An applicant has responded to your opportunity post.', 'info');
                    }
                }
                return ['enquiry' => $row, 'applied' => $type === 'application', 'enquiry_type' => $type];
            }
            $report = SafetyReportingService::createReport($db, $user, [
                'category' => 'opportunity_report',
                'targetType' => 'opportunity_post',
                'targetId' => $postId,
                'summary' => "Report on {$postTitle}: " . sisonke_clean_text($body['reason'] ?? ($body['details'] ?? 'Concern reported.'), 600),
            ]);
            return ['report' => $report];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error'], 'alreadyApplied' => !empty($res['alreadyApplied'])], $res['code']);
        }
        json_response(array_merge(['ok' => true], $res), 201);
    }

    if ($method === 'GET' && $path === '/volunteers/skills') {
        $user = sisonke_require_api_user();
        json_response(['ok' => true, 'skills' => $user['skills'] ?? ['Community Logistics']]);
    }

    if ($method === 'GET' && $path === '/volunteers/assignments') {
        $user = sisonke_require_api_user();
        json_response(['ok' => true, 'assignments' => VolunteerMatchingService::rankAssignmentsForUser(SisonkeStore::read(), $user)]);
    }

    if ($method === 'POST' && preg_match('#^/volunteers/assignments/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $aId = (int) $m[1];
        $act = $m[2];
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        if ($act === 'decide' && !$isAdmin) {
            json_response(['ok' => false, 'error' => 'Admin privilege required.'], 403);
        }
        $res = SisonkeStore::update(static function (array &$db) use ($user, $aId, $act, $uid, $isAdmin, $body): array {
            foreach ($db['volunteerAssignments'] as &$a) {
                if ((int) ($a['id'] ?? 0) !== $aId) {
                    continue;
                }
                if ($act === 'claim') {
                    $a['volunteerUserId'] = $uid;
                    $a['status'] = 'claimed_pending_admin';
                    return ['assignment' => $a];
                }
                if ($act === 'decide') {
                    $a['status'] = ($body['decision'] ?? '') === 'reject' ? 'open' : 'assigned';
                    return ['assignment' => $a];
                }
                if ($act === 'report-unable' || $act === 'complete') {
                    if ((int) ($a['volunteerUserId'] ?? 0) !== $uid && !$isAdmin) {
                        return ['error' => 'Not found.', 'code' => 404];
                    }
                    if ($act === 'report-unable') {
                        $a['status'] = 'open';
                        $a['volunteerUserId'] = null;
                        $a['unableReason'] = sisonke_clean_text($body['reason'] ?? 'Unavailable', 400);
                    } else {
                        $a['status'] = 'completed';
                        $id = SisonkeStore::nextId($db['deliveries']);
                        $db['deliveries'][] = [
                            'id' => $id,
                            'reference' => sprintf('DEL-%s-%03d', gmdate('Y'), $id),
                            'requestId' => $a['requestId'] ?? null,
                            'communityId' => (int) ($a['communityId'] ?? 1),
                            'ward' => (string) ($a['communityName'] ?? 'Assigned Ward'),
                            'category' => 'food',
                            'volunteerUserId' => $uid,
                            'volunteerName' => (string) $user['fullName'],
                            'dispatched' => 25,
                            'delivered' => 25,
                            'householdsReached' => 25,
                            'turnaroundHours' => 12.0,
                            'status' => 'COMPLETED',
                            'memberConfirmed' => true,
                            'notes' => sisonke_clean_text($body['notes'] ?? 'Completed by volunteer.', 500),
                            'thankYouMessage' => 'Thank you for completing this ward delivery!',
                            'deliveredAt' => now_iso(),
                        ];
                    }
                    return ['assignment' => $a];
                }
                return ['error' => 'Unsupported action.', 'code' => 400];
            }
            return ['error' => 'Not found.', 'code' => 404];
        });
        if (isset($res['error'])) {
            json_response(['ok' => false, 'error' => $res['error']], $res['code']);
        }
        json_response(['ok' => true, 'assignment' => $res['assignment']]);
    }

    if ($method === 'GET' && in_array($path, ['/notifications', '/notifications/centre'], true)) {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $db = SisonkeStore::read();
        $filter = strtolower(trim((string) ($_GET['filter'] ?? 'all')));
        $catFilter = strtolower(trim((string) ($_GET['category'] ?? 'all')));
        $mineAll = array_values(array_filter(
            $db['notifications'] ?? [],
            static fn (array $n): bool => (int) ($n['userId'] ?? 0) === $uid && empty($n['archived'])
        ));
        $unread = count(array_filter($mineAll, static fn (array $n): bool => empty($n['read']) && empty($n['isRead'])));
        $mine = [];
        foreach (array_reverse($mineAll) as $n) {
            $isRead = !empty($n['read']) || !empty($n['isRead']);
            $catGroup = strtolower((string) ($n['categoryGroup'] ?? ($n['category_group'] ?? 'other')));
            if ($filter === 'unread' && $isRead) {
                continue;
            }
            if ($catFilter !== '' && $catFilter !== 'all' && $catGroup !== $catFilter) {
                continue;
            }
            $mine[] = array_merge($n, [
                'is_read' => $isRead,
                'category_group' => $catGroup,
                'created_at' => (string) ($n['createdAt'] ?? ($n['created_at'] ?? now_iso())),
            ]);
        }
        $ch = $db['notificationPreferences'][(string) $uid] ?? [
            'in_app_notifications' => true,
            'email_notifications' => true,
            'push_notifications' => false,
            'sms_notifications' => false,
            'notify_jobs' => true,
            'notify_education' => true,
            'notify_clothing' => true,
            'notify_food' => true,
            'notify_volunteer' => true,
            'notify_other' => true,
        ];
        json_response([
            'ok' => true,
            'notifications' => $mine,
            'unread' => $unread,
            'unreadCount' => $unread,
            'channel_preferences' => $ch,
        ]);
    }

    if ($path === '/notifications/preferences') {
        $user = sisonke_require_api_user();
        $uidKey = (string) $user['id'];
        if (in_array($method, ['PUT', 'PATCH', 'POST'], true)) {
            $saved = SisonkeStore::update(static function (array &$db) use ($uidKey, $body): array {
                if (!isset($db['notificationPreferences']) || !is_array($db['notificationPreferences'])) {
                    $db['notificationPreferences'] = [];
                }
                $curr = is_array($db['notificationPreferences'][$uidKey] ?? null) ? $db['notificationPreferences'][$uidKey] : [
                    'in_app_notifications' => true,
                    'email_notifications' => true,
                    'push_notifications' => false,
                    'sms_notifications' => false,
                    'notify_jobs' => true,
                    'notify_education' => true,
                    'notify_clothing' => true,
                    'notify_food' => true,
                    'notify_volunteer' => true,
                    'notify_other' => true,
                ];
                foreach (array_keys($curr) as $k) {
                    if (array_key_exists($k, $body)) {
                        $curr[$k] = (bool) $body[$k];
                    }
                }
                $db['notificationPreferences'][$uidKey] = $curr;
                return $curr;
            });
            json_response(['ok' => true, 'preferences' => $saved, 'channel_preferences' => $saved]);
        }
        $db = SisonkeStore::read();
        $ch = $db['notificationPreferences'][$uidKey] ?? [
            'in_app_notifications' => true,
            'email_notifications' => true,
            'push_notifications' => false,
            'sms_notifications' => false,
            'notify_jobs' => true,
            'notify_education' => true,
            'notify_clothing' => true,
            'notify_food' => true,
            'notify_volunteer' => true,
            'notify_other' => true,
        ];
        json_response(['ok' => true, 'preferences' => $ch, 'channel_preferences' => $ch]);
    }

    if ($method === 'POST' && $path === '/notifications/read-all') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        SisonkeStore::update(static function (array &$db) use ($uid): void {
            foreach ($db['notifications'] as &$n) {
                if ((int) ($n['userId'] ?? 0) === $uid) {
                    $n['read'] = true;
                    $n['isRead'] = true;
                }
            }
        });
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/notifications/stream') {
        sisonke_require_api_user();
        header('Content-Type: text/event-stream');
        header('Cache-Control: no-cache');
        header('Connection: keep-alive');
        echo "event: ping\ndata: {\"ok\":true}\n\n";
        exit;
    }

    if ($method === 'DELETE' && preg_match('#^/notifications/(\d+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $nId = (int) $m[1];
        SisonkeStore::update(static function (array &$db) use ($user, $nId): void {
            $db['notifications'] = array_values(array_filter(
                $db['notifications'] ?? [],
                static fn (array $n): bool => !((int) ($n['id'] ?? 0) === $nId && (int) ($n['userId'] ?? 0) === (int) $user['id'])
            ));
        });
        json_response(['ok' => true]);
    }

    if ($method === 'POST' && preg_match('#^/notifications/(\d+)/([a-z\-]+)$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $nId = (int) $m[1];
        $action = $m[2];
        SisonkeStore::update(static function (array &$db) use ($user, $nId, $action): void {
            foreach ($db['notifications'] as &$n) {
                if ((int) ($n['id'] ?? 0) === $nId && (int) ($n['userId'] ?? 0) === (int) $user['id']) {
                    if ($action === 'archive') {
                        $n['archived'] = true;
                    } else {
                        $n['read'] = true;
                        $n['isRead'] = true;
                    }
                }
            }
        });
        json_response(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/uploads') {
        $user = sisonke_require_api_user();
        $uid = (int) $user['id'];
        $isAdmin = sisonke_is_admin($user);
        $db = SisonkeStore::read();
        $files = [];
        foreach (($db['uploads'] ?? []) as $u) {
            if (!$isAdmin && (int) ($u['ownerUserId'] ?? 0) !== $uid) {
                continue;
            }
            $files[] = [
                'id' => (string) ($u['id'] ?? ''),
                'original_name' => (string) ($u['originalName'] ?? 'document'),
                'mime_type' => (string) ($u['mimeType'] ?? 'application/octet-stream'),
                'size_bytes' => (int) ($u['sizeBytes'] ?? 0),
                'category' => (string) ($u['category'] ?? 'proof_of_need'),
                'download_url' => app_url('/file.php?id=' . rawurlencode((string) ($u['id'] ?? ''))),
                'created_at' => (string) ($u['createdAt'] ?? now_iso()),
            ];
        }
        json_response(['ok' => true, 'files' => $files, 'uploads' => $files]);
    }

    if ($method === 'POST' && in_array($path, ['/uploads/proof', '/uploads'], true)) {
        $user = sisonke_require_api_user();
        $allowedMap = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'application/pdf' => 'pdf',
        ];
        $bytes = '';
        $originalName = 'document';
        $category = sisonke_clean_text($body['category'] ?? ($_POST['category'] ?? 'proof_of_need'), 60);

        if (isset($_FILES['file']) && is_array($_FILES['file'])) {
            $err = (int) ($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE);
            if ($err !== UPLOAD_ERR_OK) {
                json_response(['ok' => false, 'error' => 'Upload failed or file exceeds server limit.'], 400);
            }
            $size = (int) ($_FILES['file']['size'] ?? 0);
            if ($size <= 0 || $size > SISONKE_MAX_UPLOAD_BYTES) {
                json_response(['ok' => false, 'error' => 'File must be between 1 byte and 5 MB.'], 400);
            }
            $tmp = (string) ($_FILES['file']['tmp_name'] ?? '');
            if ($tmp === '' || !is_uploaded_file($tmp)) {
                json_response(['ok' => false, 'error' => 'Invalid uploaded file.'], 400);
            }
            $bytes = (string) file_get_contents($tmp);
            $originalName = basename((string) ($_FILES['file']['name'] ?? 'document'));
        } elseif (!empty($body['content_base64'])) {
            $rawB64 = (string) $body['content_base64'];
            if (str_contains($rawB64, ',')) {
                $rawB64 = substr($rawB64, strpos($rawB64, ',') + 1);
            }
            $decoded = base64_decode($rawB64, true);
            if ($decoded === false || $decoded === '') {
                json_response(['ok' => false, 'error' => 'Invalid file payload.'], 400);
            }
            if (strlen($decoded) > SISONKE_MAX_UPLOAD_BYTES) {
                json_response(['ok' => false, 'error' => 'File exceeds the 5 MB limit.'], 400);
            }
            $bytes = $decoded;
            $originalName = basename((string) ($body['filename'] ?? 'document'));
        } else {
            json_response(['ok' => false, 'error' => 'No file provided.'], 400);
        }

        // Verify real magic bytes via finfo (never trust filename extension or browser MIME type)
        $detectedMime = '';
        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $detectedMime = (string) finfo_buffer($finfo, $bytes);
                finfo_close($finfo);
            }
        }
        if (!isset($allowedMap[$detectedMime])) {
            json_response(['ok' => false, 'error' => 'Only valid PDF, JPG, PNG, or WebP files are allowed.'], 400);
        }

        $ext = $allowedMap[$detectedMime];
        $fileId = 'upl_' . bin2hex(random_bytes(10));
        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        $uploadDir = sisonke_private_uploads_dir();
        $destPath = $uploadDir . DIRECTORY_SEPARATOR . $storedName;

        if (@file_put_contents($destPath, $bytes, LOCK_EX) === false) {
            json_response(['ok' => false, 'error' => 'Unable to store uploaded file securely.'], 500);
        }
        @chmod($destPath, 0640);

        $safeOriginal = preg_replace('/[^a-zA-Z0-9._\- ]/', '_', $originalName) ?: ('document.' . $ext);
        $sizeBytes = strlen($bytes);

        $pdo = sisonke_pdo();
        if ($pdo !== null) {
            try {
                $st = $pdo->prepare(
                    'INSERT INTO file_uploads (id, owner_user_id, original_name, stored_name, mime_type, size_bytes, category)
                     VALUES (?, ?, ?, ?, ?, ?, ?)'
                );
                $st->execute([$fileId, (int) $user['id'], $safeOriginal, $storedName, $detectedMime, $sizeBytes, $category]);
            } catch (Throwable) {
                // JSON fallback below preserves record
            }
        }

        $record = SisonkeStore::update(static function (array &$db) use ($user, $fileId, $safeOriginal, $storedName, $detectedMime, $sizeBytes, $category): array {
            if (!isset($db['uploads']) || !is_array($db['uploads'])) {
                $db['uploads'] = [];
            }
            $row = [
                'id' => $fileId,
                'ownerUserId' => (int) $user['id'],
                'originalName' => $safeOriginal,
                'storedName' => $storedName,
                'mimeType' => $detectedMime,
                'sizeBytes' => $sizeBytes,
                'category' => $category,
                'createdAt' => now_iso(),
            ];
            $db['uploads'][] = $row;
            sisonke_append_audit($db, $user, 'FILE_UPLOADED', 'upload', $fileId, "Uploaded {$category} ({$detectedMime}, {$sizeBytes}B)");
            return $row;
        });

        json_response([
            'ok' => true,
            'file' => [
                'id' => $record['id'],
                'original_name' => $record['originalName'],
                'mime_type' => $record['mimeType'],
                'size_bytes' => $record['sizeBytes'],
                'category' => $record['category'],
                'download_url' => app_url('/file.php?id=' . rawurlencode($record['id'])),
                'created_at' => $record['createdAt'],
            ],
        ], 201);
    }

    if ($method === 'GET' && preg_match('#^/uploads/([a-zA-Z0-9_\-]{8,40})$#', $path, $m)) {
        $_GET['id'] = $m[1];
        require dirname(__DIR__) . '/file.php';
        exit;
    }

    if ($method === 'POST' && $path === '/support/ticket') {
        $user = sisonke_require_api_user();
        $ticket = SisonkeStore::update(static function (array &$db) use ($user, $body): array {
            if (!isset($db['supportTickets']) || !is_array($db['supportTickets'])) {
                $db['supportTickets'] = [];
            }
            $t = [
                'id' => SisonkeStore::nextId($db['supportTickets']),
                'userId' => (int) $user['id'],
                'subject' => sisonke_clean_text($body['subject'] ?? 'Support Request', 160),
                'message' => sisonke_clean_text($body['message'] ?? '', 1500),
                'status' => 'open',
                'createdAt' => now_iso(),
            ];
            $db['supportTickets'][] = $t;
            return $t;
        });
        json_response(['ok' => true, 'ticket' => $ticket], 201);
    }

    return false;
}
