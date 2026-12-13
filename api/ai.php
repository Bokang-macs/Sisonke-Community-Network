<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Grounded Assistance & Moderation API Endpoints
 */

/**
 * Optional server-side Gemini REST call using GEMINI_API_KEY from .env.
 * Returns null cleanly when unset or unreachable so deterministic grounded logic handles the response.
 */
function sisonke_gemini_generate(string $prompt): ?string
{
    $apiKey = env_val('GEMINI_API_KEY');
    if ($apiKey === '' || !function_exists('curl_init')) {
        return null;
    }
    $modelsRaw = env_val('GEMINI_MODELS', env_val('GEMINI_MODEL', 'gemini-2.5-flash,gemini-2.5-flash-lite'));
    $models = array_values(array_filter(array_map('trim', explode(',', $modelsRaw))));
    $model = $models[0] ?? 'gemini-2.5-flash';
    if (!preg_match('/^[a-zA-Z0-9\.\-]+$/', $model)) {
        $model = 'gemini-2.5-flash';
    }
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($apiKey);
    $payload = json_encode([
        'contents' => [['parts' => [['text' => $prompt]]]],
        'generationConfig' => ['temperature' => 0.2, 'maxOutputTokens' => 600],
    ]);
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_CONNECTTIMEOUT => 3,
    ]);
    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($resp === false || $code < 200 || $code >= 300) {
        return null;
    }
    $decoded = json_decode($resp, true);
    $text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? null;
    return is_string($text) && trim($text) !== '' ? trim($text) : null;
}

function sisonke_log_ai_usage(array $user, string $feature, string $source): void
{
    try {
        SisonkeStore::update(static function (array &$db) use ($user, $feature, $source): void {
            if (!isset($db['aiUsageLogs']) || !is_array($db['aiUsageLogs'])) {
                $db['aiUsageLogs'] = [];
            }
            $db['aiUsageLogs'][] = [
                'id' => SisonkeStore::nextId($db['aiUsageLogs']),
                'userId' => (int) ($user['id'] ?? 0),
                'feature' => $feature,
                'source' => $source,
                'createdAt' => now_iso(),
            ];
            if (count($db['aiUsageLogs']) > 500) {
                $db['aiUsageLogs'] = array_slice($db['aiUsageLogs'], -500);
            }
        });
    } catch (Throwable) {
        // Never fail an API request solely due to telemetry log write error
    }
}

function api_handle_ai(string $method, string $path, array $body): bool
{
    if ($method === 'GET' && $path === '/ai/status') {
        $modelsRaw = env_val('GEMINI_MODELS', env_val('GEMINI_MODEL', 'sisonke-grounded-v2'));
        $models = array_values(array_filter(array_map('trim', explode(',', $modelsRaw))));
        json_response([
            'ok' => true,
            'enabled' => true,
            'geminiConfigured' => env_val('GEMINI_API_KEY') !== '',
            'model' => $models[0] ?? 'sisonke-grounded-v2',
        ]);
    }

    if (in_array($method, ['GET', 'POST'], true) && $path === '/ai/safety/rank') {
        $admin = sisonke_require_admin();
        $db = SisonkeStore::read();
        $reports = is_array($db['safetyReports'] ?? null) ? $db['safetyReports'] : [];
        $ranked = [];
        foreach ($reports as $r) {
            $status = strtolower((string) ($r['status'] ?? 'open'));
            if (in_array($status, ['resolved', 'closed', 'dismissed'], true)) {
                continue;
            }
            $score = 20;
            $reasons = [];
            $text = strtolower((string) (($r['category'] ?? '') . ' ' . ($r['summary'] ?? '') . ' ' . ($r['description'] ?? '')));
            if (!empty($r['immediateDanger'])) {
                $score += 45;
                $reasons[] = 'Immediate danger flagged';
            }
            if (!empty($r['isOngoing'])) {
                $score += 18;
                $reasons[] = 'Ongoing incident';
            }
            if (preg_match('/\b(child|minor|abuse|assault|violence|threat|weapon|traffick|abduct)\b/', $text)) {
                $score += 30;
                $reasons[] = 'Safeguarding / minor risk keywords detected';
            }
            if (preg_match('/\b(fee|scam|fraud|bribe|extort|r\d+|bank|pin|otp|password)\b/', $text)) {
                $score += 20;
                $reasons[] = 'Zero-fee or fraud indicator';
            }
            $createdTs = strtotime((string) ($r['createdAt'] ?? 'now')) ?: time();
            $ageHours = max(0, (int) floor((time() - $createdTs) / 3600));
            if ($ageHours >= 24) {
                $score += min(15, (int) floor($ageHours / 24) * 3);
                $reasons[] = "Waiting {$ageHours}h in queue";
            }
            $score = min(100, $score);
            $severity = $score >= 75 ? 'critical' : ($score >= 55 ? 'high' : ($score >= 35 ? 'medium' : 'low'));
            $ranked[] = [
                'id' => (int) ($r['id'] ?? 0),
                'reference_number' => (string) ($r['reference'] ?? sprintf('SAF-%d', (int) ($r['id'] ?? 0))),
                'category' => (string) ($r['category'] ?? 'safety_concern'),
                'status' => $status,
                'risk_score' => $score,
                'severity' => $severity,
                'rationale' => !empty($reasons) ? implode(' · ', $reasons) : 'Standard triage review required.',
                'created_at' => (string) ($r['createdAt'] ?? now_iso()),
            ];
        }
        usort($ranked, static fn (array $a, array $b): int => $b['risk_score'] <=> $a['risk_score']);
        sisonke_log_ai_usage($admin, 'safety_rank', 'deterministic');
        json_response([
            'ok' => true,
            'source' => 'deterministic',
            'note' => 'Advisory priority ranking computed from real open safety reports (severity, minor protection, fee-scam signals, and queue age). Platform Admin makes all final decisions.',
            'ranked' => $ranked,
            'total_open' => count($ranked),
        ]);
    }

    if ($method === 'POST' && $path === '/ai/assistant') {
        $user = sisonke_require_api_user();
        $prompt = sisonke_clean_text($body['question'] ?? ($body['prompt'] ?? ($body['message'] ?? '')), 1500);
        if ($prompt === '') {
            json_response(['ok' => false, 'error' => 'Please enter a question for Ask Sisonke.'], 400);
        }
        $db = SisonkeStore::read();
        $matched = MatchingService::search($db, $prompt);
        $topTitles = array_map(
            static fn (array $r): string => ($r['title'] ?? 'Match') . ' (' . ($r['matchScore'] ?? 0) . '%)',
            array_slice($matched['results'], 0, 3)
        );
        $source = 'deterministic';
        $geminiReply = sisonke_gemini_generate(
            "You are the grounded Sisonke Community Network helper. Answer concisely in plain English using only these live facts: "
            . count($db['communities'] ?? []) . " active wards, "
            . count($db['requests'] ?? []) . " relief requests, "
            . count($db['schemes'] ?? []) . " verified public schemes (always 100% free — never pay an upfront fee). "
            . "Top matched items: " . implode('; ', $topTitles) . ". "
            . "User question: " . $prompt
        );
        if ($geminiReply !== null) {
            $answer = $geminiReply;
            $source = 'gemini';
        } else {
            $lower = strtolower($prompt);
            if (preg_match('/\b(sassa|grant|nsfas|scheme)\b/', $lower)) {
                $answer = "All verified grants (SASSA SRD R370, Child Support, NSFAS, YES4Youth, NYDA, and Municipal Indigent support) are 100% free to apply for. Open Schemes & Eligibility to check your criteria and save checklists offline.";
            } elseif (preg_match('/\b(water|food|uniform|boys|clothing)\b/', $lower)) {
                $answer = 'Top verified community matches right now: ' . implode(' · ', $topTitles) . '. Every listed ward undergoes Admin Stage 1 verification and POPIA non-PII aggregation.';
            } elseif (preg_match('/\b(scam|fee|safety|fraud)\b/', $lower)) {
                $answer = "Remember Sisonke's zero-fee rule: no genuine grant, bursary, or aid distribution ever charges an upfront fee. Report suspicious requests immediately under Safety & Safeguarding.";
            } else {
                $answer = 'Sisonke currently tracks ' . count($db['communities'] ?? []) . ' active community hubs, ' . count($db['requests'] ?? []) . ' relief requests, and ' . count($db['schemes'] ?? []) . ' verified schemes. Top matches: ' . implode(', ', $topTitles) . '.';
            }
        }
        sisonke_log_ai_usage($user, 'assistant', $source);
        json_response(['ok' => true, 'source' => $source, 'answer' => $answer, 'suggestions' => $topTitles]);
    }

    if ($path === '/ai/search') {
        $user = sisonke_require_api_user();
        $q = (string) ($body['query'] ?? ($body['q'] ?? ($_GET['q'] ?? '')));
        $db = SisonkeStore::read();
        $search = MatchingService::search($db, $q);
        $opps = [];
        $qLower = strtolower(trim($q));
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            $st = strtolower((string) ($p['moderation_status'] ?? ($p['status'] ?? 'approved')));
            if ($st !== 'approved') {
                continue;
            }
            $hay = strtolower(($p['title'] ?? '') . ' ' . ($p['summary'] ?? '') . ' ' . ($p['category'] ?? '') . ' ' . ($p['province'] ?? ''));
            if ($qLower === '' || str_contains($hay, $qLower) || !empty($search['tokens']) && count(array_filter($search['tokens'], static fn (string $t): bool => str_contains($hay, $t))) > 0) {
                $opps[] = array_merge($p, [
                    'category_label' => ucwords(str_replace('_', ' ', (string) ($p['category'] ?? 'learnership'))),
                    'organisation_name' => (string) ($p['organisation_name'] ?? ($p['authorName'] ?? 'Verified Partner')),
                    'country_name' => (string) ($p['country_name'] ?? ($p['country'] ?? 'South Africa')),
                    'province_name' => (string) ($p['province_name'] ?? ($p['province'] ?? '')),
                    'filled_slots' => (int) ($p['filled_slots'] ?? 0),
                    'quantity_slots' => (int) ($p['quantity_slots'] ?? 10),
                ]);
            }
        }
        sisonke_log_ai_usage($user, 'search', 'deterministic');
        json_response(array_merge(['ok' => true], $search, [
            'interpreted_query' => ['intent_summary' => "Matched {$q} across verified wards, relief requests, and approved opportunity posts."],
            'results' => array_merge($search['results'], ['opportunities' => $opps]),
        ]));
    }

    if ($path === '/ai/opportunities/assist') {
        $user = sisonke_require_api_user();
        $rough = sisonke_clean_text($body['description_input'] ?? ($body['text'] ?? ''), 1500);
        $lower = strtolower($rough);
        $cat = 'other_community_support';
        if (str_contains($lower, 'uniform') || str_contains($lower, 'shoe')) $cat = 'school_uniforms';
        elseif (str_contains($lower, 'cloth') || str_contains($lower, 'jacket')) $cat = 'clothing_shoes';
        elseif (str_contains($lower, 'food') || str_contains($lower, 'parcel')) $cat = 'food_assistance';
        elseif (str_contains($lower, 'intern')) $cat = 'internships';
        elseif (str_contains($lower, 'learnership')) $cat = 'learnerships';
        elseif (str_contains($lower, 'bursar') || str_contains($lower, 'scholar')) $cat = 'bursaries_scholarships';
        elseif (str_contains($lower, 'job') || str_contains($lower, 'work')) $cat = 'permanent_jobs';
        elseif (str_contains($lower, 'volunteer')) $cat = 'volunteer_opportunities';
        preg_match('/\b(\d+)\b/', $rough, $qm);
        $slots = isset($qm[1]) ? max(1, min(1000, (int) $qm[1])) : 10;
        $missing = [];
        if (!str_contains($lower, 'close') && !str_contains($lower, 'deadline')) $missing[] = 'Closing date';
        if (!str_contains($lower, 'size') && ($cat === 'school_uniforms' || $cat === 'clothing_shoes')) $missing[] = 'Specific clothing/shoe sizes';
        if (!str_contains($lower, '@') && !preg_match('/\d{3}[\s\-]?\d{3}/', $rough)) $missing[] = 'Verified contact email or hub pickup instructions';
        sisonke_log_ai_usage($user, 'opportunities_assist', 'deterministic');
        json_response([
            'ok' => true,
            'suggestion' => [
                'title' => sisonke_clean_text(ucfirst(substr($rough, 0, 80)), 80),
                'category' => $cat,
                'summary' => sisonke_clean_text($rough, 180),
                'description' => $rough,
                'quantity_slots' => $slots,
                'country_name' => 'South Africa',
                'target_audience' => str_contains($lower, 'boy') ? 'Boys / Youth' : (str_contains($lower, 'girl') ? 'Girls / Youth' : 'Verified community households'),
                'missing_information_warnings' => $missing,
                'improvement_recommendations' => ['Confirm zero-fee eligibility clearly.', 'Add pickup location and operating hours before submitting for Admin moderation.'],
            ],
        ]);
    }

    if (preg_match('#^/ai/opportunities/(\d+)/semantic-match$#', $path, $m)) {
        $user = sisonke_require_api_user();
        $postId = (int) $m[1];
        $db = SisonkeStore::read();
        $post = null;
        foreach (($db['opportunityPosts'] ?? []) as $p) {
            if ((int) ($p['id'] ?? 0) === $postId) {
                $post = $p;
                break;
            }
        }
        if (!$post) {
            json_response(['ok' => false, 'error' => 'Not found.'], 404);
        }
        $pref = $db['opportunityPreferences'][(string) $user['id']] ?? [];
        $score = 45;
        $satisfied = ['Verified community account active'];
        $missing = [];
        $uProv = strtolower(trim((string) ($pref['preferred_province'] ?? ($user['province'] ?? ''))));
        $pProv = strtolower(trim((string) ($post['province_name'] ?? ($post['province'] ?? ''))));
        if ($pProv === '' || $uProv === $pProv) {
            $score += 25;
            $satisfied[] = 'Province / location matches';
        } else {
            $missing[] = 'Location differs from your profile province';
        }
        $pCat = strtolower((string) ($post['category'] ?? ''));
        $uCats = is_array($pref['preferred_categories'] ?? null) ? array_map('strtolower', $pref['preferred_categories']) : [];
        if (empty($uCats) || in_array($pCat, $uCats, true)) {
            $score += 20;
            $satisfied[] = 'Category aligns with your preferences';
        } else {
            $missing[] = 'Category not currently selected in Opportunity Preferences';
        }
        $score = min(98, $score);
        $tier = $score >= 80 ? 'strong' : ($score >= 60 ? 'good' : 'possible');
        json_response([
            'ok' => true,
            'match_analysis' => [
                'combined_score' => $score,
                'tier' => $tier,
                'mandatory_eligibility_passed' => $score >= 60,
                'reasons' => $satisfied,
                'conditions_satisfied' => $satisfied,
                'missing_requirements' => $missing,
                'potential_concerns' => [],
                'recommended_next_action' => $score >= 60 ? 'Submit an application or enquiry inside this modal.' : 'Update your Opportunity Preferences or confirm location eligibility before applying.',
                'disclaimer' => 'Advisory match score only — final selection is managed by the verified provider and Admin oversight.',
            ],
        ]);
    }

    if ($method === 'POST' && in_array($path, ['/ai/safety/scan', '/ai/moderation/analyze'], true)) {
        $user = sisonke_require_api_user();
        $text = (string) ($body['text'] ?? ($body['description'] ?? ''));
        $postId = (int) ($body['post_id'] ?? 0);
        if ($text === '' && $postId > 0) {
            foreach ((SisonkeStore::read()['opportunityPosts'] ?? []) as $p) {
                if ((int) ($p['id'] ?? 0) === $postId) {
                    $text = trim(($p['title'] ?? '') . ' ' . ($p['summary'] ?? '') . ' ' . ($p['description'] ?? ''));
                    break;
                }
            }
        }
        $scan = FraudDetectionService::analyzeText($text);
        $riskScore = (int) ($scan['riskScore'] ?? 10);
        $riskClass = $riskScore >= 70 ? 'high_risk' : ($riskScore >= 35 ? 'suspicious' : 'low_risk');
        sisonke_log_ai_usage($user, 'moderation_scan', 'deterministic');
        json_response(array_merge(['ok' => true], $scan, [
            'analysis' => [
                'outcome' => $riskScore >= 35 ? 'manual_review_required' : 'looks_safe',
                'risk_classification' => $riskClass,
                'risk_score' => $riskScore,
                'recommended_human_action' => $riskScore >= 70 ? 'Hold post and request proof from issuer' : ($riskScore >= 35 ? 'Verify contact details and zero-fee compliance' : 'Safe to approve after standard review'),
                'summary' => (string) ($scan['summary'] ?? 'Pre-moderation zero-fee and safety scan completed.'),
                'missing_fields' => strlen($text) < 25 ? ['Detailed description & closing date'] : [],
                'contradictions' => [],
                'safety_flags' => $scan['flags'] ?? [],
            ],
        ]));
    }

    if ($method === 'POST' && $path === '/ai/translate') {
        $user = sisonke_require_api_user();
        $text = sisonke_clean_text($body['text'] ?? '', 2500);
        $lang = sisonke_clean_text($body['targetLang'] ?? ($body['target_language'] ?? 'zu'), 12);
        $langLabels = ['en' => 'English', 'zu' => 'isiZulu', 'xh' => 'isiXhosa', 'st' => 'Sesotho', 'tn' => 'Setswana', 'nso' => 'Sepedi', 'ts' => 'Xitsonga', 've' => 'Tshivenda', 'ss' => 'siSwati', 'af' => 'Afrikaans', 'sw' => 'Kiswahili', 'fr' => 'Français', 'pt' => 'Português', 'ar' => 'العربية'];
        $langName = $langLabels[$lang] ?? $lang;
        $translated = $text;
        $provider = 'original_preserved';
        if ($lang !== 'en' && $text !== '') {
            $gem = sisonke_gemini_generate("Translate the following community aid message accurately into {$langName}, preserving numbers, dates, sizes, and contact details unchanged:\n\n{$text}");
            if ($gem !== null) {
                $translated = $gem;
                $provider = 'gemini';
            }
        }
        sisonke_log_ai_usage($user, 'translate', $provider);
        json_response(['ok' => true, 'translatedText' => $translated, 'targetLang' => $lang, 'languageLabel' => $langName, 'provider' => $provider]);
    }

    if ($path === '/ai/admin/draft-notice') {
        $admin = sisonke_require_admin();
        $kind = sisonke_clean_text($body['kind'] ?? 'investigation_notice', 60);
        $ctx = sisonke_clean_text($body['context'] ?? 'Under administrative review.', 1200);
        $subjectMap = [
            'investigation_notice' => 'Official Review Notice — Action Required',
            'suspension_notice' => 'Account Suspension Notice — Review & Appeal Rights',
            'outcome_notice' => 'Investigation Outcome Summary',
        ];
        $title = $subjectMap[$kind] ?? 'Official Platform Notice';
        $draft = "{$title}\n\nDear Community Member,\n\nWe are writing regarding the following matter logged on Sisonke Community Network:\n{$ctx}\n\nUnder our POPIA & safeguarding policy, please reply inside your portal workspace within 48 hours if you wish to provide clarification or submit an appeal. All Sisonke services remain 100% free — never send money or ID photos to third parties.\n\nRegards,\nSisonke National Oversight Desk";
        $source = 'deterministic';
        $gemDraft = sisonke_gemini_generate("Draft a calm, respectful, POPIA-compliant {$title} email for a South African community aid platform. Context (do not invent PII): {$ctx}. End with appeal/reply instructions.");
        if ($gemDraft !== null) {
            $draft = $gemDraft;
            $source = 'gemini';
        }
        sisonke_log_ai_usage($admin, 'draft_notice', $source);
        json_response(['ok' => true, 'source' => $source, 'draft' => $draft]);
    }

    if (in_array($path, ['/ai/admin/forecast', '/ai/admin/intelligence', '/ai/admin/report', '/ai/admin/usage'], true)) {
        $admin = sisonke_require_admin();
        $db = SisonkeStore::read();
        $comms = is_array($db['communities'] ?? null) ? $db['communities'] : [];
        $reqs = is_array($db['requests'] ?? null) ? $db['requests'] : [];
        $delivs = is_array($db['deliveries'] ?? null) ? $db['deliveries'] : [];
        $catTotals = [];
        foreach ($reqs as $r) {
            $c = normalize_category_slug((string) ($r['category'] ?? 'food'));
            $catTotals[$c] = ($catTotals[$c] ?? 0) + (int) ($r['targetQuantity'] ?? 0);
        }
        arsort($catTotals);
        $topCats = [];
        foreach (array_slice($catTotals, 0, 3, true) as $k => $v) {
            $topCats[] = sisonke_category_label($k) . " ({$v} units)";
        }
        usort($comms, static fn (array $a, array $b): int => ((int) ($b['urgencyScore'] ?? 0)) <=> ((int) ($a['urgencyScore'] ?? 0)));
        $topWards = array_map(static fn (array $c): string => ($c['name'] ?? 'Ward') . ' (score ' . ($c['urgencyScore'] ?? 0) . ')', array_slice($comms, 0, 3));
        $avgTurn = 0.0;
        if (count($delivs) > 0) {
            $avgTurn = round(array_sum(array_map(static fn (array $d): float => (float) ($d['turnaroundHours'] ?? 12.0), $delivs)) / count($delivs), 1);
        }
        $summary = 'Live demand forecast — Top wards: ' . implode(', ', $topWards) . '. Highest demand categories: ' . implode(', ', $topCats) . '. Average delivery turnaround: ' . $avgTurn . 'h.';
        sisonke_log_ai_usage($admin, ltrim(str_replace('/', '_', $path), '_'), 'deterministic');
        json_response([
            'ok' => true,
            'source' => 'deterministic',
            'summary' => $summary,
            'totalCommunities' => count($comms),
            'totalRequests' => count($reqs),
            'totalDeliveries' => count($delivs),
            'avgTurnaroundHours' => $avgTurn,
            'topWards' => $topWards,
            'topCategories' => $topCats,
            'usage' => ['requestsToday' => count($db['aiUsageLogs'] ?? []), 'dailyCap' => 500],
        ]);
    }

    if ($path === '/ai/admin/logs/prune') {
        $admin = sisonke_require_admin();
        $pruned = SisonkeStore::update(static function (array &$db) use ($admin): int {
            $existing = is_array($db['aiUsageLogs'] ?? null) ? $db['aiUsageLogs'] : [];
            $keep = array_slice($existing, -50);
            $removed = count($existing) - count($keep);
            $db['aiUsageLogs'] = $keep;
            if ($removed > 0) {
                sisonke_append_audit($db, $admin, 'AI_LOGS_PRUNED', 'ai', null, "Pruned {$removed} older AI log entries.");
            }
            return $removed;
        });
        json_response(['ok' => true, 'pruned' => $pruned]);
    }

    if ($method === 'POST' && $path === '/ai/volunteer/assist') {
        sisonke_require_api_user();
        json_response(['ok' => true, 'advice' => 'Check pickup coordinates at the verified hub, confirm parcel counts before departure, and record household receipt on arrival.']);
    }

    return false;
}
