<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin      = require_admin($conn);
$adminId    = (int)$admin['id'];
$customerId = (int)($_GET['id'] ?? 0);

/* Customer isi Admin ki list me hona chahiye (doosre Admin ka customer nahi dikhega) */
$stmt = $conn->prepare(
    "SELECT c.id, c.name, c.email, c.mobile, c.address, c.city, c.pincode,
            ac.status AS link_status, ac.created_at AS since
     FROM admin_customers ac
     JOIN customers c ON c.id = ac.customer_id
     WHERE ac.admin_id = ? AND ac.customer_id = ?
     LIMIT 1"
);
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$customer = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$customer) {
    json_response(404, ['success' => false, 'message' => 'Customer not found']);
}

/* Ginti: kitne orders, kitna bill bana (accept hue orders ka), kitna mila */
$stmt = $conn->prepare(
    "SELECT COUNT(*) AS total_orders,
            COALESCE(SUM(CASE WHEN status IN ('accepted', 'dispatched', 'delivered')
                              THEN final_price END), 0) AS billed
     FROM orders WHERE admin_id = ? AND customer_id = ?"
);
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$stats = $stmt->get_result()->fetch_assoc();
$stmt->close();

$stmt = $conn->prepare(
    "SELECT COALESCE(SUM(p.amount), 0) AS paid
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     WHERE o.admin_id = ? AND o.customer_id = ? AND p.status = 'confirmed'"
);
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$paid = $stmt->get_result()->fetch_assoc()['paid'];
$stmt->close();

$billed = (float)$stats['billed'];
$due    = max($billed - (float)$paid, 0);

/* Is customer ke orders (is Admin ke) */
$stmt = $conn->prepare(
    "SELECT o.id, o.order_no, o.status, o.final_price, o.created_at,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o
     WHERE o.admin_id = ? AND o.customer_id = ?
     ORDER BY o.id DESC
     LIMIT 50"
);
$stmt->bind_param('ii', $adminId, $customerId);
$stmt->execute();
$orders = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

foreach ($orders as &$order) {
    $order['id']         = (int)$order['id'];
    $order['item_count'] = (int)$order['item_count'];
}
unset($order);

$customer['id'] = (int)$customer['id'];

json_response(200, [
    'success'  => true,
    'customer' => $customer,
    'stats'    => [
        'total_orders' => (int)$stats['total_orders'],
        'billed'       => number_format($billed, 2, '.', ''),
        'paid'         => number_format((float)$paid, 2, '.', ''),
        'due'          => number_format($due, 2, '.', '')
    ],
    'orders'   => $orders
]);
