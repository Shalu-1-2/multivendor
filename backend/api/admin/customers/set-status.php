<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data       = get_json_input();
$customerId = (int)($data['customer_id'] ?? 0);
$status     = (string)($data['status'] ?? '');

if ($customerId <= 0 || !in_array($status, ['active', 'blocked'], true)) {
    json_response(422, ['success' => false, 'message' => 'Invalid customer or status']);
}

$stmt = $conn->prepare("SELECT id FROM admin_customers WHERE admin_id = ? AND customer_id = ? LIMIT 1");
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$exists = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$exists) {
    json_response(404, ['success' => false, 'message' => 'Customer not found']);
}

/* Sirf is shop ke liye block hota hai. Customer ka account aur doosri shops par asar nahi padta. */
$stmt = $conn->prepare("UPDATE admin_customers SET status = ? WHERE admin_id = ? AND customer_id = ?");
$stmt->bind_param('sii', $status, $adminId, $customerId);
$stmt->execute();
$stmt->close();

json_response(200, [
    'success' => true,
    'message' => $status === 'blocked' ? 'Customer blocked' : 'Customer unblocked',
    'status'  => $status
]);
