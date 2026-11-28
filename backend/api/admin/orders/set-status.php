<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data    = get_json_input();
$orderId = (int)($data['id'] ?? 0);
$status  = (string)($data['status'] ?? '');

// Customer ke accept ke baad: accepted -> dispatched -> delivered
$allowed = ['dispatched' => 'accepted', 'delivered' => 'dispatched'];

if (!isset($allowed[$status])) {
    json_response(422, ['success' => false, 'message' => 'Invalid status']);
}

$from = $allowed[$status];

$stmt = $conn->prepare("UPDATE orders SET status = ? WHERE id = ? AND admin_id = ? AND status = ?");
$stmt->bind_param('siis', $status, $orderId, $adminId, $from);
$stmt->execute();
$changed = $stmt->affected_rows;
$stmt->close();

if ($changed === 0) {
    json_response(422, ['success' => false, 'message' => 'This order cannot be moved to that status.']);
}

json_response(200, ['success' => true, 'message' => $status === 'dispatched' ? 'Marked as dispatched' : 'Marked as delivered']);
