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
$rawQty    = $data['quantity'] ?? null;

// quantity 0 = cart se hata do
if ((string)$rawQty === '0') {
    $stmt = $conn->prepare("DELETE FROM cart_items WHERE customer_id = ? AND product_id = ?");
    $stmt->bind_param('ii', $customerId, $productId);
    $stmt->execute();
    $stmt->close();

    json_response(200, ['success' => true, 'message' => 'Removed from cart']);
}

$quantity = clean_quantity($rawQty);

if ($quantity === null) {
    json_response(422, ['success' => false, 'message' => 'Enter a valid quantity (1 or more).']);
}

$stmt = $conn->prepare(
    "UPDATE cart_items SET quantity = ? WHERE customer_id = ? AND product_id = ?"
);
$stmt->bind_param('iii', $quantity, $customerId, $productId);
$stmt->execute();
$stmt->close();

json_response(200, ['success' => true, 'message' => 'Cart updated']);
