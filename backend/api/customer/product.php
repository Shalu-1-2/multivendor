<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

require_customer($conn);

$id = (int)($_GET['id'] ?? 0);

$stmt = $conn->prepare(
    "SELECT p.id, p.name, p.brand, p.description, p.image, p.unit,
            p.stock_quantity, p.price_min, p.price_max,
            a.id AS shop_id, a.company_name, a.mobile, a.city
     FROM products p
     JOIN admins a ON a.id = p.admin_id
     WHERE p.id = ? AND p.is_active = 1 AND a.status = 'active'
     LIMIT 1"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row) {
    json_response(404, ['success' => false, 'message' => 'Product not found']);
}

json_response(200, [
    'success' => true,
    'product' => format_shop_product($row),
    'shop'    => [
        'id'           => (int)$row['shop_id'],
        'company_name' => $row['company_name'],
        'mobile'       => $row['mobile'],      // WhatsApp button ke liye
        'city'         => $row['city']
    ]
]);
