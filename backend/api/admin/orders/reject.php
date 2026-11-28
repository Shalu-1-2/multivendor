<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data    = get_json_input();
$orderId = (int)($data['id'] ?? 0);
$errors  = [];
$reason  = clean_text($data['reason'] ?? '', 255, 'reason', $errors);

if ($errors) {
    json_response(422, ['success' => false, 'message' => 'The reason is too long (max 255 characters).']);
}

// Sirf "pending" order reject hota hai (stock abhi assign nahi hua, to wapas karne ko kuch nahi)
$stmt = $conn->prepare(
    "UPDATE orders SET status = 'rejected', reject_reason = ?
     WHERE id = ? AND admin_id = ? AND status = 'pending'"
);
$stmt->bind_param('sii', $reason, $orderId, $adminId);
$stmt->execute();
$changed = $stmt->affected_rows;
$stmt->close();

if ($changed === 0) {
    json_response(422, ['success' => false, 'message' => 'This order can no longer be rejected.']);
}

json_response(200, ['success' => true, 'message' => 'Order rejected']);
