<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$search = trim((string)($_GET['search'] ?? ''));
$filter = (string)($_GET['filter'] ?? 'all');
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;

/* Har customer ke orders ki ginti */
$cntSub = "(SELECT customer_id, COUNT(*) AS cnt
            FROM orders WHERE admin_id = ? GROUP BY customer_id)";

/* Har customer ka baaki paisa (due): final price - confirmed payments.
   Sirf wo orders jo customer accept kar chuka hai. */
$dueSub = "(SELECT o.customer_id, SUM(o.final_price - COALESCE(p.paid, 0)) AS due
            FROM orders o
            LEFT JOIN (SELECT order_id, SUM(amount) AS paid
                       FROM payments WHERE status = 'confirmed' GROUP BY order_id) p
                   ON p.order_id = o.id
            WHERE o.admin_id = ?
              AND o.status IN ('accepted', 'dispatched', 'delivered')
              AND o.final_price IS NOT NULL
            GROUP BY o.customer_id)";

/* ---- Chips ke badge + total due ---- */
$stmt = $conn->prepare(
    "SELECT COUNT(*) AS total,
            COALESCE(SUM(ac.status = 'blocked'), 0) AS blocked,
            COALESCE(SUM(COALESCE(d.due, 0) > 0), 0) AS with_due,
            COALESCE(SUM(GREATEST(COALESCE(d.due, 0), 0)), 0) AS total_due
     FROM admin_customers ac
     LEFT JOIN $dueSub d ON d.customer_id = ac.customer_id
     WHERE ac.admin_id = ?"
);
$stmt->bind_param('ii', $adminId, $adminId);
$stmt->execute();
$counts = $stmt->get_result()->fetch_assoc();
$stmt->close();

/* ---- List ---- */
$where  = ['ac.admin_id = ?'];
$types  = 'iii';                       // cntSub, dueSub, where
$params = [$adminId, $adminId, $adminId];

if ($search !== '') {
    $where[] = '(c.name LIKE ? OR c.mobile LIKE ? OR c.city LIKE ?)';
    $like = '%' . $search . '%';
    $types .= 'sss';
    array_push($params, $like, $like, $like);
}

if ($filter === 'due') {
    $where[] = 'COALESCE(d.due, 0) > 0';
} elseif ($filter === 'blocked') {
    $where[] = "ac.status = 'blocked'";
}

$fromSql = "FROM admin_customers ac
            JOIN customers c ON c.id = ac.customer_id
            LEFT JOIN $cntSub oc ON oc.customer_id = c.id
            LEFT JOIN $dueSub d ON d.customer_id = c.id
            WHERE " . implode(' AND ', $where);

$stmt = $conn->prepare("SELECT COUNT(*) AS total $fromSql");
$stmt->bind_param($types, ...$params);
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

$stmt = $conn->prepare(
    "SELECT c.id, c.name, c.mobile, c.city, c.pincode,
            ac.status AS link_status,
            COALESCE(oc.cnt, 0) AS order_count,
            GREATEST(COALESCE(d.due, 0), 0) AS due_amount
     $fromSql
     ORDER BY due_amount DESC, c.name ASC
     LIMIT ? OFFSET ?"
);
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($types . 'ii', ...$dataParams);
$stmt->execute();
$customers = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

foreach ($customers as &$row) {
    $row['id']          = (int)$row['id'];
    $row['order_count'] = (int)$row['order_count'];
}
unset($row);

json_response(200, [
    'success'   => true,
    'customers' => $customers,
    'counts'    => [
        'total'     => (int)$counts['total'],
        'blocked'   => (int)$counts['blocked'],
        'with_due'  => (int)$counts['with_due'],
        'total_due' => $counts['total_due']
    ],
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
