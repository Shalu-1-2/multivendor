<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

$data = get_json_input();
$id   = (int)($data['id'] ?? 0);

$stmt = $conn->prepare("SELECT id FROM products WHERE id = ? AND admin_id = ? AND is_active = 1 LIMIT 1");
$stmt->bind_param('ii', $id, $adminId);
$stmt->execute();
$found = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$found) {
    json_response(404, ['success' => false, 'message' => 'Product not found']);
}

// Asli delete nahi karte: purane orders aur stock history sahi bani rehti hai
$stmt = $conn->prepare("UPDATE products SET is_active = 0 WHERE id = ? AND admin_id = ?");
$stmt->bind_param('ii', $id, $adminId);
$stmt->execute();
$stmt->close();

json_response(200, ['success' => true, 'message' => 'Product deleted']);
