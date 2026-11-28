<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

$stmt = $conn->prepare(
    "SELECT c.product_id, c.quantity, c.admin_id,
            p.name, p.brand, p.image, p.unit, p.price_min, p.price_max, p.stock_quantity,
            a.company_name
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     JOIN admins a   ON a.id = c.admin_id
     WHERE c.customer_id = ? AND p.is_active = 1 AND a.status = 'active'
     ORDER BY c.admin_id, c.id"
);
$stmt->bind_param('i', $customerId);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$shops = [];
$total = 0;

foreach ($rows as $r) {
    $adminId = (int)$r['admin_id'];

    if (!isset($shops[$adminId])) {
        $shops[$adminId] = [
            'admin_id'     => $adminId,
            'company_name' => $r['company_name'],
            'items'        => []
        ];
    }

    $shops[$adminId]['items'][] = [
        'product_id' => (int)$r['product_id'],
        'name'       => $r['name'],
        'brand'      => $r['brand'],
        'image_url'  => $r['image'] ? '/' . $r['image'] : null,
        'unit'       => $r['unit'],
        'quantity'   => (int)$r['quantity'],
        'price_min'  => $r['price_min'],
        'price_max'  => $r['price_max'],
        'in_stock'   => (float)$r['stock_quantity'] > 0
    ];

    $total++;
}

json_response(200, [
    'success'     => true,
    'shops'       => array_values($shops),
    'total_items' => $total
]);
