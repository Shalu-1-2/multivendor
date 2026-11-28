<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/profile_helpers.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

$user = require_super_admin($conn);

$stmt = $conn->prepare("SELECT id, name, email, mobile, profile_image FROM super_admins WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $user['id']);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

json_response(200, [
    'success' => true,
    'profile' => [
        'id'                => (int)$row['id'],
        'name'              => $row['name'],
        'email'             => $row['email'],
        'mobile'            => $row['mobile'],
        'profile_image_url' => profile_image_url($row['profile_image'])
    ]
]);
