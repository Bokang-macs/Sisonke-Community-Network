<?php
declare(strict_types=1);

/**
 * Compatibility route for /actors/volunteer.php
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/helpers.php';

$user = sisonke_current_user();
if (!$user) {
    sisonke_redirect('/login.php?next=/actors/volunteers/pages/dashboard.php');
}
requireRole('VOLUNTEER');
sisonke_redirect('/actors/volunteers/pages/dashboard.php');
