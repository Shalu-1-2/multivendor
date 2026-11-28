<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data      = get_json_input();
$productId = (int)($data['product_id'] ?? 0);

$errors = [];

$quantity        = clean_decimal($data['quantity'] ?? '', 'quantity', $errors, true);
$buyPrice        = clean_decimal($data['buy_price'] ?? '', 'buy_price', $errors);
$supplierName    = clean_text($data['supplier_name'] ?? '', 100, 'supplier_name', $errors);
$supplierCompany = clean_text($data['supplier_company'] ?? '', 150, 'supplier_company', $errors);
$supplierPhone   = clean_phone($data['supplier_phone'] ?? '', 'supplier_phone', $errors);
$note            = clean_text($data['note'] ?? '', 255, 'note', $errors);

if ($quantity !== null && (float)$quantity <= 0) {
    $errors['quantity'] = 'Quantity must be greater than 0';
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
    // Row lock: do log ek saath stock badhayein to bhi ginti sahi rahe
    $stmt = $conn->prepare(
        "SELECT id FROM products
         WHERE id = ? AND admin_id = ? AND is_active = 1
         FOR UPDATE"
    );
    $stmt->bind_param('ii', $productId, $adminId);
    $stmt->execute();
    $found = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$found) {
        $conn->rollback();
        json_response(404, ['success' => false, 'message' => 'Product not found']);
    }

    $stmt = $conn->prepare(
        "INSERT INTO stock_movements
            (admin_id, product_id, type, quantity, buy_price,
             supplier_name, supplier_company, supplier_phone, note)
         VALUES (?, ?, 'in', ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param(
        'iissssss',
        $adminId, $productId, $quantity, $buyPrice,
        $supplierName, $supplierCompany, $supplierPhone, $note
    );
    $stmt->execute();
    $stmt->close();

    $stmt = $conn->prepare(
        "UPDATE products SET stock_quantity = stock_quantity + ?
         WHERE id = ? AND admin_id = ?"
    );
    $stmt->bind_param('sii', $quantity, $productId, $adminId);
    $stmt->execute();
    $stmt->close();

    $stmt = $conn->prepare("SELECT stock_quantity FROM products WHERE id = ? AND admin_id = ?");
    $stmt->bind_param('ii', $productId, $adminId);
    $stmt->execute();
    $newStock = $stmt->get_result()->fetch_assoc()['stock_quantity'];
    $stmt->close();

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    throw $e;
}

json_response(200, [
    'success'        => true,
    'message'        => 'Stock added successfully',
    'stock_quantity' => $newStock
]);
