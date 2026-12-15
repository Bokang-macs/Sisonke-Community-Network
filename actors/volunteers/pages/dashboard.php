<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/_portal.php';
require_once dirname(__DIR__, 3) . '/services/VolunteerMatchingService.php';
$db = SisonkeStore::read();
$tasks = VolunteerMatchingService::rankAssignmentsForUser($db, $currentUser);
sisonke_render_portal_header('Volunteer Dispatch Portal', $currentUser, 'dashboard');
?>
<section class="portal-grid">
  <div class="portal-stat"><div class="num"><?= count($tasks) ?></div><div class="lbl">Ranked Assignments</div></div>
  <div class="portal-stat"><div class="num"><?= (int) ($currentUser['completedActivities'] ?? 0) ?></div><div class="lbl">Completed Activities</div></div>
  <div class="portal-stat"><div class="num"><?= count($db['deliveries'] ?? []) ?></div><div class="lbl">Network Deliveries</div></div>
</section>
<section class="portal-card">
  <h2 style="font-size:1.15rem;">Nearby &amp; Skill-Matched Tasks</h2>
  <table class="portal-table">
    <thead><tr><th>Task</th><th>Community</th><th>Distance</th><th>Match</th><th>Status</th></tr></thead>
    <tbody>
      <?php foreach ($tasks as $t): ?>
        <tr>
          <td><strong><?= e((string) ($t['title'] ?? 'Task')) ?></strong></td>
          <td><?= e((string) ($t['communityName'] ?? '')) ?></td>
          <td><?= e((string) ($t['distanceKm'] ?? '0')) ?> km</td>
          <td><span class="portal-badge ok"><?= e((string) ($t['matchScore'] ?? 0)) ?>%</span></td>
          <td><?= e((string) ($t['status'] ?? 'open')) ?></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<?php sisonke_render_portal_footer(); ?>
