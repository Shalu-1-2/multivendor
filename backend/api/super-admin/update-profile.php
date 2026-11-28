<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
require_once __DIR__ . '/../../config/customer_helpers.php';
require_once __DIR__ . '/../../config/profile_helpers.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

$user   = require_super_admin($conn);
$userId = (int)$user['id'];

/* Form multipart/form-data (photo ke liye): name, mobile, image?, remove_image? */
$errors = [];

$name = clean_text($_POST['name'] ?? '', 100, 'name', $errors, true, 2);

$mobileRaw = trim((string)($_POST['mobile'] ?? ''));
$mobile    = null;
if ($mobileRaw !== '') {
    $mobile = clean_mobile($mobileRaw);
    if ($mobile === null) {
        $errors['mobile'] = 'Enter a valid 10 digit mobile number';
    }
}

if ($errors) {
    json_response(422, ['success' => false, 'message' => 'Please correct the highlighted fields', 'errors' => $errors]);
}

$stmt = $conn->prepare("SELECT profile_image FROM super_admins WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $userId);
$stmt->execute();
$current = $stmt->get_result()->fetch_assoc()['profile_image'] ?? null;
$stmt->close();

$uploaded = save_profile_image($errors);

if ($errors) {
    json_response(422, ['success' => false, 'message' => $errors['image'], 'errors' => $errors]);
}

[$imageToStore, $imageToDelete] = decide_profile_image($current, $uploaded);

try {
    $stmt = $conn->prepare("UPDATE super_admins SET name = ?, mobile = ?, profile_image = ? WHERE id = ?");
    $stmt->bind_param('sssi', $name, $mobile, $imageToStore, $userId);
    $stmt->execute();
    $stmt->close();
} catch (Throwable $e) {
    delete_profile_image($uploaded);
    throw $e;
}

delete_profile_image($imageToDelete);

json_response(200, [
    'success' => true,
    'message' => 'Profile updated successfully',
    'profile' => [
        'id'                => $userId,
        'name'              => $name,
        'email'             => $user['email'],
        'mobile'            => $mobile,
        'profile_image_url' => profile_image_url($imageToStore)
    ]
]);
