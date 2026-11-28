<?php

/*
 * Private files (payment screenshots). Ye folder web ke bahar hota hai:
 *   MultiVendor/storage/   (backend folder ke bagal me, uske andar nahi)
 * Isliye in files ka seedha link nahi chalta. Sirf signed (time-limited) link se khulti hain.
 */

function storage_path(string $sub = ''): string
{
    $base = dirname(__DIR__, 2) . '/storage';
    $dir  = $sub === '' ? $base : $base . '/' . $sub;

    if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
        throw new RuntimeException('Could not create the storage folder: ' . $dir);
    }

    return $dir;
}

/** Link par sign karne ki gupt chabi. Pehli baar apne aap ban jati hai (storage/secret.key). */
function file_signing_key(): string
{
    static $key = null;

    if ($key !== null) {
        return $key;
    }

    $file = storage_path() . '/secret.key';

    if (!is_file($file)) {
        file_put_contents($file, bin2hex(random_bytes(32)), LOCK_EX);
        @chmod($file, 0600);
    }

    $key = trim((string)file_get_contents($file));

    if (strlen($key) < 32) {
        throw new RuntimeException('The signing key is invalid. Delete storage/secret.key and try again.');
    }

    return $key;
}

function sign_file_token(string $type, int $id, int $expires): string
{
    return hash_hmac('sha256', $type . '|' . $id . '|' . $expires, file_signing_key());
}

/** Payment screenshot ka 15 minute chalne wala link (sirf login wale ko API deti hai). */
function signed_payment_screenshot_url(int $paymentId, int $ttlSeconds = 900): string
{
    $expires = time() + $ttlSeconds;

    return '/api/files/payment-screenshot.php?id=' . $paymentId
        . '&exp=' . $expires
        . '&sig=' . sign_file_token('payment', $paymentId, $expires);
}

/** DB me rakhe path se asli file ka path. Purane ("uploads/payments/") aur naye ("payments/") dono. */
function resolve_payment_file(string $relative): ?string
{
    $relative = str_replace('\\', '/', $relative);

    if (strpos($relative, '..') !== false) {
        return null;
    }

    if (strpos($relative, 'payments/') === 0) {
        $path = storage_path('payments') . '/' . basename($relative);
    } elseif (strpos($relative, 'uploads/payments/') === 0) {
        $path = __DIR__ . '/../uploads/payments/' . basename($relative);   // purani files
    } else {
        return null;
    }

    return is_file($path) ? $path : null;
}
