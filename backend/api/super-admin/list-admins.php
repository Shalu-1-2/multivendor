<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

require_super_admin($conn);

$search = trim((string)($_GET['search'] ?? ''));
$status = (string)($_GET['status'] ?? 'all');
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = min(50, max(1, (int)($_GET['limit'] ?? 10)));
$offset = ($page - 1) * $limit;

$where  = [];
$types  = '';
$params = [];

if ($search !== '') {
    $where[] = "(name LIKE ? OR email LIKE ? OR mobile LIKE ? OR company_name LIKE ?)";
    $like = '%' . $search . '%';
    $types .= 'ssss';
    array_push($params, $like, $like, $like, $like);
}

if (in_array($status, ['active', 'blocked'], true)) {
    $where[] = "status = ?";
    $types .= 's';
    $params[] = $status;
}

$whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

// Total count
$stmt = $conn->prepare("SELECT COUNT(*) AS total FROM admins $whereSql");
if ($params) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$total = (int)$stmt->get_result()->fetch_assoc()['total'];
$stmt->close();

// Page data (password kabhi nahi bhejte)
$stmt = $conn->prepare(
    "SELECT id, name, email, mobile, company_name, address, city, pincode, status, created_at
     FROM admins $whereSql
     ORDER BY id DESC
     LIMIT ? OFFSET ?"
);
$dataTypes  = $types . 'ii';
$dataParams = array_merge($params, [$limit, $offset]);
$stmt->bind_param($dataTypes, ...$dataParams);
$stmt->execute();
$admins = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

json_response(200, [
    'success' => true,
    'admins'  => $admins,
    'pagination' => [
        'page'        => $page,
        'limit'       => $limit,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $limit))
    ]
]);
