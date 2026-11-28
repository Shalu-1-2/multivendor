<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../config/order_helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

/*
 * Body: { id, final_price, awb_number?, tracking_link?, expected_delivery_date?, due_date?,
 *         items: [{ item_id, assigned_quantity }] }
 * Accept = stock assign + shipping details + final price, sab ek saath.
 * Order "awaiting_customer" ban jata hai (customer ke accept ka intezaar).
 */
$data    = get_json_input();
$orderId = (int)($data['id'] ?? 0);
$errors  = [];

$finalPrice = clean_decimal($data['final_price'] ?? '', 'final_price', $errors, true);
if ($finalPrice !== null && (float)$finalPrice <= 0) {
    $errors['final_price'] = 'Final price must be greater than 0';
}

$awb      = clean_text($data['awb_number'] ?? '', 60, 'awb_number', $errors);
$tracking = clean_url($data['tracking_link'] ?? '', 'tracking_link', $errors);
$delivery = clean_date($data['expected_delivery_date'] ?? '', 'expected_delivery_date', $errors);
$dueDate  = clean_date($data['due_date'] ?? '', 'due_date', $errors);

$assign = [];
$rows   = is_array($data['items'] ?? null) ? $data['items'] : [];
foreach ($rows as $row) {
    $itemId = (int)($row['item_id'] ?? 0);
    $qty    = clean_decimal($row['assigned_quantity'] ?? '', 'item_' . $itemId, $errors, true);
    $assign[$itemId] = $qty;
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
    // Order lock: do baar accept na ho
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

    if ($order['status'] !== 'pending') {
        $conn->rollback();
        json_response(422, ['success' => false, 'message' => 'This order has already been processed.']);
    }

    $stmt = $conn->prepare(
        "SELECT id, product_id, product_name, quantity FROM order_items WHERE order_id = ?"
    );
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    $totalAssigned = 0.0;

    foreach ($items as $item) {
        $itemId = (int)$item['id'];

        if (!array_key_exists($itemId, $assign)) {
            $conn->rollback();
            json_response(422, ['success' => false, 'message' => 'Please set the stock quantity for every item.']);
        }

        $qty = (float)$assign[$itemId];

        if ($qty > (float)$item['quantity']) {
            $conn->rollback();
            json_response(422, [
                'success' => false,
                'message' => 'You cannot assign more than the ordered quantity for ' . $item['product_name'] . '.'
            ]);
        }

        $totalAssigned += $qty;
    }

    if ($totalAssigned <= 0) {
        $conn->rollback();
        json_response(422, ['success' => false, 'message' => 'Assign stock for at least one item.']);
    }

    foreach ($items as $item) {
        $itemId = (int)$item['id'];
        $qty    = $assign[$itemId];

        if ((float)$qty > 0) {
            if ($item['product_id'] === null) {
                $conn->rollback();
                json_response(422, [
                    'success' => false,
                    'message' => $item['product_name'] . ' no longer exists in your products.'
                ]);
            }

            $productId = (int)$item['product_id'];

            $stmt = $conn->prepare(
                "SELECT stock_quantity FROM products WHERE id = ? AND admin_id = ? FOR UPDATE"
            );
            $stmt->bind_param('ii', $productId, $adminId);
            $stmt->execute();
            $product = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if (!$product || (float)$product['stock_quantity'] < (float)$qty) {
                $conn->rollback();
                json_response(422, [
                    'success' => false,
                    'message' => 'Not enough stock for ' . $item['product_name'] .
                                 '. Available: ' . (float)($product['stock_quantity'] ?? 0)
                ]);
            }

            $stmt = $conn->prepare(
                "UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND admin_id = ?"
            );
            $stmt->bind_param('sii', $qty, $productId, $adminId);
            $stmt->execute();
            $stmt->close();

            $note = 'Order ' . $order['order_no'];
            $stmt = $conn->prepare(
                "INSERT INTO stock_movements (admin_id, product_id, type, quantity, order_id, note)
                 VALUES (?, ?, 'out', ?, ?, ?)"
            );
            $stmt->bind_param('iisis', $adminId, $productId, $qty, $orderId, $note);
            $stmt->execute();
            $stmt->close();
        }

        $stmt = $conn->prepare("UPDATE order_items SET assigned_quantity = ? WHERE id = ?");
        $stmt->bind_param('si', $qty, $itemId);
        $stmt->execute();
        $stmt->close();
    }

    $stmt = $conn->prepare(
        "UPDATE orders
         SET status = 'awaiting_customer', final_price = ?, awb_number = ?, tracking_link = ?,
             expected_delivery_date = ?, due_date = ?
         WHERE id = ? AND admin_id = ?"
    );
    $stmt->bind_param('sssssii', $finalPrice, $awb, $tracking, $delivery, $dueDate, $orderId, $adminId);
    $stmt->execute();
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(200, ['success' => true, 'message' => 'Order accepted and sent to the customer']);
