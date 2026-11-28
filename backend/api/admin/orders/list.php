<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$filter = (string)($_GET['filter'] ?? 'all');
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

// Filter chips: kaun se status kis group me aate hain
$groups = [
    'pending'  => ['pending'],
    'awaiting' => ['awaiting_customer'],
    'active'   => ['accepted', 'dispatched'],
    'closed'   => ['delivered', 'rejected', 'cancelled'],
];

// Har group ki ginti (chips ke badge ke liye)
$stmt = $conn->prepare("SELECT status, COUNT(*) AS c FROM orders WHERE admin_id = ? GROUP BY status");
$stmt->bind_param('i', $adminId);
$stmt->execute();
$byStatus = [];
foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $row) {
    $byStatus[$row['status']] = (int)$row['c'];
}
$stmt->close();

$counts = ['all' => array_sum($byStatus)];
foreach ($groups as $key => $statuses) {
    $counts[$key] = 0;
    foreach ($statuses as $s) {
        $counts[$key] += $byStatus[$s] ?? 0;
    }
}

$where  = 'o.admin_id = ?';
$types  = 'i';
$params = [$adminId];

if (isset($groups[$filter])) {
    $statuses = $groups[$filter];
    $where .= ' AND o.status IN (' . implode(',', array_fill(0, count($statuses), '?')) . ')';
    $types .= str_repeat('s', count($statuses));
    $params = array_merge($params, $statuses);
}

$total = $filter !== 'all' && isset($groups[$filter]) ? $counts[$filter] : $counts['all'];

$stmt = $conn->prepare(
    "SELECT o.id, o.order_no, o.status, o.final_price, o.created_at,
            c.name AS customer_name, c.city AS customer_city,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     WHERE $where
     ORDER BY o.id DESC
     LIMIT ? OFFSET ?"
);
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($types . 'ii', ...$dataParams);
$stmt->execute();
$orders = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

foreach ($orders as &$order) {
    $order['id'] = (int)$order['id'];
    $order['item_count'] = (int)$order['item_count'];
}
unset($order);

json_response(200, [
    'success' => true,
    'orders'  => $orders,
    'counts'  => $counts,
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
