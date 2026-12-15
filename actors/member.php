<?php
declare(strict_types=1);

/**
 * Compatibility route for /actors/member.php (singular URL)
 * Routes cleanly to the Member portal dashboard (or login page if signed out).
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/helpers.php';

$user = sisonke_current_user();
if (!$user) {
    sisonke_redirect('/login.php?next=/actors/members/pages/dashboard.php');
}
requireRole('MEMBER');
sisonke_redirect('/actors/members/pages/dashboard.php');
