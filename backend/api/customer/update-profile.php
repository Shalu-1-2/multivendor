<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../config/profile_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer   = require_customer($conn);
$customerId = (int)$customer['id'];

/* Form multipart/form-data: name, mobile, address, city, pincode, image?, remove_image? */
$errors = [];

$name    = clean_text($_POST['name'] ?? '', 100, 'name', $errors, true, 2);
$address = clean_text($_POST['address'] ?? '', 500, 'address', $errors, true, 5);
$city    = clean_text($_POST['city'] ?? '', 80, 'city', $errors, true, 2);

$mobile = clean_mobile($_POST['mobile'] ?? '');
if ($mobile === null) {
    $errors['mobile'] = 'Enter a valid 10 digit mobile number';
}

$pincode = trim((string)($_POST['pincode'] ?? ''));
if (!preg_match('/^[0-9]{6}$/', $pincode)) {
    $errors['pincode'] = 'Pincode must be 6 digits';
}

if ($errors) {
    json_response(422, ['success' => false, 'message' => 'Please correct the highlighted fields', 'errors' => $errors]);
}

$stmt = $conn->prepare("SELECT profile_image FROM customers WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $customerId);
$stmt->execute();
$current = $stmt->get_result()->fetch_assoc()['profile_image'] ?? null;
$stmt->close();

$uploaded = save_profile_image($errors);

if ($errors) {
    json_response(422, ['success' => false, 'message' => $errors['image'], 'errors' => $errors]);
}

[$imageToStore, $imageToDelete] = decide_profile_image($current, $uploaded);

try {
    $stmt = $conn->prepare(
        "UPDATE customers
         SET name = ?, mobile = ?, address = ?, city = ?, pincode = ?, profile_image = ?
         WHERE id = ?"
    );
    $stmt->bind_param('ssssssi', $name, $mobile, $address, $city, $pincode, $imageToStore, $customerId);
    $stmt->execute();
    $stmt->close();
} catch (Throwable $e) {
    delete_profile_image($uploaded);
    throw $e;
}

delete_profile_image($imageToDelete);

json_response(200, ['success' => true, 'message' => 'Profile updated successfully']);
