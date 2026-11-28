<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/order_helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data    = get_json_input();
$orderId = (int)($data['id'] ?? 0);

/* Admin ne accept kar diya par customer ne abhi nahi maana: Admin cancel kar sakta hai, stock wapas */
$conn->begin_transaction();

try {
    $stmt = $conn->prepare(
        "SELECT id, order_no, status FROM orders WHERE id = ? AND admin_id = ? FOR UPDATE"
    );
    $stmt->bind_param('ii', $orderId, $adminId);
    $stmt->execute();
    $order = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$order) {
        $conn->rollback();
        json_response(404, ['success' => false, 'message' => 'Order not found']);
    }

    if ($order['status'] !== 'awaiting_customer') {
        $conn->rollback();
        json_response(422, ['success' => false, 'message' => 'This order can no longer be cancelled.']);
    }

    return_order_stock($conn, $orderId, $adminId, 'Order ' . $order['order_no'] . ' cancelled');

    $stmt = $conn->prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND admin_id = ?");
    $stmt->bind_param('ii', $orderId, $adminId);
    $stmt->execute();
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(200, ['success' => true, 'message' => 'Order cancelled and stock returned']);
