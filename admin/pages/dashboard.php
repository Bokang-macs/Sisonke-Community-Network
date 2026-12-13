<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/includes/admin_portal.php';
$db = SisonkeStore::read();
$pendingReqs = array_filter($db['requests'] ?? [], static fn (array $r): bool => str_contains((string) ($r['status'] ?? ''), 'PENDING'));
$alerts = $db['securityAlerts'] ?? [];
sisonke_render_portal_header('Administrator & Oversight Portal', $currentUser, 'dashboard');
?>
<section class="portal-grid">
  <div class="portal-stat"><div class="num"><?= count($db['users'] ?? []) ?></div><div class="lbl">Registered Users</div></div>
  <div class="portal-stat"><div class="num"><?= count($pendingReqs) ?></div><div class="lbl">Pending Requests</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['communities'] ?? []) ?></div><div class="lbl">Active Wards</div></div>
  <div class="portal-stat"><div class="num"><?= count($alerts) ?></div><div class="lbl">Security Alerts</div></div>
</section>
<section class="portal-card">
  <h2 style="font-size:1.15rem;">Recent Assistance Requests</h2>
  <table class="portal-table">
    <thead><tr><th>Reference</th><th>Title</th><th>Community</th><th>Urgency</th><th>Status</th></tr></thead>
    <tbody>
      <?php foreach (array_slice($db['requests'] ?? [], 0, 10) as $r): ?>
        <tr>
          <td><strong><?= e((string) ($r['reference'] ?? '')) ?></strong></td>
          <td><?= e((string) ($r['title'] ?? '')) ?></td>
          <td><?= e((string) ($r['communityName'] ?? '')) ?></td>
          <td><span class="portal-badge <?= ($r['urgency'] ?? '') === 'critical' ? 'urgent' : '' ?>"><?= e((string) ($r['urgency'] ?? '')) ?></span></td>
          <td><?= e((string) ($r['status'] ?? '')) ?></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<?php sisonke_render_portal_footer(); ?>
