<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/rate_limit.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$data     = get_json_input();
$email    = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    json_response(422, ['success' => false, 'message' => 'Please enter your email and password.']);
}

// Bahut galat koshish ho chuki ho to yahin rok do
rate_limit_check($conn, 'customer', $email);

$stmt = $conn->prepare(
    "SELECT id, name, email, mobile, password, address, city, pincode, status
     FROM customers WHERE email = ? LIMIT 1"
);
$stmt->bind_param('s', $email);
$stmt->execute();
$customer = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$customer || !password_verify($password, $customer['password'])) {
    rate_limit_fail($conn, 'customer', $email);
    json_response(401, ['success' => false, 'message' => 'Invalid email or password.']);
}

if ($customer['status'] !== 'active') {
    json_response(403, [
        'success' => false,
        'code'    => 'account_blocked',
        'message' => 'Your account has been blocked. Please contact support.'
    ]);
}

rate_limit_clear($conn, 'customer', $email);

$token = issue_auth_token($conn, 'customer', (int)$customer['id']);
unset($customer['password']);

json_response(200, [
    'success'  => true,
    'message'  => 'Login successful',
    'token'    => $token,
    'customer' => $customer
]);
