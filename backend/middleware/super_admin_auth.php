<?php

/**
 * Har protected Super Admin API me call karo.
 * Session valid + account active na ho to 401 de deta hai.
 * Return: ['id' => .., 'name' => .., 'email' => ..]
 */
function require_super_admin(mysqli $conn): array
{
    $id = $_SESSION['super_admin_id'] ?? null;

    if (!$id || ($_SESSION['role'] ?? '') !== 'super_admin') {
        json_response(401, ['success' => false, 'message' => 'Not authenticated']);
    }

    $stmt = $conn->prepare(
        "SELECT id, name, email, status FROM super_admins WHERE id = ? LIMIT 1"
    );
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user || $user['status'] !== 'active') {
        $_SESSION = [];
        session_destroy();
        json_response(401, ['success' => false, 'message' => 'Account is inactive or blocked']);
    }

    return $user;
}
