<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/rate_limit.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$user = require_customer($conn);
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
rate_limit_check($conn, 'customer', $limitKey);

$userId = (int)$user['id'];

$stmt = $conn->prepare("SELECT password FROM customers WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $userId);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

// 422 (401 nahi): 401 par app apne aap logout kar deti hai
if (!$row || !password_verify($current, $row['password'])) {
    rate_limit_fail($conn, 'customer', $limitKey);
    json_response(422, ['success' => false, 'message' => 'Your current password is incorrect.']);
}

$hash = password_hash($new, PASSWORD_DEFAULT);

$stmt = $conn->prepare("UPDATE customers SET password = ? WHERE id = ?");
$stmt->bind_param('si', $hash, $userId);
$stmt->execute();
$stmt->close();

// Baaki saare phones/devices logout (sirf ye wala login chalta rahega)
$tokenId = (int)$user['token_id'];
$stmt = $conn->prepare("DELETE FROM auth_tokens WHERE user_type = 'customer' AND user_id = ? AND id <> ?");
$stmt->bind_param('ii', $userId, $tokenId);
$stmt->execute();
$stmt->close();

rate_limit_clear($conn, 'customer', $limitKey);

json_response(200, ['success' => true, 'message' => 'Password updated successfully']);
