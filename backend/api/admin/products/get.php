<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];
$id      = (int)($_GET['id'] ?? 0);

$stmt = $conn->prepare(
    "SELECT id, name, brand, description, image, unit, stock_quantity, low_stock_alert, price_min, price_max, min_sell_price, created_at
     FROM products
     WHERE id = ? AND admin_id = ? AND is_active = 1
     LIMIT 1"
);
$stmt->bind_param('ii', $id, $adminId);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row) {
    json_response(404, ['success' => false, 'message' => 'Product not found']);
}

$stmt = $conn->prepare(
    "SELECT id, type, quantity, buy_price, supplier_name, supplier_company,
            supplier_phone, note, created_at
     FROM stock_movements
     WHERE admin_id = ? AND product_id = ?
     ORDER BY id DESC
     LIMIT 30"
);
$stmt->bind_param('ii', $adminId, $id);
$stmt->execute();
$history = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

json_response(200, [
    'success' => true,
    'product' => format_product($row),
    'history' => $history
]);
