<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

$data      = get_json_input();
$productId = (int)($data['product_id'] ?? 0);
$quantity  = clean_quantity($data['quantity'] ?? 1);

if ($quantity === null) {
    json_response(422, ['success' => false, 'message' => 'Enter a valid quantity (1 or more).']);
}

$stmt = $conn->prepare(
    "SELECT p.id, p.admin_id, p.stock_quantity
     FROM products p
     JOIN admins a ON a.id = p.admin_id
     WHERE p.id = ? AND p.is_active = 1 AND a.status = 'active'
     LIMIT 1"
);
$stmt->bind_param('i', $productId);
$stmt->execute();
$product = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$product) {
    json_response(404, ['success' => false, 'message' => 'This product is no longer available.']);
}

if ((float)$product['stock_quantity'] <= 0) {
    json_response(422, ['success' => false, 'message' => 'This product is out of stock.']);
}

$adminId = (int)$product['admin_id'];

// Pehle se cart me ho to quantity jud jati hai
$stmt = $conn->prepare(
    "INSERT INTO cart_items (customer_id, admin_id, product_id, quantity)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + ?, 100000)"
);
$stmt->bind_param('iiiii', $customerId, $adminId, $productId, $quantity, $quantity);
$stmt->execute();
$stmt->close();

json_response(200, ['success' => true, 'message' => 'Added to cart']);
