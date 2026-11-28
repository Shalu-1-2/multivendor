<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/order_helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];
$id      = (int)($_GET['id'] ?? 0);

$stmt = $conn->prepare(
    "SELECT o.id, o.order_no, o.status, o.final_price, o.awb_number, o.tracking_link,
            o.expected_delivery_date, o.due_date, o.reject_reason, o.customer_note,
            o.created_at,
            c.name AS customer_name, c.mobile AS customer_mobile, c.email AS customer_email,
            c.address AS customer_address, c.city AS customer_city, c.pincode AS customer_pincode
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     WHERE o.id = ? AND o.admin_id = ?
     LIMIT 1"
);
$stmt->bind_param('ii', $id, $adminId);
$stmt->execute();
$order = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$order) {
    json_response(404, ['success' => false, 'message' => 'Order not found']);
}

// Items + abhi kitna stock bacha hai (accept karte waqt kaam aata hai)
$stmt = $conn->prepare(
    "SELECT i.id, i.product_id, i.product_name, i.unit, i.quantity, i.assigned_quantity,
            p.stock_quantity AS available
     FROM order_items i
     LEFT JOIN products p ON p.id = i.product_id AND p.admin_id = ?
     WHERE i.order_id = ?
     ORDER BY i.id"
);
$stmt->bind_param('ii', $adminId, $id);
$stmt->execute();
$items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

// Confirm ho chuka paisa
$stmt = $conn->prepare(
    "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE order_id = ? AND status = 'confirmed'"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$paid = $stmt->get_result()->fetch_assoc()['paid'];
$stmt->close();

// Saare payments (customer ke bheje + Admin ke likhe)
$stmt = $conn->prepare(
    "SELECT id, amount, type, method, screenshot, paid_on, submitted_by, status, note, created_at
     FROM payments WHERE order_id = ? ORDER BY id DESC"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$paymentRows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$order['id']          = (int)$order['id'];
$order['paid_amount'] = $paid;

json_response(200, [
    'success'  => true,
    'order'    => $order,
    'items'    => $items,
    'payments' => array_map('format_payment', $paymentRows)
]);
