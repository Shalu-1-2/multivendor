<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

require_super_admin($conn);

$data   = get_json_input();
$id     = (int)($data['id'] ?? 0);
$status = (string)($data['status'] ?? '');

if ($id <= 0 || !in_array($status, ['active', 'blocked'], true)) {
    json_response(422, ['success' => false, 'message' => 'Invalid admin id or status']);
}

$stmt = $conn->prepare("SELECT id FROM admins WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $id);
$stmt->execute();
$exists = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$exists) {
    json_response(404, ['success' => false, 'message' => 'Admin not found']);
}

$stmt = $conn->prepare("UPDATE admins SET status = ? WHERE id = ?");
$stmt->bind_param('si', $status, $id);
$stmt->execute();
$stmt->close();

json_response(200, [
    'success' => true,
    'message' => $status === 'blocked' ? 'Admin blocked' : 'Admin unblocked',
    'admin'   => ['id' => $id, 'status' => $status]
]);
