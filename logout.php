<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Logout Handler
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/helpers.php';

sisonke_logout_current_user();
sisonke_redirect('/login.php');
