<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Server-Rendered Sign In Page
 * Hardened: CSRF check, brute-force lockout (5/15min), timing-safe dummy password_verify,
 * session fixation protection, password_needs_rehash, and gated demo hints.
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/helpers.php';

sisonke_start_session();

$existing = sisonke_current_user();
if ($existing) {
    $role = normalize_role_slug((string) ($existing['role'] ?? 'community_member'));
    sisonke_redirect(SISONKE_ROLES[$role]['portal'] ?? '/');
}

$error = '';
if (!empty($_SESSION['sisonke_timed_out'])) {
    unset($_SESSION['sisonke_timed_out']);
    $error = 'Your session expired after 30 minutes of inactivity. Please sign in again.';
}

if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'POST') {
    if (!sisonke_verify_csrf((string) ($_POST['csrf_token'] ?? ''))) {
        http_response_code(403);
        $error = 'Security token expired or missing. Please try again.';
    } else {
        $email = strtolower(trim((string) ($_POST['email'] ?? '')));
        $password = (string) ($_POST['password'] ?? '');
        $ip = sisonke_client_ip();
        $pdo = sisonke_pdo();
        $db = SisonkeStore::read();

        if (sisonke_login_too_many_attempts($pdo, $db, $email, $ip)) {
            http_response_code(429);
            $error = 'Too many failed sign-in attempts. Please wait 15 minutes and try again.';
        } else {
            $found = sisonke_find_user_by_email($db, $email);
            if (!$found) {
                sisonke_dummy_password_verify($password);
                SisonkeStore::update(static function (array &$d) use ($pdo, $email, $ip): void {
                    sisonke_login_record_failure($pdo, $d, $email, $ip);
                });
                $error = 'Invalid email or password.';
            } elseif (!sisonke_verify_password($password, (string) ($found['passwordHash'] ?? ''))) {
                SisonkeStore::update(static function (array &$d) use ($pdo, $email, $ip): void {
                    sisonke_login_record_failure($pdo, $d, $email, $ip);
                });
                $error = 'Invalid email or password.';
            } elseif (($found['status'] ?? 'active') === 'suspended') {
                $error = 'Account suspended. Please contact administrator oversight.';
            } else {
                $needsRehash = sisonke_password_needs_rehash((string) ($found['passwordHash'] ?? ''));
                SisonkeStore::update(static function (array &$d) use ($pdo, $found, $email, $password, $needsRehash): void {
                    sisonke_login_clear_attempts($pdo, $d, $email);
                    if ($needsRehash) {
                        foreach ($d['users'] as &$u) {
                            if ((int) ($u['id'] ?? 0) === (int) ($found['id'] ?? 0)) {
                                $u['passwordHash'] = sisonke_hash_password($password);
                                break;
                            }
                        }
                    }
                    sisonke_append_audit($d, $found, 'USER_LOGIN', 'auth', $found['id'] ?? null, 'Signed in via login form.');
                });

                sisonke_login_user_record($found);
                $role = normalize_role_slug((string) ($found['role'] ?? 'community_member'));
                $next = (string) ($_GET['next'] ?? '');
                if ($next !== '' && str_starts_with($next, '/') && !str_starts_with($next, '//')) {
                    sisonke_redirect($next);
                }
                sisonke_redirect(SISONKE_ROLES[$role]['portal'] ?? '/');
            }
        }
    }
}

$csrf = h(sisonke_csrf_token());
$cssHref = h(safe_url(asset_url('css/styles.css')));
$logoSrc = h(safe_url(asset_url('assets/images/logo.png')));
$homeHref = h(safe_url(app_url('/')));
$regHref = h(safe_url(app_url('/register.php')));
$showDemoHint = env_bool('DEMO_MODE', true);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign In — Sisonke Community Network</title>
  <link rel="stylesheet" href="<?= $cssHref ?>">
  <style>
    body{display:flex;align-items:center;justify-content:center;padding:24px;background:#dfeaec;}
    .auth-box{width:100%;max-width:440px;background:#fff;border-radius:18px;padding:30px;box-shadow:0 20px 50px rgba(27,43,40,.14);border:1px solid rgba(27,43,40,.08);}
    .auth-head{display:flex;align-items:center;gap:12px;margin-bottom:18px;}
    .auth-head img{width:44px;height:44px;border-radius:10px;object-fit:contain;}
    .field{margin-bottom:14px;}
    .field label{display:block;font-size:.86rem;font-weight:600;color:#2b4743;margin-bottom:5px;}
    .field input{width:100%;padding:11px 12px;border:1px solid rgba(27,43,40,.2);border-radius:10px;font-size:.95rem;}
    .btn{width:100%;padding:12px;border:none;border-radius:10px;background:#2b4743;color:#fff;font-weight:700;font-size:.96rem;cursor:pointer;}
    .btn:hover{background:#213835;}
    .err{background:#fde8e8;color:#b42318;padding:10px 12px;border-radius:10px;font-size:.88rem;margin-bottom:14px;}
    .hint{margin-top:16px;padding:12px;background:#f2f6f7;border-radius:10px;font-size:.8rem;color:#5c706c;}
    .links{display:flex;justify-content:space-between;margin-top:14px;font-size:.86rem;}
    .links a{color:#2b4743;font-weight:600;text-decoration:none;}
  </style>
</head>
<body>
  <main class="auth-box">
    <div class="auth-head">
      <img src="<?= $logoSrc ?>" alt="Sisonke Logo">
      <div>
        <h1 style="font-size:1.3rem;color:#1b2b28;">Sign In</h1>
        <div style="font-size:.82rem;color:#5c706c;">Sisonke Community Network</div>
      </div>
    </div>
    <?php if ($error !== ''): ?>
      <div class="err"><?= h($error) ?></div>
    <?php endif; ?>
    <form method="post" autocomplete="on">
      <input type="hidden" name="csrf_token" value="<?= $csrf ?>">
      <div class="field">
        <label for="email">Email Address</label>
        <input id="email" name="email" type="email" required placeholder="name@example.org" value="<?= h((string) ($_POST['email'] ?? '')) ?>">
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required placeholder="Enter password">
      </div>
      <button type="submit" class="btn">Sign In</button>
    </form>
    <div class="links">
      <a href="<?= $homeHref ?>">&larr; Main App</a>
      <a href="<?= $regHref ?>">Create Account</a>
    </div>
    <?php if ($showDemoHint): ?>
      <div class="hint">
        <strong>Demo Accounts (local/testing)</strong><br>
        Admin: <code>admin@sisonke.test</code><br>
        Member: <code>thandi.member@sisonke.test</code>, <code>member@sisonke.test</code><br>
        Donor: <code>donor.ubuntu@sisonke.test</code>, <code>donor@sisonke.test</code><br>
        Volunteer: <code>kagiso.volunteer@sisonke.test</code>, <code>volunteer@sisonke.test</code><br>
        <span>Use the demo password from <code>database/demo.sql</code> (or <code>DEMO_SEED_PASSWORD</code> in <code>.env</code>). Set <code>DEMO_MODE=false</code> for production.</span>
      </div>
    <?php endif; ?>
  </main>
</body>
</html>
