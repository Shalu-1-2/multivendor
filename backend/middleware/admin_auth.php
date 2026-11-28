<?php

/** Authorization: Bearer <token> header se token nikalta hai (64 hex characters). */
function get_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';

    if ($header === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $value) {
            if (strtolower($name) === 'authorization') {
                $header = $value;
                break;
            }
        }
    }

    if (preg_match('/^Bearer\s+([A-Za-z0-9]{64})$/', trim($header), $m)) {
        return $m[1];
    }

    return null;
}

/**
 * Har protected Admin API me call karo.
 * Token valid + expire na hua ho + Admin abhi "active" ho, tabhi aage badhne deta hai.
 * Super Admin kisi ko block kare to uska agla hi request band ho jata hai.
 * Return: Admin ki row (id, name, email, mobile, company_name, address, city, pincode, status, token_id)
 */
function require_admin(mysqli $conn): array
{
    $token = get_bearer_token();

    if ($token === null) {
        json_response(401, [
            'success' => false,
            'code'    => 'unauthenticated',
            'message' => 'Please login to continue.'
        ]);
    }

    $hash = hash('sha256', $token);

    $stmt = $conn->prepare(
        "SELECT t.id AS token_id,
                a.id, a.name, a.email, a.mobile, a.company_name,
                a.address, a.city, a.pincode, a.status
         FROM auth_tokens t
         JOIN admins a ON a.id = t.user_id
         WHERE t.token_hash = ?
           AND t.user_type = 'admin'
           AND t.expires_at > NOW()
         LIMIT 1"
    );
    $stmt->bind_param('s', $hash);
    $stmt->execute();
    $admin = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$admin) {
        json_response(401, [
            'success' => false,
            'code'    => 'session_expired',
            'message' => 'Your session has expired. Please login again.'
        ]);
    }

    if ($admin['status'] !== 'active') {
        json_response(403, [
            'success' => false,
            'code'    => 'account_blocked',
            'message' => 'Your account has been blocked. Please contact support.'
        ]);
    }

    $tokenId = (int)$admin['token_id'];
    $stmt = $conn->prepare("UPDATE auth_tokens SET last_used_at = NOW() WHERE id = ?");
    $stmt->bind_param('i', $tokenId);
    $stmt->execute();
    $stmt->close();

    return $admin;
}
