<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

$superAdmin = require_super_admin($conn);
$data = get_json_input();

$name        = trim((string)($data['name'] ?? ''));
$email       = strtolower(trim((string)($data['email'] ?? '')));
$mobileRaw   = preg_replace('/[\s\-]/', '', (string)($data['mobile'] ?? ''));
$password    = (string)($data['password'] ?? '');
$companyName = trim((string)($data['company_name'] ?? ''));
$address     = trim((string)($data['address'] ?? ''));
$city        = trim((string)($data['city'] ?? ''));
$pincode     = trim((string)($data['pincode'] ?? ''));

$errors = [];

if (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
    $errors['name'] = 'Name must be 2 to 100 characters';
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    $errors['email'] = 'Enter a valid email address';
}

$mobile = '';
if (preg_match('/^(?:\+?91|0)?([6-9][0-9]{9})$/', $mobileRaw, $m)) {
    $mobile = $m[1];                       // sirf 10 digit store hota hai
} else {
    $errors['mobile'] = 'Enter a valid 10 digit mobile number';
}

if (strlen($password) < 8 || strlen($password) > 72) {
    $errors['password'] = 'Password must be 8 to 72 characters';
}

if (mb_strlen($companyName) < 2 || mb_strlen($companyName) > 150) {
    $errors['company_name'] = 'Company name must be 2 to 150 characters';
}

if (mb_strlen($address) > 500) {
    $errors['address'] = 'Address is too long';
}

if (mb_strlen($city) > 80) {
    $errors['city'] = 'City is too long';
}

if ($pincode !== '' && !preg_match('/^[0-9]{6}$/', $pincode)) {
    $errors['pincode'] = 'Pincode must be 6 digits';
}

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$hash    = password_hash($password, PASSWORD_DEFAULT);
$address = $address !== '' ? $address : null;
$city    = $city !== '' ? $city : null;
$pincode = $pincode !== '' ? $pincode : null;
$by      = (int)$superAdmin['id'];

$stmt = $conn->prepare(
    "INSERT INTO admins
        (name, email, mobile, password, company_name, address, city, pincode, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
);
$stmt->bind_param(
    'ssssssssi',
    $name, $email, $mobile, $hash, $companyName, $address, $city, $pincode, $by
);

try {
    $stmt->execute();
} catch (mysqli_sql_exception $e) {
    if ((int)$e->getCode() === 1062) {      // duplicate email
        json_response(409, [
            'success' => false,
            'message' => 'This email is already registered',
            'errors'  => ['email' => 'This email is already registered']
        ]);
    }
    throw $e;
}

$newId = $conn->insert_id;
$stmt->close();

json_response(201, [
    'success' => true,
    'message' => 'Admin created successfully',
    'admin' => [
        'id'           => $newId,
        'name'         => $name,
        'email'        => $email,
        'mobile'       => $mobile,
        'company_name' => $companyName,
        'status'       => 'active'
    ]
]);
