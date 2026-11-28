<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

require_customer($conn);

$search = trim((string)($_GET['search'] ?? ''));
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

// Sirf active shops, jinke paas kam se kam ek product ho
$where  = ["a.status = 'active'",
           "EXISTS (SELECT 1 FROM products p WHERE p.admin_id = a.id AND p.is_active = 1)"];
$types  = '';
$params = [];

if ($search !== '') {
    $where[] = '(a.company_name LIKE ? OR a.city LIKE ?)';
    $like = '%' . $search . '%';
    $types .= 'ss';
    array_push($params, $like, $like);
}

$whereSql = 'WHERE ' . implode(' AND ', $where);

$stmt = $conn->prepare("SELECT COUNT(*) AS total FROM admins a $whereSql");
if ($params) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

$stmt = $conn->prepare(
    "SELECT a.id, a.company_name, a.city, a.pincode,
            (SELECT COUNT(*) FROM products p
              WHERE p.admin_id = a.id AND p.is_active = 1) AS product_count
     FROM admins a $whereSql
     ORDER BY a.company_name ASC
     LIMIT ? OFFSET ?"
);
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($types . 'ii', ...$dataParams);
$stmt->execute();
$shops = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

foreach ($shops as &$shop) {
    $shop['id'] = (int)$shop['id'];
    $shop['product_count'] = (int)$shop['product_count'];
}
unset($shop);

json_response(200, [
    'success' => true,
    'shops'   => $shops,
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
