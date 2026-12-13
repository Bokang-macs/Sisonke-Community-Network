<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Admin-Only Organisation Verification Page
 */

require_once dirname(__DIR__) . '/includes/admin_portal.php';

$notice = '';
$error = '';

if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'POST') {
    if (!sisonke_verify_csrf((string) ($_POST['csrf_token'] ?? ''))) {
        http_response_code(403);
        $error = 'Security token expired or missing.';
    } else {
        $orgId = (int) ($_POST['org_id'] ?? 0);
        $decision = strtolower(trim((string) ($_POST['decision'] ?? 'verify')));
        $note = sisonke_clean_text($_POST['note'] ?? '', 300);
        $ok = SisonkeStore::update(static function (array &$db) use ($currentUser, $orgId, $decision, $note): bool {
            foreach ($db['locations'] as &$l) {
                if ((int) ($l['id'] ?? 0) === $orgId) {
                    $approve = $decision === 'verify';
                    $l['verified'] = $approve;
                    $l['status'] = $approve ? 'verified' : 'rejected';
                    $l['verificationNote'] = $note;
                    $l['verifiedAt'] = now_iso();
                    $l['verifiedBy'] = (string) ($currentUser['fullName'] ?? 'Admin');
                    sisonke_append_audit($db, $currentUser, $approve ? 'ORGANISATION_VERIFIED' : 'ORGANISATION_REJECTED', 'organisation', $orgId, ($l['name'] ?? 'Org') . ($note !== '' ? " — {$note}" : ''));
                    return true;
                }
            }
            return false;
        });
        if ($ok) {
            $notice = 'Organisation verification status updated and recorded in the tamper-evident audit log.';
        } else {
            $error = 'Organisation record not found.';
        }
    }
}

$db = SisonkeStore::read();
$orgs = $db['locations'] ?? [];
$csrf = h(sisonke_csrf_token());
sisonke_render_portal_header(t('org_verification', 'Organisation Verification'), $currentUser, 'organisations');
?>
<section class="portal-card">
  <h2 style="font-size:1.15rem;margin-top:0;">Verify Donor Foundations, NGOs &amp; Distribution Hubs</h2>
  <?php if ($notice !== ''): ?><div class="portal-badge ok" style="margin-bottom:10px;padding:8px 12px;border-radius:8px;"><?= h($notice) ?></div><?php endif; ?>
  <?php if ($error !== ''): ?><div class="portal-badge urgent" style="margin-bottom:10px;padding:8px 12px;border-radius:8px;"><?= h($error) ?></div><?php endif; ?>
  <table class="portal-table">
    <thead><tr><th>Organisation / Hub</th><th>Type</th><th>Province</th><th>Contact</th><th>Status</th><th>Decision</th></tr></thead>
    <tbody>
      <?php foreach ($orgs as $o): ?>
        <?php $isVer = !empty($o['verified']); ?>
        <tr>
          <td><strong><?= h((string) ($o['name'] ?? '')) ?></strong></td>
          <td><?= h(str_replace('_', ' ', (string) ($o['type'] ?? 'hub'))) ?></td>
          <td><?= h((string) ($o['province'] ?? '')) ?></td>
          <td><?= h((string) ($o['contact'] ?? '')) ?></td>
          <td><span class="portal-badge <?= $isVer ? 'ok' : 'urgent' ?>"><?= $isVer ? 'Verified' : h((string) ($o['status'] ?? 'Pending')) ?></span></td>
          <td>
            <form method="post" style="display:flex;gap:6px;flex-wrap:wrap;margin:0;">
              <input type="hidden" name="csrf_token" value="<?= $csrf ?>">
              <input type="hidden" name="org_id" value="<?= (int) ($o['id'] ?? 0) ?>">
              <button type="submit" name="decision" value="verify" class="portal-cta" style="margin:0;padding:6px 10px;font-size:.8rem;">Verify</button>
              <button type="submit" name="decision" value="reject" class="portal-cta" style="margin:0;padding:6px 10px;font-size:.8rem;background:#b42318;">Reject</button>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<?php sisonke_render_portal_footer(); ?>
