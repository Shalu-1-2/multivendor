<?php

require_once __DIR__ . '/../../../config/bootstrap.php';

init_api(['POST']);

require_once __DIR__ . '/../../../config/db.php';
require_once __DIR__ . '/../../../config/helpers.php';
require_once __DIR__ . '/../../../middleware/admin_auth.php';

$admin   = require_admin($conn);
$adminId = (int)$admin['id'];
$id      = (int)($_POST['id'] ?? 0);

$stmt = $conn->prepare(
    "SELECT image FROM products WHERE id = ? AND admin_id = ? AND is_active = 1 LIMIT 1"
);
$stmt->bind_param('ii', $id, $adminId);
$stmt->execute();
$existing = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$existing) {
    json_response(404, ['success' => false, 'message' => 'Product not found']);
}

$errors = [];

$name        = clean_text($_POST['name'] ?? '', 150, 'name', $errors, true, 2);
$description = clean_text($_POST['description'] ?? '', 2000, 'description', $errors);
$brand       = clean_text($_POST['brand'] ?? '', 100, 'brand', $errors);

$unit = (string)($_POST['unit'] ?? 'box');
if (!in_array($unit, PRODUCT_UNITS, true)) {
    $errors['unit'] = 'Select a valid unit';
}

$lowAlert     = clean_decimal($_POST['low_stock_alert'] ?? '', 'low_stock_alert', $errors) ?? '0';
$priceMin     = clean_decimal($_POST['price_min'] ?? '', 'price_min', $errors);
$priceMax     = clean_decimal($_POST['price_max'] ?? '', 'price_max', $errors);
$minSellPrice = clean_decimal($_POST['min_sell_price'] ?? '', 'min_sell_price', $errors);

if ($priceMin !== null && $priceMax !== null && (float)$priceMin > (float)$priceMax) {
    $errors['price_max'] = 'Maximum price must be higher than minimum price';
}

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => 'Please correct the highlighted fields',
        'errors'  => $errors
    ]);
}

$newImage = save_product_image($errors);

if ($errors) {
    json_response(422, [
        'success' => false,
        'message' => $errors['image'],
        'errors'  => $errors
    ]);
}

$imageToStore  = $existing['image'];
$imageToDelete = null;

if ($newImage !== null) {
    $imageToStore  = $newImage;
    $imageToDelete = $existing['image'];
} elseif (($_POST['remove_image'] ?? '') === '1') {
    $imageToStore  = null;
    $imageToDelete = $existing['image'];
}

try {
    $stmt = $conn->prepare(
        "UPDATE products
         SET name = ?, description = ?, brand = ?, image = ?, unit = ?,
             low_stock_alert = ?, price_min = ?, price_max = ?, min_sell_price = ?
         WHERE id = ? AND admin_id = ?"
    );
    $stmt->bind_param(
        'sssssssssii',
        $name, $description, $brand, $imageToStore, $unit,
        $lowAlert, $priceMin, $priceMax, $minSellPrice,
        $id, $adminId
    );
    $stmt->execute();
    $stmt->close();
} catch (Throwable $e) {
    delete_product_image($newImage);
    throw $e;
}

delete_product_image($imageToDelete);

json_response(200, ['success' => true, 'message' => 'Product updated successfully']);
