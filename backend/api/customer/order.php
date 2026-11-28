<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/order_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];
$id         = (int)($_GET['id'] ?? 0);

$stmt = $conn->prepare(
    "SELECT o.id, o.order_no, o.status, o.final_price, o.awb_number, o.tracking_link,
            o.expected_delivery_date, o.due_date, o.reject_reason, o.customer_note,
            o.created_at, a.company_name, a.mobile AS shop_mobile, a.city AS shop_city
     FROM orders o
     JOIN admins a ON a.id = o.admin_id
     WHERE o.id = ? AND o.customer_id = ?
     LIMIT 1"
);
$stmt->bind_param('ii', $id, $customerId);
$stmt->execute();
$order = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$order) {
    json_response(404, ['success' => false, 'message' => 'Order not found']);
}

$stmt = $conn->prepare(
    "SELECT product_name, unit, quantity, assigned_quantity FROM order_items WHERE order_id = ? ORDER BY id"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$stmt = $conn->prepare(
    "SELECT id, amount, type, method, screenshot, paid_on, submitted_by, status, note, created_at
     FROM payments WHERE order_id = ? ORDER BY id DESC"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$paidConfirmed = 0.0;
$paidPending   = 0.0;
foreach ($rows as $row) {
    if ($row['status'] === 'confirmed') {
        $paidConfirmed += (float)$row['amount'];
    } elseif ($row['status'] === 'pending') {
        $paidPending += (float)$row['amount'];
    }
}

$stmt = $conn->prepare("SELECT id, invoice_no FROM invoices WHERE order_id = ? LIMIT 1");
$stmt->bind_param('i', $id);
$stmt->execute();
$invoice = $stmt->get_result()->fetch_assoc();
$stmt->close();

$order['id'] = (int)$order['id'];

json_response(200, [
    'success'  => true,
    'order'    => $order,
    'items'    => $items,
    'payments' => array_map('format_payment', $rows),
    'totals'   => [
        'paid_confirmed' => number_format($paidConfirmed, 2, '.', ''),
        'paid_pending'   => number_format($paidPending, 2, '.', '')
    ],
    'invoice'  => $invoice
]);
