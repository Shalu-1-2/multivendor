<?php

/* Products ke validation aur image upload ke shared helpers */

const PRODUCT_UNITS = ['box', 'packet', 'piece', 'case', 'carton', 'dozen'];

/** Text saaf karta hai. Khali ho to null (required ho to error). */
function clean_text($value, int $max, string $field, array &$errors, bool $required = false, int $min = 0): ?string
{
    $value = trim((string)$value);

    if ($value === '') {
        if ($required) {
            $errors[$field] = 'This field is required';
        }
        return null;
    }

    $length = mb_strlen($value);
    if ($length < $min || $length > $max) {
        $errors[$field] = "Must be between $min and $max characters";
        return null;
    }

    return $value;
}

/** Number (max 2 decimal) check karta hai. Khali ho to null (required ho to error). */
function clean_decimal($value, string $field, array &$errors, bool $required = false): ?string
{
    $value = trim((string)$value);

    if ($value === '') {
        if ($required) {
            $errors[$field] = 'This field is required';
        }
        return null;
    }

    if (!preg_match('/^[0-9]{1,10}(\.[0-9]{1,2})?$/', $value)) {
        $errors[$field] = 'Enter a valid number (up to 2 decimals)';
        return null;
    }

    return $value;
}

function clean_phone($value, string $field, array &$errors): ?string
{
    $value = trim((string)$value);

    if ($value === '') {
        return null;
    }

    if (!preg_match('/^[0-9+\-\s]{6,15}$/', $value)) {
        $errors[$field] = 'Enter a valid phone number';
        return null;
    }

    return $value;
}

/**
 * Upload hui image (field name "image") check karke uploads/products me save karta hai.
 * Return: "uploads/products/xxxx.jpg" ya null (image nahi aayi / error $errors me).
 */
function save_product_image(array &$errors): ?string
{
    if (!isset($_FILES['image']) || $_FILES['image']['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $file = $_FILES['image'];

    if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) {
        $errors['image'] = 'Image must be smaller than 2 MB';
        return null;
    }

    if ($file['error'] !== UPLOAD_ERR_OK) {
        $errors['image'] = 'Image upload failed. Please try again.';
        return null;
    }

    if ($file['size'] > 2 * 1024 * 1024) {
        $errors['image'] = 'Image must be smaller than 2 MB';
        return null;
    }

    // Asli file type dekhte hain (naam par bharosa nahi)
    $info = @getimagesize($file['tmp_name']);
    $allowed = [
        IMAGETYPE_JPEG => 'jpg',
        IMAGETYPE_PNG  => 'png',
        IMAGETYPE_WEBP => 'webp',
    ];

    if (!$info || !isset($allowed[$info[2]])) {
        $errors['image'] = 'Only JPG, PNG or WEBP images are allowed';
        return null;
    }

    $dir = __DIR__ . '/../uploads/products';
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
        $errors['image'] = 'Could not save the image';
        return null;
    }

    $name = bin2hex(random_bytes(16)) . '.' . $allowed[$info[2]];

    if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
        $errors['image'] = 'Could not save the image';
        return null;
    }

    return 'uploads/products/' . $name;
}

function delete_product_image(?string $relativePath): void
{
    if ($relativePath === null || strpos($relativePath, 'uploads/products/') !== 0) {
        return;
    }

    $path = __DIR__ . '/../uploads/products/' . basename($relativePath);

    if (is_file($path)) {
        @unlink($path);
    }
}

/** DB row ko API response ki shakal deta hai. */
function format_product(array $row): array
{
    return [
        'id'              => (int)$row['id'],
        'name'            => $row['name'],
        'brand'           => $row['brand'],
        'description'     => $row['description'],
        'image_url'       => $row['image'] ? '/' . $row['image'] : null,
        'unit'            => $row['unit'],
        'stock_quantity'  => $row['stock_quantity'],
        'low_stock_alert' => $row['low_stock_alert'],
        'price_min'       => $row['price_min'],
        'price_max'       => $row['price_max'],
        'min_sell_price'  => $row['min_sell_price'],
        'is_low'          => (float)$row['stock_quantity'] <= (float)$row['low_stock_alert'],
        'created_at'      => $row['created_at'],
    ];
}
