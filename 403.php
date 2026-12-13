<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — HTTP 403 Forbidden (Strict Actor Isolation)
 * Reveals zero confidential details about the requested page.
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/i18n.php';

http_response_code(403);
$user = sisonke_current_user();
$returnHref = app_url('/login.php');
$returnLabel = t('go_login', 'Go to Sign In');
if ($user) {
    $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    $returnHref = app_url(match ($role) {
        'platform_admin' => '/admin/pages/dashboard.php',
        'donor' => '/actors/donators/pages/dashboard.php',
        'volunteer' => '/actors/volunteers/pages/dashboard.php',
        default => '/actors/members/pages/dashboard.php',
    });
    $returnLabel = t('return_dashboard', 'Return to My Dashboard');
}
$cssHref = h(safe_url(asset_url('css/styles.css')));
$logoSrc = h(safe_url(asset_url('assets/images/logo.png')));
$safeReturn = h(safe_url($returnHref));
?>
<!DOCTYPE html>
<html lang="<?= h(sisonke_current_lang()) ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= h(t('forbidden_title', 'Access Denied (403)')) ?> — Sisonke Community Network</title>
  <link rel="stylesheet" href="<?= $cssHref ?>">
  <style>
    body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#dfeaec;}
    .box{max-width:480px;width:100%;background:#fff;border-radius:18px;padding:34px;text-align:center;box-shadow:0 20px 50px rgba(27,43,40,.14);border:1px solid rgba(27,43,40,.1);}
    .box img{width:52px;height:52px;border-radius:12px;margin-bottom:14px;object-fit:contain;}
    .code{display:inline-block;padding:4px 12px;border-radius:999px;background:#fde8e8;color:#b42318;font-weight:800;font-size:.82rem;margin-bottom:10px;}
    h1{font-size:1.5rem;color:#1b2b28;margin:0 0 10px;}
    p{color:#4b605c;font-size:.96rem;line-height:1.55;margin:0 0 22px;}
    .btn{display:inline-block;padding:11px 20px;border-radius:10px;background:#2b4743;color:#fff;text-decoration:none;font-weight:700;}
    .btn:hover{background:#213835;}
  </style>
</head>
<body>
  <main class="box" role="alert">
    <img src="<?= $logoSrc ?>" alt="Sisonke Logo">
    <div class="code">HTTP 403 &middot; FORBIDDEN</div>
    <h1><?= h(t('forbidden_title', 'Access Denied (403)')) ?></h1>
    <p><?= h(t('forbidden_msg', 'You do not have permission to access this resource. Please return to your authorized dashboard.')) ?></p>
    <a class="btn" href="<?= $safeReturn ?>"><?= h($returnLabel) ?></a>
  </main>
</body>
</html>
