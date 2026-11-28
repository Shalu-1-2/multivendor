<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../config/order_helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

/* Admin ne khud paisa liya (cash/UPI): seedha "confirmed" payment likhta hai */
$data    = get_json_input();
$orderId = (int)($data['order_id'] ?? 0);
$errors  = [];

$amount = clean_decimal($data['amount'] ?? '', 'amount', $errors, true);
$note   = clean_text($data['note'] ?? '', 255, 'note', $errors);
$paidOn = clean_date($data['paid_on'] ?? '', 'paid_on', $errors) ?? date('Y-m-d');
$method = (string)($data['method'] ?? 'cash');

if (!in_array($method, PAYMENT_METHODS, true)) {
    $errors['method'] = 'Select a valid payment method';
}

if ($amount !== null && (float)$amount <= 0) {
    $errors['amount'] = 'Amount must be greater than 0';
}

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$conn->begin_transaction();

try {
    $stmt = $conn->prepare(
        "SELECT id, customer_id, status, final_price FROM orders WHERE id = ? AND admin_id = ? FOR UPDATE"
    );
    $stmt->bind_param('ii', $orderId, $adminId);
    $stmt->execute();
    $order = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$order) {
        $conn->rollback();
        json_response(404, ['success' => false, 'message' => 'Order not found']);
    }

    if (!in_array($order['status'], ['accepted', 'dispatched', 'delivered'], true) || $order['final_price'] === null) {
        $conn->rollback();
        json_response(422, ['success' => false, 'message' => 'Payments can be added only after the customer accepts the order.']);
    }

    $stmt = $conn->prepare(
        "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE order_id = ? AND status = 'confirmed'"
    );
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $paid = (float)$stmt->get_result()->fetch_assoc()['paid'];
    $stmt->close();

    $remaining = (float)$order['final_price'] - $paid;

    if ((float)$amount > $remaining + 0.001) {
        $conn->rollback();
        json_response(422, [
            'success' => false,
            'message' => 'Amount cannot be more than the due amount (₹' . number_format(max($remaining, 0), 2) . ').',
            'errors'  => ['amount' => 'More than the due amount']
        ]);
    }

    $type       = ((float)$amount >= $remaining - 0.001) ? 'final' : 'partial';
    $customerId = (int)$order['customer_id'];

    $stmt = $conn->prepare(
        "INSERT INTO payments
            (admin_id, customer_id, order_id, amount, type, method, paid_on, submitted_by, status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', 'confirmed', ?)"
    );
    $stmt->bind_param('iiisssss', $adminId, $customerId, $orderId, $amount, $type, $method, $paidOn, $note);
    $stmt->execute();
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(201, ['success' => true, 'message' => 'Payment added']);
