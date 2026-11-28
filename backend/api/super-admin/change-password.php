<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/rate_limit.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

$user = require_super_admin($conn);
$data = get_json_input();

$current = (string)($data['current_password'] ?? '');
$new     = (string)($data['new_password'] ?? '');

if ($current === '') {
    json_response(422, ['success' => false, 'message' => 'Please enter your current password.']);
}

if (strlen($new) < 8 || strlen($new) > 72) {
    json_response(422, ['success' => false, 'message' => 'New password must be 8 to 72 characters.']);
}

if ($new === $current) {
    json_response(422, ['success' => false, 'message' => 'New password must be different from the current one.']);
}

// Chori hue login se current password guess karne par bhi limit
$limitKey = 'pw:' . $user['email'];
rate_limit_check($conn, 'super_admin', $limitKey);

$stmt = $conn->prepare("SELECT password FROM super_admins WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $user['id']);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row || !password_verify($current, $row['password'])) {
    rate_limit_fail($conn, 'super_admin', $limitKey);
    json_response(422, ['success' => false, 'message' => 'Your current password is incorrect.']);
}

$hash = password_hash($new, PASSWORD_DEFAULT);

$stmt = $conn->prepare("UPDATE super_admins SET password = ? WHERE id = ?");
$stmt->bind_param('si', $hash, $user['id']);
$stmt->execute();
$stmt->close();

rate_limit_clear($conn, 'super_admin', $limitKey);
session_regenerate_id(true);

json_response(200, ['success' => true, 'message' => 'Password updated successfully']);
