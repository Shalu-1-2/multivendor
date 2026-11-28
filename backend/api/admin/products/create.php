<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];

// Form multipart/form-data se aata hai (image ke liye), isliye $_POST
$errors = [];

$name        = clean_text($_POST['name'] ?? '', 150, 'name', $errors, true, 2);
$description = clean_text($_POST['description'] ?? '', 2000, 'description', $errors);
$brand       = clean_text($_POST['brand'] ?? '', 100, 'brand', $errors);

$unit = (string)($_POST['unit'] ?? 'box');
if (!in_array($unit, PRODUCT_UNITS, true)) {
    $errors['unit'] = 'Select a valid unit';
}

$quantity     = clean_decimal($_POST['quantity'] ?? '', 'quantity', $errors, true);
$lowAlert     = clean_decimal($_POST['low_stock_alert'] ?? '', 'low_stock_alert', $errors) ?? '0';
$priceMin     = clean_decimal($_POST['price_min'] ?? '', 'price_min', $errors);
$priceMax     = clean_decimal($_POST['price_max'] ?? '', 'price_max', $errors);
$minSellPrice = clean_decimal($_POST['min_sell_price'] ?? '', 'min_sell_price', $errors);

if ($priceMin !== null && $priceMax !== null && (float)$priceMin > (float)$priceMax) {
    $errors['price_max'] = 'Maximum price must be higher than minimum price';
}

$buyPrice        = clean_decimal($_POST['buy_price'] ?? '', 'buy_price', $errors);
$supplierName    = clean_text($_POST['supplier_name'] ?? '', 100, 'supplier_name', $errors);
$supplierCompany = clean_text($_POST['supplier_company'] ?? '', 150, 'supplier_company', $errors);
$supplierPhone   = clean_phone($_POST['supplier_phone'] ?? '', 'supplier_phone', $errors);

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$imagePath = save_product_image($errors);

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => $errors['image'],
        'errors'  => $errors
    ]);
}

$conn->begin_transaction();

try {
    $stmt = $conn->prepare(
        "INSERT INTO products
            (admin_id, name, description, brand, image, unit,
             stock_quantity, low_stock_alert, price_min, price_max, min_sell_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param(
        'issssssssss',
        $adminId, $name, $description, $brand, $imagePath, $unit,
        $quantity, $lowAlert, $priceMin, $priceMax, $minSellPrice
    );
    $stmt->execute();
    $productId = $conn->insert_id;
    $stmt->close();

    // Pehla stock entry (kis se kharida, kis rate par) history me jata hai
    if ((float)$quantity > 0) {
        $stmt = $conn->prepare(
            "INSERT INTO stock_movements
                (admin_id, product_id, type, quantity, buy_price,
                 supplier_name, supplier_company, supplier_phone, note)
             VALUES (?, ?, 'in', ?, ?, ?, ?, ?, 'Opening stock')"
        );
        $stmt->bind_param(
            'iisssss',
            $adminId, $productId, $quantity, $buyPrice,
            $supplierName, $supplierCompany, $supplierPhone
        );
        $stmt->execute();
        $stmt->close();
    }

    $conn->commit();
} catch (Throwable $e) {
    $conn->rollback();
    delete_product_image($imagePath);
    throw $e;
}

json_response(201, [
    'success' => true,
    'message' => 'Product added successfully',
    'id'      => $productId
]);
