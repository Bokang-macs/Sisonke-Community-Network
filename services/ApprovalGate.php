<?php
declare(strict_types=1);

/** Only approved submissions are visible to people other than the owner and the admin. */
function sisonke_approval_state(array $row): string
{
    $s = strtolower((string) ($row['status'] ?? ''));
    if (preg_match('/reject|declin/', $s)) return 'rejected';
    if (preg_match('/withdraw|cancel/', $s)) return 'withdrawn';
    if (preg_match('/pending|submitted|under_review|draft|info_requested/', $s)) return 'pending';
    return 'approved'; // existing live records stay live
}

function sisonke_can_view(array $row, int $uid, bool $isAdmin): bool
{
    if ($isAdmin || sisonke_approval_state($row) === 'approved') return true;
    return $uid > 0 && ((int) ($row['userId'] ?? 0) === $uid || (int) ($row['donorUserId'] ?? 0) === $uid);
}

/** Filters a READ-ONLY copy of the store. Never pass the result back to a write. */
function sisonke_gate_db(array $db, int $uid, bool $isAdmin): array
{
    foreach (['requests', 'donations', 'pledges', 'opportunities', 'campaigns'] as $key) {
        $db[$key] = array_values(array_filter($db[$key] ?? [], static fn (array $r): bool => sisonke_can_view($r, $uid, $isAdmin)));
    }
    return $db;
}
