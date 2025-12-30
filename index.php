<?php
require_once 'vendor/autoload.php';

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = trim($uri, '/');

error_log("🔍 URI recibida: '$uri'");

switch ($uri) {
    case 'chatbot':
    case 'chatbot-citas/chatbot':
        require_once 'src/controllers/ChatbotController.php';
        break;
    case 'nlp':
    case 'chatbot-citas/nlp':
        require_once 'src/controllers/NlpController.php';
        break;
    default:
        require_once 'views/chatbot.php';
        break;
}