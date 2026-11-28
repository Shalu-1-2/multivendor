<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/rate_limit.php';

$data = get_json_input();

$email    = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    json_response(422, ['success' => false, 'message' => 'Please enter your email and password.']);
}

// Bahut galat koshish ho chuki ho to yahin rok do
rate_limit_check($conn, 'admin', $email);

$stmt = $conn->prepare(
    "SELECT id, name, email, mobile, password, company_name, address, city, pincode, status
     FROM admins WHERE email = ? LIMIT 1"
);
$stmt->bind_param('s', $email);
$stmt->execute();
$admin = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$admin || !password_verify($password, $admin['password'])) {
    rate_limit_fail($conn, 'admin', $email);
    json_response(401, ['success' => false, 'message' => 'Invalid email or password.']);
}

if ($admin['status'] !== 'active') {
    json_response(403, [
        'success' => false,
        'code'    => 'account_blocked',
        'message' => 'Your account has been blocked. Please contact support.'
    ]);
}

rate_limit_clear($conn, 'admin', $email);

// Purane expire ho chuke tokens saaf
$conn->query("DELETE FROM auth_tokens WHERE expires_at < NOW()");

// Naya token (DB me sirf uska hash jata hai)
$token     = bin2hex(random_bytes(32));
$hash      = hash('sha256', $token);
$adminId   = (int)$admin['id'];
$userAgent = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);

$stmt = $conn->prepare(
    "INSERT INTO auth_tokens (user_type, user_id, token_hash, user_agent, expires_at)
     VALUES ('admin', ?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))"
);
$stmt->bind_param('iss', $adminId, $hash, $userAgent);
$stmt->execute();
$stmt->close();

unset($admin['password']);

json_response(200, [
    'success' => true,
    'message' => 'Login successful',
    'token'   => $token,
    'admin'   => $admin
]);
