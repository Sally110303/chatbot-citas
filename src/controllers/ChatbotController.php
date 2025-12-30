<?php

namespace App\Controllers;

use App\Config\Database;
use App\Models\Cita;
use App\Models\HorarioMedico;
use App\Models\Medico;
use App\Models\Usuario;
use PDO;

$input = json_decode(file_get_contents("php://input"), true);
error_log("📦 Body recibido: " . file_get_contents("php://input"));
error_log("📦 Acción recibida: " . ($input['action'] ?? 'null'));

error_log("📡 ChatbotController.php fue llamado");
header('Content-Type: application/json');

require_once __DIR__ . '/../../vendor/autoload.php';

try {
    $db = (new Database())->connect();
} catch (\Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'No se pudo conectar a la base de datos.']);
    exit;
}

$input = json_decode(file_get_contents("php://input"), true);
$action = $input['action'] ?? '';

switch ($action) {
    case 'get_especialidades':
        $stmt = $db->query("SELECT DISTINCT especialidad FROM regionalclinic.medicos");
        $especialidades = $stmt->fetchAll(PDO::FETCH_COLUMN);
        echo json_encode($especialidades);
        break;

    case 'get_medicos':
        $especialidad = $input['especialidad'] ?? '';
        $medico = new Medico($db);
        $medicos = $medico->getByEspecialidad($especialidad);
        echo json_encode($medicos);
        break;

    case 'get_horarios':
        $id_medico = (int) ($input['id_medico'] ?? 0);
        $horario = new HorarioMedico($db);
        $horarios = $horario->getByMedico($id_medico);
        echo json_encode($horarios);
        break;

    case 'crear_cita':
        try {
            $dni = $input['dni'] ?? '';
            $celular = $input['celular'] ?? '';

            if (!$dni || !$celular) {
                echo json_encode(['error' => 'Faltan datos del paciente']);
                exit;
            }

            $usuario = new Usuario($db);
            $user = $usuario->getByDni($dni);

            if ($user) {
                $id_usuario = $user['id_usuario'];
            } else {
                $nombre = $input['nombre'] ?? 'Paciente';
                $apellido = $input['apellido'] ?? '';
                $id_usuario = $usuario->crearPaciente($dni, $celular, $nombre, $apellido);
            }

            $id_paciente = $usuario->getPacienteIdByUsuario($id_usuario);
            if (!$id_paciente) {
                $id_paciente = $usuario->crearPacienteTabla($id_usuario);
            }

            $cita = new Cita($db);
            $resultado = $cita->create([
                'id_paciente' => $id_paciente,
                'id_medico' => (int) $input['id_medico'],
                'tipo' => $input['tipo'],
                'fecha' => $input['fecha'],
                'hora' => $input['hora']
            ]);

            echo json_encode(['success' => $resultado]);
        } catch (\Exception $e) {
            http_response_code(500);
            error_log("❌ Error al crear cita: " . $e->getMessage());
            echo json_encode(['error' => $e->getMessage()]);
        }
        break;

    case 'get_citas':
        $dni = $input['dni'] ?? '';
        $usuario = new Usuario($db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            echo json_encode([]);
            exit;
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            echo json_encode([]);
            exit;
        }
        $cita = new Cita($db);
        $citas = $cita->getByPaciente((int) $id_paciente);
        echo json_encode($citas);
        break;

    case 'editar_cita':
        $dni = $input['dni'] ?? '';
        $usuario = new Usuario($db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            echo json_encode(['error' => 'Usuario no encontrado']);
            exit;
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            echo json_encode(['error' => 'No tienes citas registradas']);
            exit;
        }
        $cita = new Cita($db);
        $citas = $cita->getByPaciente((int) $id_paciente);
        echo json_encode($citas);
        break;

    case 'actualizar_cita':
        $id_cita = (int) ($input['id_cita'] ?? 0);
        $campos = $input['campos'] ?? [];
        if (!$id_cita || empty($campos)) {
            echo json_encode(['error' => 'Datos incompletos']);
            exit;
        }
        $cita = new Cita($db);
        $ok = $cita->actualizarCita($id_cita, $campos);
        echo json_encode(['success' => $ok]);
        break;

    case 'eliminar_cita':
        $dni = $input['dni'] ?? '';
        $usuario = new Usuario($db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            echo json_encode(['error' => 'Usuario no encontrado']);
            exit;
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            echo json_encode(['error' => 'No tienes citas registradas']);
            exit;
        }
        $cita = new Cita($db);
        $citas = $cita->getByPaciente((int) $id_paciente);
        echo json_encode($citas);
        break;

    case 'confirmar_eliminar_cita':
        $id_cita = (int) ($input['id_cita'] ?? 0);
        if (!$id_cita) {
            echo json_encode(['error' => 'ID de cita no válido']);
            exit;
        }
        $cita = new Cita($db);
        $ok = $cita->eliminarCita($id_cita);
        echo json_encode(['success' => $ok]);
        break;

    case 'get_franjas_disponibles':
        $id_medico = (int) ($input['id_medico'] ?? 0);
        $dia_semana = (int) ($input['dia_semana'] ?? 0);
        $fecha = $input['fecha'] ?? date('Y-m-d');

        // 1. Franjas disponibles
        $horario = new HorarioMedico($db);
        $franjas = $horario->getFranjasDisponibles($id_medico, $dia_semana, $fecha);

        // 2. Horas ocupadas
        $stmt = $db->prepare("SELECT hora::text FROM regionalclinic.citas WHERE id_medico = :id AND fecha = :fecha");
        $stmt->execute([':id' => $id_medico, ':fecha' => $fecha]);
        $ocupadas = $stmt->fetchAll(PDO::FETCH_COLUMN);

        // 3. Respuesta
        echo json_encode([
            'franjas' => $franjas,
            'ocupadas' => $ocupadas
        ]);
        exit;

    case 'get_dias_con_horario':
        $id_medico = (int) ($input['id_medico'] ?? 0);
        $mes = $input['mes'] ?? date('Y-m');   // formato 2025-12

        // 1. días que tiene bloques activos
        $sql = "SELECT DISTINCT dia_semana
                FROM regionalclinic.horarios_medico
                WHERE id_medico = :id AND activo = true";
        $stmt = $db->prepare($sql);
        $stmt->execute([':id' => $id_medico]);
        $diasSemana = $stmt->fetchAll(PDO::FETCH_COLUMN);   // [1,3,5]  lunes/miérc/viernes

        // 2. generamos los días del mes que caen en esos días
        $primerDia = date('Y-m-01', strtotime($mes));
        $ultimoDia = date('Y-m-t', strtotime($mes));
        $fecha = new \DateTime($primerDia);
        $dias = [];               // ['2025-12-02','2025-12-04'...]
        while ($fecha->format('Y-m-d') <= $ultimoDia) {
            $dw = (int) $fecha->format('N');   // 1=lunes ... 7=domingo
            if (in_array($dw, $diasSemana)) {
                $dias[] = $fecha->format('Y-m-d');
            }
            $fecha->add(new \DateInterval('P1D'));
        }
        echo json_encode($dias);
        break;

    case 'get_franjas_disponibles_edicion':
        $id_medico = (int) ($input['id_medico'] ?? 0);
        $dia_semana = (int) ($input['dia_semana'] ?? 0);
        $fecha = $input['fecha'] ?? date('Y-m-d');
        $id_cita_excluir = (int) ($input['id_cita'] ?? 0);   // ⬅️ importante

        // 1. Franjas teóricas
        $horario = new HorarioMedico($db);
        $franjas = $horario->getFranjasDisponiblesExcluyendo($id_medico, $dia_semana, $fecha, $id_cita_excluir);

        // 2. Horas ocupadas (sin contar la propia cita que se está editando)
        $stmt = $db->prepare(
            "SELECT hora::text
         FROM regionalclinic.citas
         WHERE id_medico = :id
           AND fecha = :fecha
           AND id_cita <> :id_cita"
        );
        $stmt->execute([
            ':id' => $id_medico,
            ':fecha' => $fecha,
            ':id_cita' => $id_cita_excluir
        ]);
        $ocupadas = $stmt->fetchAll(PDO::FETCH_COLUMN);

        echo json_encode([
            'franjas' => $franjas,
            'ocupadas' => $ocupadas
        ]);
        break;

    default:
        echo json_encode(['error' => 'Acción no válida']);
}
