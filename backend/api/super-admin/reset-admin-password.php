<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

require_super_admin($conn);

$data     = get_json_input();
$id       = (int)($data['id'] ?? 0);
$password = (string)($data['password'] ?? '');

if ($id <= 0) {
    json_response(422, ['success' => false, 'message' => 'Invalid admin id']);
}

if (strlen($password) < 8 || strlen($password) > 72) {
    json_response(422, ['success' => false, 'message' => 'Password must be 8 to 72 characters']);
}

$stmt = $conn->prepare("SELECT id FROM admins WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $id);
$stmt->execute();
$exists = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$exists) {
    json_response(404, ['success' => false, 'message' => 'Admin not found']);
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $conn->prepare("UPDATE admins SET password = ? WHERE id = ?");
$stmt->bind_param('si', $hash, $id);
$stmt->execute();
$stmt->close();

// Purane password se login hue saare phones logout ho jayenge
$stmt = $conn->prepare("DELETE FROM auth_tokens WHERE user_type = 'admin' AND user_id = ?");
$stmt->bind_param('i', $id);
$stmt->execute();
$stmt->close();

json_response(200, ['success' => true, 'message' => 'Password reset successfully']);
