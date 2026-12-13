<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Server-Rendered Actor Portal Shell
 * Uses h() for HTML, js_json() for script blocks, and safe_url() for links.
 */

require_once dirname(__DIR__) . '/config/app.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/rbac.php';
require_once __DIR__ . '/i18n.php';

function sisonke_render_portal_header(string $title, array $user, string $activeKey = 'dashboard'): void
{
    $role = normalize_role_slug((string) ($user['role'] ?? 'community_member'));
    $roleLabel = SISONKE_ROLES[$role]['label'] ?? 'Member';
    $lang = sisonke_current_lang();
    $langs = sisonke_supported_languages();
    $base = sisonke_mount_base();
    $cssHref = h(safe_url(asset_url('css/styles.css')));
    $logoSrc = h(safe_url(asset_url('assets/images/logo.png')));
    $homeHref = h(safe_url(app_url('/')));
    $logoutHref = h(safe_url(app_url('/logout.php')));
    $csrf = h(sisonke_csrf_token());

    $navLinks = match ($role) {
        'platform_admin' => [
            ['key' => 'dashboard', 'label' => t('dashboard_admin', 'Admin Dashboard'), 'href' => app_url('/admin/pages/dashboard.php')],
            ['key' => 'organisations', 'label' => t('org_verification', 'Organisation Verification'), 'href' => app_url('/admin/pages/organisations.php')],
            ['key' => 'spa', 'label' => t('open_workspace', 'Open Full Workspace'), 'href' => app_url('/')],
        ],
        'donor' => [
            ['key' => 'dashboard', 'label' => t('dashboard_donor', 'Donor Dashboard'), 'href' => app_url('/actors/donators/pages/dashboard.php')],
            ['key' => 'spa', 'label' => t('open_workspace', 'Open Full Workspace'), 'href' => app_url('/')],
        ],
        'volunteer' => [
            ['key' => 'dashboard', 'label' => t('dashboard_volunteer', 'Volunteer Dashboard'), 'href' => app_url('/actors/volunteers/pages/dashboard.php')],
            ['key' => 'spa', 'label' => t('open_workspace', 'Open Full Workspace'), 'href' => app_url('/')],
        ],
        default => [
            ['key' => 'dashboard', 'label' => t('dashboard_member', 'Member Dashboard'), 'href' => app_url('/actors/members/pages/dashboard.php')],
            ['key' => 'spa', 'label' => t('open_workspace', 'Open Full Workspace'), 'href' => app_url('/')],
        ],
    };

    echo "<!DOCTYPE html>\n";
    echo "<html lang=\"" . h($lang) . "\">\n<head>\n";
    echo "  <meta charset=\"UTF-8\">\n";
    echo "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n";
    echo "  <meta name=\"csrf-token\" content=\"{$csrf}\">\n";
    echo "  <meta name=\"theme-color\" content=\"#2b4743\">\n";
    echo "  <link rel=\"manifest\" href=\"" . h(safe_url(app_url('/manifest.php'))) . "\">\n";
    echo "  <link rel=\"apple-touch-icon\" href=\"" . h(safe_url(asset_url('apple-touch-icon.png'))) . "\">\n";
    echo "  <title>" . h($title) . " — Sisonke Community Network</title>\n";
    echo "  <link rel=\"stylesheet\" href=\"{$cssHref}\">\n";
    echo "  <style>\n";
    echo "    .portal-shell{max-width:1160px;margin:28px auto;padding:0 18px 40px;}\n";
    echo "    .portal-nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;background:#2b4743;color:#fff;padding:14px 20px;border-radius:16px;box-shadow:0 14px 30px rgba(27,43,40,.14);}\n";
    echo "    .portal-brand{display:flex;align-items:center;gap:12px;color:#fff;text-decoration:none;font-weight:700;}\n";
    echo "    .portal-brand img{width:38px;height:38px;border-radius:10px;background:#fff;padding:3px;object-fit:contain;}\n";
    echo "    .portal-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px;}\n";
    echo "    .portal-links a{color:#e6f2f0;text-decoration:none;padding:8px 13px;border-radius:10px;font-size:.9rem;font-weight:600;background:rgba(255,255,255,.08);}\n";
    echo "    .portal-links a.active,.portal-links a:hover{background:#d8a22a;color:#1b2b28;}\n";
    echo "    .portal-lang{padding:7px 10px;border-radius:9px;border:1px solid rgba(255,255,255,.28);background:#213835;color:#fff;font-size:.84rem;font-weight:600;}\n";
    echo "    .portal-card{background:#fff;border:1px solid rgba(27,43,40,.1);border-radius:16px;padding:22px;margin-top:20px;box-shadow:0 4px 16px rgba(27,43,40,.05);}\n";
    echo "    .portal-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:18px;}\n";
    echo "    .portal-stat{background:#f2f6f7;border:1px solid rgba(27,43,40,.08);border-radius:12px;padding:16px;}\n";
    echo "    .portal-stat .num{font-size:1.85rem;font-weight:800;color:#2b4743;line-height:1.1;}\n";
    echo "    .portal-stat .lbl{font-size:.82rem;color:#5c706c;margin-top:4px;text-transform:uppercase;letter-spacing:.04em;}\n";
    echo "    .portal-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:.92rem;}\n";
    echo "    .portal-table th,.portal-table td{padding:10px 12px;text-align:left;border-bottom:1px solid rgba(27,43,40,.08);}\n";
    echo "    .portal-table th{color:#5c706c;font-size:.78rem;text-transform:uppercase;letter-spacing:.05em;}\n";
    echo "    .portal-badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:.75rem;font-weight:700;background:#e5f1ef;color:#213835;}\n";
    echo "    .portal-badge.urgent{background:#fde8e8;color:#b42318;}\n";
    echo "    .portal-badge.ok{background:#e3f5ea;color:#1b6d38;}\n";
    echo "    .portal-cta{display:inline-block;margin-top:14px;padding:10px 16px;border-radius:10px;background:#2b4743;color:#fff;text-decoration:none;font-weight:600;font-size:.9rem;border:none;cursor:pointer;}\n";
    echo "    .portal-cta:hover{background:#213835;}\n";
    echo "    .portal-muted{color:#5c706c;font-size:.9rem;}\n";
    echo "  </style>\n";
    echo "  <script>window.__SISONKE_BASE__ = " . js_json($base) . "; window.__SISONKE_PHP__ = true;</script>\n";
    echo "</head>\n<body>\n<div class=\"portal-shell\">\n";
    echo "  <nav class=\"portal-nav\">\n";
    echo "    <a class=\"portal-brand\" href=\"{$homeHref}\"><img src=\"{$logoSrc}\" alt=\"Sisonke logo\"><span>Sisonke Community Network</span></a>\n";
    echo "    <div class=\"portal-links\">\n";
    foreach ($navLinks as $item) {
        $cls = $item['key'] === $activeKey ? ' class="active"' : '';
        echo "      <a{$cls} href=\"" . h(safe_url($item['href'])) . "\">" . h($item['label']) . "</a>\n";
    }
    echo "      <form method=\"get\" style=\"display:inline;margin:0;\"><select name=\"lang\" class=\"portal-lang\" aria-label=\"Language\" onchange=\"this.form.submit()\">";
    foreach ($langs as $code => $label) {
        $sel = $code === $lang ? ' selected' : '';
        echo "<option value=\"" . h($code) . "\"{$sel}>" . h($label) . "</option>";
    }
    echo "</select></form>\n";
    echo "      <a href=\"{$logoutHref}\">" . h(t('sign_out', 'Sign out')) . "</a>\n";
    echo "    </div>\n";
    echo "  </nav>\n";
    echo "  <header class=\"portal-card\">\n";
    echo "    <div style=\"display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;\">\n";
    echo "      <div><h1 style=\"font-size:1.55rem;color:#1b2b28;\">" . h($title) . "</h1><p class=\"portal-muted\" style=\"margin:6px 0 0;\">" . h(t('signed_in_as', 'Signed in as')) . " <strong>" . h((string) ($user['fullName'] ?? '')) . "</strong> &middot; " . h($roleLabel) . " &middot; " . h((string) ($user['ward'] ?? $user['city'] ?? 'South Africa')) . "</p></div>\n";
    echo "      <a class=\"portal-cta\" style=\"margin-top:0;\" href=\"{$homeHref}\">" . h(t('open_workspace', 'Open Full Workspace')) . "</a>\n";
    echo "    </div>\n";
    echo "  </header>\n";
}

function sisonke_render_portal_footer(): void
{
    echo "  <footer class=\"portal-muted\" style=\"text-align:center;margin-top:26px;font-size:.82rem;\">Sisonke Community Network &middot; " . h(t('free_notice', 'All verified community support services are 100% free.')) . "</footer>\n";
    echo "</div>\n</body>\n</html>\n";
}
