<?php
require_once 'vendor/autoload.php';
require_once 'config/Database.php';
require_once 'controllers/ChatbotController.php';
require_once 'models/Cita.php';
require_once 'models/HorarioMedico.php';
require_once 'models/Medico.php';
require_once 'models/Usuario.php';

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = trim($uri, '/');

error_log("🔍 URI recibida: '$uri'");

switch ($uri) {
    case 'chatbot':
    case 'chatbot-citas/chatbot':
        header('Content-Type: application/json');

        try {
            $database = new Database();
            $db = $database->connect();
            $controller = new ChatbotController($db);
            $input = json_decode(file_get_contents("php://input"), true);
            $action = $input['action'] ?? '';

            $methodMap = [
                'get_especialidades' => 'getEspecialidades',
                'get_medicos' => 'getMedicos',
                'get_horarios' => 'getHorarios',
                'crear_cita' => 'crearCita',
                'get_citas' => 'getCitas',
                'editar_cita' => 'editarCita',
                'actualizar_cita' => 'actualizarCita',
                'eliminar_cita' => 'eliminarCita',
                'confirmar_eliminar_cita' => 'confirmarEliminarCita',
                'get_franjas_disponibles' => 'getFranjasDisponibles',
                'get_dias_con_horario' => 'getDiasConHorario',
                'get_franjas_disponibles_edicion' => 'getFranjasDisponiblesEdicion',
            ];

            if (isset($methodMap[$action]) && method_exists($controller, $methodMap[$action])) {
                $methodName = $methodMap[$action];
                $response = $controller->$methodName();
            } else {
                http_response_code(400);
                $response = ['error' => 'Acción no válida'];
            }

            echo json_encode($response);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['error' => 'Error del servidor: ' . $e->getMessage()]);
        }
        break;
    case 'nlp':
    case 'chatbot-citas/nlp':
        require_once 'src/controllers/NlpController.php';
        break;
    default:
        require_once 'views/chatbot.php';
        break;
}
