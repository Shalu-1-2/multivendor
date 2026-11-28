<?php

/*
 * Payment screenshot dikhata hai, par sirf valid signed link par.
 * Link sirf wahi API deti hai jo login wale (us order ke customer / us shop ke Admin) ko jawab deti hai.
 */

require_once __DIR__ . '/../../config/bootstrap.php';
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/storage.php';

$id      = (int)($_GET['id'] ?? 0);
$expires = (int)($_GET['exp'] ?? 0);
$sig     = (string)($_GET['sig'] ?? '');

if ($id <= 0 || $expires < time() || !hash_equals(sign_file_token('payment', $id, $expires), $sig)) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit('This link has expired or is invalid. Please reopen the order and try again.');
}

$stmt = $conn->prepare("SELECT screenshot FROM payments WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $id);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

$path = ($row && $row['screenshot']) ? resolve_payment_file($row['screenshot']) : null;

if ($path === null) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Screenshot not found.');
}

$info    = @getimagesize($path);
$allowed = ['image/jpeg', 'image/png', 'image/webp'];

if (!$info || !in_array($info['mime'], $allowed, true)) {
    http_response_code(415);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Unsupported file.');
}

header('Content-Type: ' . $info['mime']);
header('Content-Length: ' . filesize($path));
header('Cache-Control: private, max-age=600');
header('X-Content-Type-Options: nosniff');

readfile($path);
exit;
