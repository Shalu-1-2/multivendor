<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/order_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

$data    = get_json_input();
$orderId = (int)($data['id'] ?? 0);

/* Customer ko final price pasand nahi: order cancel, shop ka stock wapas */
$conn->begin_transaction();

try {
    $stmt = $conn->prepare(
        "SELECT id, admin_id, order_no, status FROM orders WHERE id = ? AND customer_id = ? FOR UPDATE"
    );
    $stmt->bind_param('ii', $orderId, $customerId);
    $stmt->execute();
    $order = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$order) {
        $conn->rollback();
        json_response(404, ['success' => false, 'message' => 'Order not found']);
    }

    if ($order['status'] !== 'awaiting_customer') {
        $conn->rollback();
        json_response(422, ['success' => false, 'message' => 'This order can no longer be declined.']);
    }

    return_order_stock($conn, $orderId, (int)$order['admin_id'], 'Order ' . $order['order_no'] . ' declined by customer');

    $stmt = $conn->prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?");
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(200, ['success' => true, 'message' => 'Order declined']);
