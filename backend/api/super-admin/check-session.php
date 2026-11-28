<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);
start_session();

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../middleware/super_admin_auth.php';

$user = require_super_admin($conn);

json_response(200, [
    'success' => true,
    'message' => 'Session is valid',
    'user' => [
        'id' => $user['id'],
        'name' => $user['name'],
        'email' => $user['email']
    ]
]);
