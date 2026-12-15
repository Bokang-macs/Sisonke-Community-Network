<?php
require dirname(__DIR__) . '/services/ApprovalGate.php';
$db = ['requests' => [['id' => 1, 'userId' => 5, 'status' => 'PENDING_ADMIN_REVIEW'], ['id' => 2, 'userId' => 5, 'status' => 'REJECTED'], ['id' => 3, 'userId' => 5, 'status' => 'APPROVED_OPEN_FOR_SUPPORT']]];
$n = static fn (int $uid, bool $admin): int => count(sisonke_gate_db($db, $uid, $admin)['requests']);
if ($n(9, false) !== 1 || $n(5, false) !== 3 || $n(1, true) !== 3) { echo "FAIL: approval gate\n"; exit(1); }
echo "Approval gate checks passed.\n";
