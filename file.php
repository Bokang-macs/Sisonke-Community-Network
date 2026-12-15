<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Private File Download Endpoint (/file.php?id=...)
 * Enforces authentication + ownership check (returns 404 for both missing and unauthorized records),
 * serves DB-verified Content-Type with X-Content-Type-Options: nosniff from outside the web root.
 */

require_once __DIR__ . '/config/app.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/rbac.php';

$user = sisonke_current_user();
if (!$user) {
    http_response_code(401);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Authentication required');
}

$fileId = trim((string) ($_GET['id'] ?? ''));
if ($fileId === '' || !preg_match('/^[a-zA-Z0-9_\-]{8,40}$/', $fileId)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Not found');
}

$uid = (int) ($user['id'] ?? 0);
$isAdmin = sisonke_is_admin($user);

$record = null;
$pdo = sisonke_pdo();
if ($pdo !== null) {
    try {
        if ($isAdmin) {
            $st = $pdo->prepare(
                'SELECT id, owner_user_id, original_name, stored_name, mime_type, size_bytes
                 FROM file_uploads WHERE id = ?'
            );
            $st->execute([$fileId]);
        } else {
            $st = $pdo->prepare(
                'SELECT id, owner_user_id, original_name, stored_name, mime_type, size_bytes
                 FROM file_uploads WHERE id = ? AND owner_user_id = ?'
            );
            $st->execute([$fileId, $uid]);
        }
        $fetched = $st->fetch();
        if (is_array($fetched)) {
            $record = [
                'id' => (string) $fetched['id'],
                'ownerUserId' => (int) $fetched['owner_user_id'],
                'originalName' => (string) $fetched['original_name'],
                'storedName' => (string) $fetched['stored_name'],
                'mimeType' => (string) $fetched['mime_type'],
                'sizeBytes' => (int) $fetched['size_bytes'],
            ];
        }
    } catch (Throwable) {
        $record = null;
    }
}

if ($record === null) {
    $db = SisonkeStore::read();
    foreach (($db['uploads'] ?? []) as $u) {
        $sameId = (string) ($u['id'] ?? '') === $fileId;
        $owns = $isAdmin || (int) ($u['ownerUserId'] ?? 0) === $uid;
        if ($sameId && $owns) {
            $record = $u;
            break;
        }
    }
}

// Return 404 (not 403) so attackers cannot probe whether another user's file ID exists
if ($record === null) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Not found');
}

$allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
$mime = in_array((string) ($record['mimeType'] ?? ''), $allowedMimes, true)
    ? (string) $record['mimeType']
    : 'application/octet-stream';

$storedName = basename((string) ($record['storedName'] ?? ''));
$uploadDir = realpath(sisonke_private_uploads_dir());
$targetPath = $uploadDir !== false ? realpath($uploadDir . DIRECTORY_SEPARATOR . $storedName) : false;

if ($uploadDir === false || $targetPath === false || !str_starts_with($targetPath, $uploadDir . DIRECTORY_SEPARATOR) || !is_file($targetPath)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Not found');
}

$safeDownloadName = preg_replace('/[^a-zA-Z0-9._\- ]/', '_', basename((string) ($record['originalName'] ?? 'document')));
$disposition = str_starts_with($mime, 'image/') ? 'inline' : 'attachment';

header('Content-Type: ' . $mime);
header('X-Content-Type-Options: nosniff');
header('Content-Disposition: ' . $disposition . '; filename="' . $safeDownloadName . '"');
header('Cache-Control: private, no-store, max-age=0');
header('Content-Length: ' . (string) filesize($targetPath));

readfile($targetPath);
exit;
