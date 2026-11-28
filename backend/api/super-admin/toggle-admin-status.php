
<?php

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "message" => "Only POST method is allowed"
    ]);
    exit;
}

session_set_cookie_params([
    "lifetime" => 0,
    "path" => "/",
    "secure" => false,
    "httponly" => true,
    "samesite" => "Lax"
]);

session_start();

if (
    !isset($_SESSION["super_admin_id"]) ||
    !isset($_SESSION["role"]) ||
    $_SESSION["role"] !== "super_admin"
) {
    http_response_code(401);
    echo json_encode([
        "success" => false,
        "message" => "Unauthorized. Please login again."
    ]);
    exit;
}

require_once "../../config/db.php";

$data = json_decode(file_get_contents("php://input"), true);

$admin_id = filter_var(
    $data["admin_id"] ?? null,
    FILTER_VALIDATE_INT
);

$status = $data["status"] ?? "";

if (!$admin_id || !in_array($status, ["active", "blocked"], true)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid admin ID or status"
    ]);
    exit;
}

try {

    $stmt = $conn->prepare(
        "UPDATE admins SET status = ? WHERE id = ?"
    );

    $stmt->bind_param("si", $status, $admin_id);
    $stmt->execute();

    if ($stmt->affected_rows === 0) {

        $check = $conn->prepare(
            "SELECT id, status FROM admins WHERE id = ?"
        );

        $check->bind_param("i", $admin_id);
        $check->execute();

        $result = $check->get_result();

        if ($result->num_rows === 0) {
            http_response_code(404);

            echo json_encode([
                "success" => false,
                "message" => "Admin not found"
            ]);
            exit;
        }
    }

    echo json_encode([
        "success" => true,
        "message" => "Admin status updated successfully",
        "status" => $status
    ]);

} catch (mysqli_sql_exception $e) {

    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Unable to update admin status"
    ]);
}
