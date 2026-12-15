<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/_portal.php';
$db = SisonkeStore::read();
$uid = (int) $currentUser['id'];
$myReqs = array_values(array_filter($db['requests'] ?? [], static fn (array $r): bool => (int) ($r['userId'] ?? 0) === $uid));
$schemes = array_slice($db['schemes'] ?? [], 0, 5);
sisonke_render_portal_header('Community Member Portal', $currentUser, 'dashboard');
?>
<section class="portal-grid">
  <div class="portal-stat"><div class="num"><?= count($myReqs) ?></div><div class="lbl">My Assistance Requests</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['schemes'] ?? []) ?></div><div class="lbl">Verified Schemes</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['opportunities'] ?? []) ?></div><div class="lbl">Open Opportunities</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['deliveries'] ?? []) ?></div><div class="lbl">Verified Deliveries</div></div>
</section>
<section class="portal-card">
  <h2 style="font-size:1.15rem;">My Recent Requests</h2>
  <?php if ($myReqs === []): ?>
    <p class="portal-muted">No assistance requests submitted yet. Open the full workspace to submit a request or browse verified schemes.</p>
  <?php else: ?>
    <table class="portal-table">
      <thead><tr><th>Reference</th><th>Title</th><th>Category</th><th>Urgency</th><th>Status</th></tr></thead>
      <tbody>
        <?php foreach ($myReqs as $r): ?>
          <tr>
            <td><strong><?= e((string) ($r['reference'] ?? '')) ?></strong></td>
            <td><?= e((string) ($r['title'] ?? '')) ?></td>
            <td><?= e(sisonke_category_label((string) ($r['category'] ?? 'food'))) ?></td>
            <td><span class="portal-badge <?= ($r['urgency'] ?? '') === 'critical' ? 'urgent' : '' ?>"><?= e((string) ($r['urgency'] ?? 'medium')) ?></span></td>
            <td><span class="portal-badge ok"><?= e((string) ($r['status'] ?? '')) ?></span></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  <?php endif; ?>
</section>
<section class="portal-card">
  <h2 style="font-size:1.15rem;">Verified Support Schemes (100% Free to Apply)</h2>
  <table class="portal-table">
    <thead><tr><th>Scheme</th><th>Provider</th><th>Region</th></tr></thead>
    <tbody>
      <?php foreach ($schemes as $s): ?>
        <tr>
          <td><strong><?= e((string) ($s['name'] ?? '')) ?></strong></td>
          <td><?= e((string) ($s['provider'] ?? '')) ?></td>
          <td><?= e((string) ($s['region'] ?? 'National')) ?></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<?php sisonke_render_portal_footer(); ?>
