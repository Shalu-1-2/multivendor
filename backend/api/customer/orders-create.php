<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

/*
 * Body: { admin_id, note?, items?: [{product_id, quantity}] }
 *   items di ho  -> seedha order ("Order Now")
 *   items na ho  -> us shop ka cart order ban jata hai
 */
$data    = get_json_input();
$adminId = (int)($data['admin_id'] ?? 0);

$errors = [];
$note   = clean_text($data['note'] ?? '', 255, 'note', $errors);

if ($errors) {
    json_response(422, ['success' => false, 'message' => 'Note is too long', 'errors' => $errors]);
}

// Shop active honi chahiye
$stmt = $conn->prepare("SELECT id FROM admins WHERE id = ? AND status = 'active' LIMIT 1");
$stmt->bind_param('i', $adminId);
$stmt->execute();
$shop = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$shop) {
    json_response(404, ['success' => false, 'message' => 'This shop is not available.']);
}

// Shop ne is customer ko block kiya ho to order nahi
$stmt = $conn->prepare(
    "SELECT status FROM admin_customers WHERE admin_id = ? AND customer_id = ? LIMIT 1"
);
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$link = $stmt->get_result()->fetch_assoc();
$stmt->close();

if ($link && $link['status'] === 'blocked') {
    json_response(403, ['success' => false, 'message' => 'This shop is not accepting orders from you.']);
}

// Order ke items taiyar karo: [product_id => quantity]
$fromCart = !isset($data['items']);
$wanted   = [];

if ($fromCart) {
    $stmt = $conn->prepare("SELECT product_id, quantity FROM cart_items WHERE customer_id = ? AND admin_id = ?");
    $stmt->bind_param('ii', $customerId, $adminId);
    $stmt->execute();
    foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $row) {
        $wanted[(int)$row['product_id']] = (int)$row['quantity'];
    }
    $stmt->close();
} else {
    $items = is_array($data['items']) ? $data['items'] : [];

    if (count($items) > 50) {
        json_response(422, ['success' => false, 'message' => 'Too many items in one order.']);
    }

    foreach ($items as $item) {
        $pid = (int)($item['product_id'] ?? 0);
        $qty = clean_quantity($item['quantity'] ?? null);

        if ($pid <= 0 || $qty === null) {
            json_response(422, ['success' => false, 'message' => 'Enter a valid quantity (1 or more).']);
        }

        $wanted[$pid] = ($wanted[$pid] ?? 0) + $qty;
    }
}

if (!$wanted) {
    json_response(422, ['success' => false, 'message' => 'Your cart is empty.']);
}

// Sab products isi shop ke, active aur stock me hone chahiye
$ids          = array_keys($wanted);
$placeholders = implode(',', array_fill(0, count($ids), '?'));

$stmt = $conn->prepare(
    "SELECT id, name, unit, stock_quantity FROM products
     WHERE admin_id = ? AND is_active = 1 AND id IN ($placeholders)"
);
$stmt->bind_param('i' . str_repeat('i', count($ids)), $adminId, ...$ids);
$stmt->execute();
$products = [];
foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $row) {
    $products[(int)$row['id']] = $row;
}
$stmt->close();

foreach ($wanted as $pid => $qty) {
    if (!isset($products[$pid])) {
        json_response(422, ['success' => false, 'message' => 'Some items are no longer available. Please review your order.']);
    }
    if ((float)$products[$pid]['stock_quantity'] <= 0) {
        json_response(422, [
            'success' => false,
            'message' => $products[$pid]['name'] . ' is out of stock. Please remove it and try again.'
        ]);
    }
}

$conn->begin_transaction();

try {
    $orderId = 0;
    $orderNo = '';

    for ($attempt = 0; $attempt < 3; $attempt++) {
        $orderNo = 'ORD' . date('ymd') . strtoupper(bin2hex(random_bytes(3)));

        try {
            $stmt = $conn->prepare(
                "INSERT INTO orders (admin_id, customer_id, order_no, status, customer_note)
                 VALUES (?, ?, ?, 'pending', ?)"
            );
            $stmt->bind_param('iiss', $adminId, $customerId, $orderNo, $note);
            $stmt->execute();
            $orderId = (int)$conn->insert_id;
            $stmt->close();
            break;
        } catch (mysqli_sql_exception $e) {
            if ((int)$e->getCode() !== 1062 || $attempt === 2) {
                throw $e;
            }
        }
    }

    $stmt = $conn->prepare(
        "INSERT INTO order_items (order_id, product_id, product_name, unit, quantity)
         VALUES (?, ?, ?, ?, ?)"
    );
    foreach ($wanted as $pid => $qty) {
        $name = $products[$pid]['name'];
        $unit = $products[$pid]['unit'];
        $stmt->bind_param('iissi', $orderId, $pid, $name, $unit, $qty);
        $stmt->execute();
    }
    $stmt->close();

    // Is shop ki customer list me jodo (pehli baar ho to)
    $stmt = $conn->prepare("INSERT IGNORE INTO admin_customers (admin_id, customer_id) VALUES (?, ?)");
    $stmt->bind_param('ii', $adminId, $customerId);
    $stmt->execute();
    $stmt->close();

    if ($fromCart) {
        $stmt = $conn->prepare("DELETE FROM cart_items WHERE customer_id = ? AND admin_id = ?");
        $stmt->bind_param('ii', $customerId, $adminId);
        $stmt->execute();
        $stmt->close();
    }

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(201, [
    'success' => true,
    'message' => 'Order placed successfully',
    'order'   => ['id' => $orderId, 'order_no' => $orderNo]
]);
