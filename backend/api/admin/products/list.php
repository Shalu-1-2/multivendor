<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$search = trim((string)($_GET['search'] ?? ''));
$stock  = (string)($_GET['stock'] ?? 'all');
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

$where  = ['admin_id = ?', 'is_active = 1'];
$types  = 'i';
$params = [$adminId];

if ($search !== '') {
    $where[] = '(name LIKE ? OR brand LIKE ?)';
    $like = '%' . $search . '%';
    $types .= 'ss';
    array_push($params, $like, $like);
}

if ($stock === 'low') {
    $where[] = 'stock_quantity <= low_stock_alert';
}

$whereSql = 'WHERE ' . implode(' AND ', $where);

$stmt = $conn->prepare("SELECT COUNT(*) AS total FROM products $whereSql");
$stmt->bind_param($types, ...$params);
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

$stmt = $conn->prepare(
    "SELECT id, name, brand, description, image, unit, stock_quantity, low_stock_alert, price_min, price_max, min_sell_price, created_at
     FROM products $whereSql
     ORDER BY id DESC
     LIMIT ? OFFSET ?"
);
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($types . 'ii', ...$dataParams);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

json_response(200, [
    'success'  => true,
    'products' => array_map('format_product', $rows),
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
