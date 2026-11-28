<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

$stmt = $conn->prepare("SELECT COUNT(*) AS total FROM orders WHERE customer_id = ?");
$stmt->bind_param('i', $customerId);
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

$stmt = $conn->prepare(
    "SELECT o.id, o.order_no, o.status, o.final_price, o.created_at,
            a.company_name,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o
     JOIN admins a ON a.id = o.admin_id
     WHERE o.customer_id = ?
     ORDER BY o.id DESC
     LIMIT ? OFFSET ?"
);
$stmt->bind_param('iii', $customerId, $limit, $offset);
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
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
