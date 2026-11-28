<?php

/* Customer app ka login (token) check + token banane ka helper */

if (!function_exists('get_bearer_token')) {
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
}

/** Naya token banata hai (30 din). DB me sirf hash jata hai, asli token return hota hai. */
function issue_auth_token(mysqli $conn, string $userType, int $userId): string
{
    $conn->query("DELETE FROM auth_tokens WHERE expires_at < NOW()");

    $token     = bin2hex(random_bytes(32));
    $hash      = hash('sha256', $token);
    $userAgent = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);

    $stmt = $conn->prepare(
        "INSERT INTO auth_tokens (user_type, user_id, token_hash, user_agent, expires_at)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))"
    );
    $stmt->bind_param('siss', $userType, $userId, $hash, $userAgent);
    $stmt->execute();
    $stmt->close();

    return $token;
}

/**
 * Har protected Customer API me call karo.
 * Return: customer ki row (id, name, email, mobile, address, city, pincode, status, token_id)
 */
function require_customer(mysqli $conn): array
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
                c.id, c.name, c.email, c.mobile, c.address, c.city, c.pincode, c.status
         FROM auth_tokens t
         JOIN customers c ON c.id = t.user_id
         WHERE t.token_hash = ?
           AND t.user_type = 'customer'
           AND t.expires_at > NOW()
         LIMIT 1"
    );
    $stmt->bind_param('s', $hash);
    $stmt->execute();
    $customer = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$customer) {
        json_response(401, [
            'success' => false,
            'code'    => 'session_expired',
            'message' => 'Your session has expired. Please login again.'
        ]);
    }

    if ($customer['status'] !== 'active') {
        json_response(403, [
            'success' => false,
            'code'    => 'account_blocked',
            'message' => 'Your account has been blocked. Please contact support.'
        ]);
    }

    $tokenId = (int)$customer['token_id'];
    $stmt = $conn->prepare("UPDATE auth_tokens SET last_used_at = NOW() WHERE id = ?");
    $stmt->bind_param('i', $tokenId);
    $stmt->execute();
    $stmt->close();

    return $customer;
}
