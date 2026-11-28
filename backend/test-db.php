<?php

header("Content-Type: application/json");

require_once __DIR__ . "/config/db.php";

echo json_encode([
    "success" => true,
    "message" => "PHP API and MySQL connected successfully"
]);
