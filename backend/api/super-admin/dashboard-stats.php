<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

require_super_admin($conn);

$row = $conn->query(
    "SELECT COUNT(*) AS total,
            COALESCE(SUM(status = 'active'), 0)  AS active,
            COALESCE(SUM(status = 'blocked'), 0) AS blocked
     FROM admins"
)->fetch_assoc();

$customers = (int)$conn->query("SELECT COUNT(*) AS c FROM customers")->fetch_assoc()['c'];
$products  = (int)$conn->query("SELECT COUNT(*) AS c FROM products")->fetch_assoc()['c'];
$orders    = (int)$conn->query("SELECT COUNT(*) AS c FROM orders")->fetch_assoc()['c'];

$recent = $conn->query(
    "SELECT id, name, company_name, status, created_at
     FROM admins ORDER BY id DESC LIMIT 5"
)->fetch_all(MYSQLI_ASSOC);

json_response(200, [
    'success' => true,
    'stats' => [
        'total_admins'   => (int)$row['total'],
        'active_admins'  => (int)$row['active'],
        'blocked_admins' => (int)$row['blocked'],
        'customers'      => $customers,
        'products'       => $products,
        'orders'         => $orders
    ],
    'recent_admins' => $recent
]);
