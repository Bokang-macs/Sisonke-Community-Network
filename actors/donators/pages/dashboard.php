<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/_portal.php';
$db = SisonkeStore::read();
$uid = (int) $currentUser['id'];
$myPledges = array_values(array_filter($db['pledges'] ?? [], static fn (array $p): bool => (int) ($p['donorUserId'] ?? 0) === $uid));
$campaigns = $db['campaigns'] ?? [];
sisonke_render_portal_header('Donor & Supporter Portal', $currentUser, 'dashboard');
?>
<section class="portal-grid">
  <div class="portal-stat"><div class="num"><?= count($myPledges) ?></div><div class="lbl">My Pledges</div></div>
  <div class="portal-stat"><div class="num"><?= count($campaigns) ?></div><div class="lbl">Verified Campaigns</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['deliveries'] ?? []) ?></div><div class="lbl">Confirmed Drops</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['communities'] ?? []) ?></div><div class="lbl">Active Wards</div></div>
</section>
<section class="portal-card">
  <h2 style="font-size:1.15rem;">Active Verified Campaigns</h2>
  <table class="portal-table">
    <thead><tr><th>Campaign</th><th>Category</th><th>Ward / Province</th><th>Urgency</th><th>Status</th></tr></thead>
    <tbody>
      <?php foreach ($campaigns as $c): ?>
        <tr>
          <td><strong><?= e((string) ($c['title'] ?? '')) ?></strong></td>
          <td><?= e(sisonke_category_label((string) ($c['category'] ?? 'food'))) ?></td>
          <td><?= e((string) ($c['municipality'] ?? '') . ', ' . ($c['province'] ?? '')) ?></td>
          <td><span class="portal-badge <?= ($c['urgency'] ?? '') === 'critical' ? 'urgent' : '' ?>"><?= e((string) ($c['urgency'] ?? 'high')) ?></span></td>
          <td><span class="portal-badge ok"><?= e((string) ($c['status'] ?? 'active')) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<?php sisonke_render_portal_footer(); ?>
