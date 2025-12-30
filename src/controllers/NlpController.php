<?php

namespace App\Controllers;

use App\Services\NlpService;

// Enable error logging
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/../../php-errors.log');

error_log("NlpController.php: Script started");

try {
    // Check if vendor autoload exists
    $autoload_path = __DIR__ . '/../../vendor/autoload.php';
    if (!file_exists($autoload_path)) {
        throw new Exception("Autoload file not found at: " . $autoload_path);
    }
    require_once $autoload_path;
    error_log("NlpController.php: Autoloader included successfully.");

    // Check if NlpService class exists
    if (!class_exists('App\\Services\\NlpService')) {
        throw new Exception("NlpService class not found after including autoloader.");
    }
    error_log("NlpController.php: NlpService class is available.");

    $input = json_decode(file_get_contents("php://input"), true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception("Invalid JSON input: " . json_last_error_msg());
    }
    error_log("NlpController.php: Input JSON decoded successfully.");

    $message = $input['message'] ?? '';
    if (empty($message)) {
        throw new Exception("Input message is empty.");
    }
    error_log("NlpController.php: Message received: '$message'");

    $nlpService = new NlpService();
    error_log("NlpController.php: NlpService instantiated successfully.");

    $intent = $nlpService->getIntent($message);
    error_log("NlpController.php: Intent predicted: '$intent'");

    echo json_encode(['intent' => $intent]);
    error_log("NlpController.php: JSON response sent successfully.");

} catch (Exception $e) {
    error_log("NlpController.php: An error occurred: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Internal Server Error', 'message' => $e->getMessage()]);
}
