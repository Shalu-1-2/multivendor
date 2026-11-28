<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$data   = get_json_input();
$errors = [];

$name     = clean_text($data['name'] ?? '', 100, 'name', $errors, true, 2);
$address  = clean_text($data['address'] ?? '', 500, 'address', $errors, true, 5);
$city     = clean_text($data['city'] ?? '', 80, 'city', $errors, true, 2);
$password = (string)($data['password'] ?? '');

$email = strtolower(trim((string)($data['email'] ?? '')));
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    $errors['email'] = 'Enter a valid email address';
}

$mobile = clean_mobile($data['mobile'] ?? '');
if ($mobile === null) {
    $errors['mobile'] = 'Enter a valid 10 digit mobile number';
}

$pincode = trim((string)($data['pincode'] ?? ''));
if (!preg_match('/^[0-9]{6}$/', $pincode)) {
    $errors['pincode'] = 'Pincode must be 6 digits';
}

if (strlen($password) < 8 || strlen($password) > 72) {
    $errors['password'] = 'Password must be 8 to 72 characters';
}

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $conn->prepare(
    "INSERT INTO customers (name, email, mobile, password, address, city, pincode)
     VALUES (?, ?, ?, ?, ?, ?, ?)"
);
$stmt->bind_param('sssssss', $name, $email, $mobile, $hash, $address, $city, $pincode);

try {
    $stmt->execute();
} catch (mysqli_sql_exception $e) {
    if ((int)$e->getCode() === 1062) {
        json_response(409, [
            'success' => false,
            'message' => 'This email is already registered. Please login instead.',
            'errors'  => ['email' => 'This email is already registered']
        ]);
    }
    throw $e;
}

$customerId = (int)$conn->insert_id;
$stmt->close();

$token = issue_auth_token($conn, 'customer', $customerId);

json_response(201, [
    'success'  => true,
    'message'  => 'Account created successfully',
    'token'    => $token,
    'customer' => [
        'id' => $customerId, 'name' => $name, 'email' => $email, 'mobile' => $mobile,
        'address' => $address, 'city' => $city, 'pincode' => $pincode
    ]
]);
