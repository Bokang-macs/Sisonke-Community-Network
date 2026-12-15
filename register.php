<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Server-Rendered Registration Page
 * Hardened: strict unchecked POPIA consent with timestamp + policy version evidence,
 * transparent data collection notice, CSRF verification, and PASSWORD_DEFAULT hashing.
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/helpers.php';

sisonke_start_session();

$error = '';
if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'POST') {
    if (!sisonke_verify_csrf((string) ($_POST['csrf_token'] ?? ''))) {
        http_response_code(403);
        $error = 'Security token expired or missing. Please try again.';
    } else {
        $fullName = sisonke_clean_text($_POST['full_name'] ?? '', 140);
        $email = strtolower(trim((string) ($_POST['email'] ?? '')));
        $password = (string) ($_POST['password'] ?? '');
        $role = normalize_role_slug((string) ($_POST['role'] ?? 'community_member'));
        if ($role === 'platform_admin') {
            $role = 'community_member';
        }
        $ward = sisonke_clean_text($_POST['ward'] ?? 'Ward 1', 80);
        $province = sisonke_clean_text($_POST['province'] ?? 'Gauteng', 80);
        $popia = ($_POST['popia_consent'] ?? '') === '1';

        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            $error = 'Please enter your full name, a valid email, and a password of at least 8 characters.';
        } elseif (!$popia) {
            $error = 'You must tick the POPIA consent checkbox to create an account.';
        } else {
            $consentAt = now_iso();
            $policyVersion = SISONKE_POPIA_POLICY_VERSION;
            $created = SisonkeStore::update(static function (array &$db) use ($fullName, $email, $password, $role, $ward, $province, $consentAt, $policyVersion): ?array {
                if (sisonke_find_user_by_email($db, $email) !== null) {
                    return null;
                }
                $u = [
                    'id' => SisonkeStore::nextId($db['users']),
                    'fullName' => $fullName,
                    'email' => $email,
                    'passwordHash' => sisonke_hash_password($password),
                    'role' => $role,
                    'country' => 'South Africa',
                    'province' => $province,
                    'city' => $province,
                    'ward' => $ward,
                    'verified' => false,
                    'verificationStatus' => 'pending_review',
                    'status' => 'active',
                    'lat' => -26.2041,
                    'lng' => 28.0473,
                    'popiaConsent' => true,
                    'popiaConsentAt' => $consentAt,
                    'popiaPolicyVersion' => $policyVersion,
                    'skills' => [],
                    'interests' => [],
                    'createdAt' => $consentAt,
                ];
                $db['users'][] = $u;
                sisonke_append_audit($db, $u, 'USER_REGISTERED', 'user', $u['id'], "Registered {$role} (POPIA v{$policyVersion})");
                return $u;
            });
            if ($created === null) {
                $error = 'An account with this email already exists.';
            } else {
                sisonke_login_user_record($created);
                sisonke_redirect(SISONKE_ROLES[$role]['portal'] ?? '/');
            }
        }
    }
}

$csrf = h(sisonke_csrf_token());
$cssHref = h(safe_url(asset_url('css/styles.css')));
$logoSrc = h(safe_url(asset_url('assets/images/logo.png')));
$loginHref = h(safe_url(app_url('/login.php')));
$policyVersionLabel = h(SISONKE_POPIA_POLICY_VERSION);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Create Account — Sisonke Community Network</title>
  <link rel="stylesheet" href="<?= $cssHref ?>">
  <style>
    body{display:flex;align-items:center;justify-content:center;padding:24px;background:#dfeaec;}
    .auth-box{width:100%;max-width:500px;background:#fff;border-radius:18px;padding:30px;box-shadow:0 20px 50px rgba(27,43,40,.14);border:1px solid rgba(27,43,40,.08);}
    .auth-head{display:flex;align-items:center;gap:12px;margin-bottom:18px;}
    .auth-head img{width:44px;height:44px;border-radius:10px;object-fit:contain;}
    .field{margin-bottom:13px;}
    .field label{display:block;font-size:.85rem;font-weight:600;color:#2b4743;margin-bottom:5px;}
    .field input,.field select{width:100%;padding:10px 12px;border:1px solid rgba(27,43,40,.2);border-radius:10px;font-size:.94rem;}
    .btn{width:100%;padding:12px;border:none;border-radius:10px;background:#2b4743;color:#fff;font-weight:700;font-size:.96rem;cursor:pointer;}
    .err{background:#fde8e8;color:#b42318;padding:10px 12px;border-radius:10px;font-size:.88rem;margin-bottom:14px;}
    .popia-box{background:#f2f6f7;border:1px solid rgba(27,43,40,.12);border-radius:10px;padding:12px;font-size:.82rem;color:#3d524e;margin-bottom:14px;}
    .popia-box ul{margin:6px 0 6px 18px;padding:0;}
  </style>
</head>
<body>
  <main class="auth-box">
    <div class="auth-head">
      <img src="<?= $logoSrc ?>" alt="Sisonke Logo">
      <div><h1 style="font-size:1.3rem;color:#1b2b28;">Create Account</h1><div style="font-size:.82rem;color:#5c706c;">Join Sisonke Community Network</div></div>
    </div>
    <?php if ($error !== ''): ?><div class="err"><?= h($error) ?></div><?php endif; ?>
    <form method="post">
      <input type="hidden" name="csrf_token" value="<?= $csrf ?>">
      <div class="field"><label for="full_name">Full Name</label><input id="full_name" name="full_name" required value="<?= h((string) ($_POST['full_name'] ?? '')) ?>"></div>
      <div class="field"><label for="email">Email Address</label><input id="email" name="email" type="email" required value="<?= h((string) ($_POST['email'] ?? '')) ?>"></div>
      <div class="field"><label for="password">Password (min 8 characters)</label><input id="password" name="password" type="password" minlength="8" required></div>
      <div class="field">
        <label for="role">Role</label>
        <select id="role" name="role">
          <option value="community_member">Community Member</option>
          <option value="donor">Donor / Supporter</option>
          <option value="volunteer">Volunteer</option>
        </select>
      </div>
      <div class="field"><label for="province">Province</label><input id="province" name="province" value="<?= h((string) ($_POST['province'] ?? 'Gauteng')) ?>"></div>
      <div class="field"><label for="ward">Ward / Community</label><input id="ward" name="ward" value="<?= h((string) ($_POST['ward'] ?? 'Soweto Ward 33')) ?>"></div>
      <div class="popia-box">
        <strong>POPIA Privacy Notice (Policy v<?= $policyVersionLabel ?>)</strong>
        <ul>
          <li><strong>What we collect:</strong> name, email, role, province, and ward.</li>
          <li><strong>Why we collect it:</strong> account sign-in, matching community support to verified wards, and delivery accountability.</li>
          <li><strong>Your rights:</strong> export, correct, or request deletion of your personal data anytime inside Settings &rarr; Privacy &amp; POPIA.</li>
        </ul>
        <div style="display:flex;gap:8px;align-items:flex-start;margin-top:8px;">
          <input id="popia_consent" name="popia_consent" type="checkbox" value="1" required style="width:auto;margin-top:3px;">
          <label for="popia_consent" style="font-weight:600;margin:0;color:#1b2b28;">I give informed consent to the processing described above. My consent timestamp and policy version (<?= $policyVersionLabel ?>) will be recorded.</label>
        </div>
      </div>
      <button type="submit" class="btn">Create Account</button>
    </form>
    <p style="margin-top:14px;text-align:center;font-size:.86rem;">Already registered? <a href="<?= $loginHref ?>" style="color:#2b4743;font-weight:600;">Sign in</a></p>
  </main>
</body>
</html>
