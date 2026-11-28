<?php

require_once __DIR__ . '/../../config/bootstrap.php';

init_api(['GET']);

require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/invoice_pdf.php';
require_once __DIR__ . '/../../middleware/customer_auth.php';

$customer = require_customer($conn);
$orderId  = (int)($_GET['order_id'] ?? 0);

$data = load_invoice_data($conn, $orderId, null, (int)$customer['id']);

if (!$data) {
    json_response(404, ['success' => false, 'message' => 'Bill not found. It is created after you accept the order.']);
}

send_invoice_pdf(build_invoice_pdf($data), $data['invoice']['invoice_no']);
