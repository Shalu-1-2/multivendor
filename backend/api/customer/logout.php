<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$token = get_bearer_token();

if ($token !== null) {
    $hash = hash('sha256', $token);
    $stmt = $conn->prepare("DELETE FROM auth_tokens WHERE token_hash = ? AND user_type = 'customer'");
    $stmt->bind_param('s', $hash);
    $stmt->execute();
    $stmt->close();
}

json_response(200, ['success' => true, 'message' => 'Logged out']);
