<?php

/* Profile photo ke helpers (Super Admin, Admin, Customer teeno use karte hain) */

/**
 * Form field "image" se aayi photo ko uploads/profiles me save karta hai.
 * Return: "uploads/profiles/xxxx.jpg" ya null (nahi aayi / error $errors me).
 */
function save_profile_image(array &$errors): ?string
{
    if (!isset($_FILES['image']) || $_FILES['image']['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $file = $_FILES['image'];

    if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) {
        $errors['image'] = 'Photo must be smaller than 2 MB';
        return null;
    }

    if ($file['error'] !== UPLOAD_ERR_OK) {
        $errors['image'] = 'Photo upload failed. Please try again.';
        return null;
    }

    if ($file['size'] > 2 * 1024 * 1024) {
        $errors['image'] = 'Photo must be smaller than 2 MB';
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
        $errors['image'] = 'Only JPG, PNG or WEBP photos are allowed';
        return null;
    }

    $dir = __DIR__ . '/../uploads/profiles';
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
        $errors['image'] = 'Could not save the photo';
        return null;
    }

    $name = bin2hex(random_bytes(16)) . '.' . $allowed[$info[2]];

    if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
        $errors['image'] = 'Could not save the photo';
        return null;
    }

    return 'uploads/profiles/' . $name;
}

function delete_profile_image(?string $relativePath): void
{
    if ($relativePath === null || strpos($relativePath, 'uploads/profiles/') !== 0) {
        return;
    }

    $path = __DIR__ . '/../uploads/profiles/' . basename($relativePath);

    if (is_file($path)) {
        @unlink($path);
    }
}

function profile_image_url(?string $relativePath): ?string
{
    return $relativePath ? '/' . $relativePath : null;
}

/**
 * Nayi photo / hatayi gayi photo ka faisla.
 * Return: [kya DB me rakhna hai, kya file hatani hai]
 */
function decide_profile_image(?string $current, ?string $uploaded): array
{
    if ($uploaded !== null) {
        return [$uploaded, $current];
    }

    if (($_POST['remove_image'] ?? '') === '1') {
        return [null, $current];
    }

    return [$current, null];
}
