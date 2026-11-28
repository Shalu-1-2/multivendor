<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data      = get_json_input();
$paymentId = (int)($data['payment_id'] ?? 0);

$stmt = $conn->prepare(
    "UPDATE payments SET status = 'confirmed'
     WHERE id = ? AND admin_id = ? AND status = 'pending'"
);
$stmt->bind_param('ii', $paymentId, $adminId);
$stmt->execute();
$changed = $stmt->affected_rows;
$stmt->close();

if ($changed === 0) {
    json_response(422, ['success' => false, 'message' => 'This payment has already been handled.']);
}

json_response(200, ['success' => true, 'message' => 'Payment confirmed']);
