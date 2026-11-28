<?php
declare(strict_types=1);

/*
 * Shared setup for every API file: JSON output, CORS, session, helpers.
 * Production me: ALLOWED_ORIGINS badlo aur session cookie "secure" => true karo.
 */

ini_set('display_errors', '0');          // PHP warnings JSON ko kharab na karein
error_reporting(E_ALL);

const ALLOWED_ORIGINS = [
    'http://localhost:5173', 'http://127.0.0.1:5173',   // super-admin
    'http://localhost:5174', 'http://127.0.0.1:5174',   // admin
    'http://localhost:5175', 'http://127.0.0.1:5175',   // customer
];

function json_response(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

set_exception_handler(function (Throwable $e): void {
    error_log($e->getMessage());
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    json_response(500, [
        'success' => false,
        'message' => 'Server error. Please try again.'
    ]);
});

/** JSON header + CORS + method check. $methods e.g. ['POST'] */
function init_api(array $methods): void
{
    header('Content-Type: application/json; charset=utf-8');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $originAllowed = in_array($origin, ALLOWED_ORIGINS, true);

    if ($originAllowed) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Methods: ' . implode(', ', $methods) . ', OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    // Browser se aaya state-changing request sirf allowed origin se
    if ($method !== 'GET' && $origin !== '' && !$originAllowed) {
        json_response(403, ['success' => false, 'message' => 'Invalid origin']);
    }

    if (!in_array($method, $methods, true)) {
        json_response(405, ['success' => false, 'message' => 'Method not allowed']);
    }
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => false,      // HTTPS par true
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();
}

function get_json_input(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}
