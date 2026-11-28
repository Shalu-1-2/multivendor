<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/profile_helpers.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer = require_customer($conn);
unset($customer['token_id']);

// Photo alag query se: profile.sql abhi na chali ho to bhi app band na ho (bas photo nahi dikhegi)
$customer['profile_image_url'] = null;

try {
    $customerId = (int)$customer['id'];
    $stmt = $conn->prepare("SELECT profile_image FROM customers WHERE id = ? LIMIT 1");
    $stmt->bind_param('i', $customerId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    $customer['profile_image_url'] = profile_image_url($row['profile_image'] ?? null);
} catch (Throwable $e) {
    error_log('Profile photo column missing? Import backend/sql/profile.sql. ' . $e->getMessage());
}

json_response(200, ['success' => true, 'customer' => $customer]);
