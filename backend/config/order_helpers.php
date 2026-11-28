<?php

/* Orders ke shared helpers (Admin aur Customer dono use karenge) */

require_once __DIR__ . '/storage.php';

/** Date (YYYY-MM-DD) check karta hai. Khali ho to null. */
function clean_date($value, string $field, array &$errors): ?string
{
    $value = trim((string)$value);

    if ($value === '') {
        return null;
    }

    if (!preg_match('/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/', $value, $m)
        || !checkdate((int)$m[2], (int)$m[3], (int)$m[1])) {
        $errors[$field] = 'Enter a valid date';
        return null;
    }

    return $value;
}

/** Link check karta hai (http/https). Khali ho to null. */
function clean_url($value, string $field, array &$errors): ?string
{
    $value = trim((string)$value);

    if ($value === '') {
        return null;
    }

    if (strlen($value) > 255
        || !preg_match('#^https?://#i', $value)
        || !filter_var($value, FILTER_VALIDATE_URL)) {
        $errors[$field] = 'Enter a valid link starting with http:// or https://';
        return null;
    }

    return $value;
}

/**
 * Order ke assign kiye hue stock ko wapas inventory me jodta hai.
 * Caller ki transaction ke andar call karo (order cancel / reject / customer decline par).
 */
function return_order_stock(mysqli $conn, int $orderId, int $adminId, string $note): void
{
    $stmt = $conn->prepare(
        "SELECT id, product_id, assigned_quantity
         FROM order_items
         WHERE order_id = ? AND assigned_quantity > 0 AND product_id IS NOT NULL"
    );
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    foreach ($rows as $row) {
        $itemId    = (int)$row['id'];
        $productId = (int)$row['product_id'];
        $qty       = $row['assigned_quantity'];

        $stmt = $conn->prepare(
            "UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ? AND admin_id = ?"
        );
        $stmt->bind_param('sii', $qty, $productId, $adminId);
        $stmt->execute();
        $stmt->close();

        $stmt = $conn->prepare(
            "INSERT INTO stock_movements (admin_id, product_id, type, quantity, order_id, note)
             VALUES (?, ?, 'return', ?, ?, ?)"
        );
        $stmt->bind_param('iisis', $adminId, $productId, $qty, $orderId, $note);
        $stmt->execute();
        $stmt->close();

        // Dobara wapas na ho, isliye assigned khali
        $stmt = $conn->prepare("UPDATE order_items SET assigned_quantity = NULL WHERE id = ?");
        $stmt->bind_param('i', $itemId);
        $stmt->execute();
        $stmt->close();
    }
}

const PAYMENT_METHODS = ['upi', 'bank_transfer', 'cash', 'cheque', 'other'];

/**
 * Payment ka screenshot (form field "screenshot") uploads/payments me save karta hai.
 * Return: "uploads/payments/xxxx.jpg" ya null (nahi aaya / error $errors me).
 */
function save_payment_screenshot(array &$errors): ?string
{
    if (!isset($_FILES['screenshot']) || $_FILES['screenshot']['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $file = $_FILES['screenshot'];

    if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) {
        $errors['screenshot'] = 'Screenshot must be smaller than 2 MB';
        return null;
    }

    if ($file['error'] !== UPLOAD_ERR_OK) {
        $errors['screenshot'] = 'Screenshot upload failed. Please try again.';
        return null;
    }

    if ($file['size'] > 2 * 1024 * 1024) {
        $errors['screenshot'] = 'Screenshot must be smaller than 2 MB';
        return null;
    }

    $info = @getimagesize($file['tmp_name']);
    $allowed = [
        IMAGETYPE_JPEG => 'jpg',
        IMAGETYPE_PNG  => 'png',
        IMAGETYPE_WEBP => 'webp',
    ];

    if (!$info || !isset($allowed[$info[2]])) {
        $errors['screenshot'] = 'Only JPG, PNG or WEBP images are allowed';
        return null;
    }

    try {
        $dir = storage_path('payments');     // web ke bahar ka private folder
    } catch (Throwable $e) {
        error_log($e->getMessage());
        $errors['screenshot'] = 'Could not save the screenshot';
        return null;
    }

    $name = bin2hex(random_bytes(16)) . '.' . $allowed[$info[2]];

    if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
        $errors['screenshot'] = 'Could not save the screenshot';
        return null;
    }

    return 'payments/' . $name;
}

function delete_payment_screenshot(?string $relativePath): void
{
    if ($relativePath === null) {
        return;
    }

    $path = resolve_payment_file($relativePath);

    if ($path !== null) {
        @unlink($path);
    }
}

/** Payment row ko API ke liye saaf shakal deta hai. */
function format_payment(array $row): array
{
    return [
        'id'             => (int)$row['id'],
        'amount'         => $row['amount'],
        'type'           => $row['type'],
        'method'         => $row['method'],
        'screenshot_url' => $row['screenshot'] ? signed_payment_screenshot_url((int)$row['id']) : null,
        'paid_on'        => $row['paid_on'],
        'submitted_by'   => $row['submitted_by'],
        'status'         => $row['status'],
        'note'           => $row['note'],
        'created_at'     => $row['created_at'],
    ];
}
