<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
require_once __DIR__ . '/../../config/order_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

/*
 * Form multipart/form-data: id, advance_amount?, method?, screenshot? (image)
 * Customer final price accept karta hai. Advance diya ho to payment "pending"
 * ban jata hai (Admin confirm karega), aur bill (invoice) ka record bhi ban jata hai.
 */
$orderId = (int)($_POST['id'] ?? 0);
$errors  = [];

$amount = clean_decimal($_POST['advance_amount'] ?? '', 'advance_amount', $errors);
$method = (string)($_POST['method'] ?? 'upi');

if (!in_array($method, PAYMENT_METHODS, true)) {
    $errors['method'] = 'Select a valid payment method';
}

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$stmt = $conn->prepare(
    "SELECT id, admin_id, status, final_price, due_date
     FROM orders WHERE id = ? AND customer_id = ? LIMIT 1"
);
$stmt->bind_param('ii', $orderId, $customerId);
$stmt->execute();
$order = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$order) {
    json_response(404, ['success' => false, 'message' => 'Order not found']);
}

if ($order['status'] !== 'awaiting_customer' || $order['final_price'] === null) {
    json_response(422, ['success' => false, 'message' => 'This order cannot be accepted right now.']);
}

$finalPrice = (float)$order['final_price'];
$advance    = $amount !== null ? (float)$amount : 0.0;

if ($advance > $finalPrice) {
    json_response(422, [
        'success' => false,
        'message' => 'Advance cannot be more than the final price.',
        'errors'  => ['advance_amount' => 'Advance cannot be more than the final price']
    ]);
}

$screenshot = null;
if ($advance > 0) {
    $screenshot = save_payment_screenshot($errors);

    if ($errors) {
        json_response(422, ['success' => false, 'message' => $errors['screenshot'], 'errors' => $errors]);
    }
}

$adminId = (int)$order['admin_id'];

$conn->begin_transaction();

try {
    // Order lock: do baar accept na ho
    $stmt = $conn->prepare("SELECT status FROM orders WHERE id = ? AND customer_id = ? FOR UPDATE");
    $stmt->bind_param('ii', $orderId, $customerId);
    $stmt->execute();
    $locked = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$locked || $locked['status'] !== 'awaiting_customer') {
        $conn->rollback();
        delete_payment_screenshot($screenshot);
        json_response(422, ['success' => false, 'message' => 'This order cannot be accepted right now.']);
    }

    if ($advance > 0) {
        $amountStr = number_format($advance, 2, '.', '');

        $stmt = $conn->prepare(
            "INSERT INTO payments
                (admin_id, customer_id, order_id, amount, type, method, screenshot,
                 paid_on, submitted_by, status)
             VALUES (?, ?, ?, ?, 'advance', ?, ?, CURDATE(), 'customer', 'pending')"
        );
        $stmt->bind_param('iiisss', $adminId, $customerId, $orderId, $amountStr, $method, $screenshot);
        $stmt->execute();
        $stmt->close();
    }

    $stmt = $conn->prepare("UPDATE orders SET status = 'accepted', accepted_at = NOW() WHERE id = ?");
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $stmt->close();

    // Bill ka record (PDF isi se banega)
    $invoiceNo = 'INV' . date('ymd') . strtoupper(bin2hex(random_bytes(3)));
    $total     = number_format($finalPrice, 2, '.', '');
    $advanceS  = number_format($advance, 2, '.', '');
    $dueS      = number_format($finalPrice - $advance, 2, '.', '');
    $dueDate   = $order['due_date'];

    $stmt = $conn->prepare(
        "INSERT INTO invoices
            (admin_id, customer_id, order_id, invoice_no, total_amount, advance_paid, due_amount, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param('iiisssss', $adminId, $customerId, $orderId, $invoiceNo, $total, $advanceS, $dueS, $dueDate);
    $stmt->execute();
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    delete_payment_screenshot($screenshot);
    throw $e;
}

json_response(200, [
    'success' => true,
    'message' => 'Order accepted',
    'invoice_no' => $invoiceNo
]);
