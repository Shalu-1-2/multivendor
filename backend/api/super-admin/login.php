<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/rate_limit.php';

$data = get_json_input();

$email = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    json_response(422, ['success' => false, 'message' => 'Email and password are required']);
}

// Bahut galat koshish ho chuki ho to yahin rok do
rate_limit_check($conn, 'super_admin', $email);

$stmt = $conn->prepare(
    "SELECT id, name, email, password, status FROM super_admins WHERE email = ? LIMIT 1"
);
$stmt->bind_param('s', $email);
$stmt->execute();
$admin = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$admin || !password_verify($password, $admin['password'])) {
    rate_limit_fail($conn, 'super_admin', $email);
    json_response(401, ['success' => false, 'message' => 'Invalid email or password']);
}

if ($admin['status'] !== 'active') {
    json_response(403, ['success' => false, 'message' => 'Your account is blocked']);
}

rate_limit_clear($conn, 'super_admin', $email);

session_regenerate_id(true);

$_SESSION['super_admin_id'] = $admin['id'];
$_SESSION['super_admin_name'] = $admin['name'];
$_SESSION['super_admin_email'] = $admin['email'];
$_SESSION['role'] = 'super_admin';

json_response(200, [
    'success' => true,
    'message' => 'Login successful',
    'user' => [
        'id' => $admin['id'],
        'name' => $admin['name'],
        'email' => $admin['email']
    ]
]);
