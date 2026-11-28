<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];     // hamesha token se, frontend se kabhi nahi

$stmt = $conn->prepare(
    "SELECT
        (SELECT COUNT(*) FROM products
          WHERE admin_id = ? AND is_active = 1) AS products,
        (SELECT COUNT(*) FROM products
          WHERE admin_id = ? AND is_active = 1 AND stock_quantity <= low_stock_alert) AS low_stock,
        (SELECT COUNT(*) FROM orders
          WHERE admin_id = ? AND status = 'pending') AS pending_orders,
        (SELECT COUNT(*) FROM admin_customers
          WHERE admin_id = ? AND status = 'active') AS customers"
);
$stmt->bind_param('iiii', $adminId, $adminId, $adminId, $adminId);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

json_response(200, [
    'success' => true,
    'stats' => [
        'products'       => (int)$row['products'],
        'low_stock'      => (int)$row['low_stock'],
        'pending_orders' => (int)$row['pending_orders'],
        'customers'      => (int)$row['customers']
    ]
]);
