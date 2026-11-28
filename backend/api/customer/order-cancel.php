<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

$data = get_json_input();
$id   = (int)($data['id'] ?? 0);

// Sirf "pending" order cancel ho sakta hai (shop ne abhi accept nahi kiya)
$stmt = $conn->prepare(
    "UPDATE orders SET status = 'cancelled'
     WHERE id = ? AND customer_id = ? AND status = 'pending'"
);
$stmt->bind_param('ii', $id, $customerId);
$stmt->execute();
$changed = $stmt->affected_rows;
$stmt->close();

if ($changed === 0) {
    json_response(422, [
        'success' => false,
        'message' => 'This order can no longer be cancelled.'
    ]);
}

json_response(200, ['success' => true, 'message' => 'Order cancelled']);
