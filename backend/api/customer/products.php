<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

require_customer($conn);

$shopId = (int)($_GET['admin_id'] ?? 0);
$search = trim((string)($_GET['search'] ?? ''));
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

$stmt = $conn->prepare(
    "SELECT id, company_name, city, pincode FROM admins WHERE id = ? AND status = 'active' LIMIT 1"
);
$stmt->bind_param('i', $shopId);
$stmt->execute();
$shop = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$shop) {
    json_response(404, ['success' => false, 'message' => 'Shop not found']);
}

$where  = ['admin_id = ?', 'is_active = 1'];
$types  = 'i';
$params = [$shopId];

if ($search !== '') {
    $where[] = '(name LIKE ? OR brand LIKE ?)';
    $like = '%' . $search . '%';
    $types .= 'ss';
    array_push($params, $like, $like);
}

$whereSql = 'WHERE ' . implode(' AND ', $where);

$stmt = $conn->prepare("SELECT COUNT(*) AS total FROM products $whereSql");
$stmt->bind_param($types, ...$params);
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

$stmt = $conn->prepare(
    "SELECT id, name, brand, description, image, unit, stock_quantity, price_min, price_max
     FROM products $whereSql
     ORDER BY (stock_quantity > 0) DESC, name ASC
     LIMIT ? OFFSET ?"
);
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($types . 'ii', ...$dataParams);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$shop['id'] = (int)$shop['id'];

json_response(200, [
    'success'  => true,
    'shop'     => $shop,
    'products' => array_map('format_shop_product', $rows),
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
