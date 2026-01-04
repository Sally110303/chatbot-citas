<?php

namespace App\Controllers; 

use App\Models\Cita;
use App\Models\HorarioMedico;
use App\Models\Medico;
use App\Models\Usuario;

class ChatbotController {
    private $db;
    private $input;

    public function __construct($db) {
        $this->db = $db;
        $this->input = json_decode(file_get_contents("php://input"), true);
    }

    public function getEspecialidades() {
        $medico = new Medico($this->db);
        return $medico->getEspecialidades();
    }

    public function getMedicos() {
        $especialidad = $this->input['especialidad'] ?? '';
        $medico = new Medico($this->db);
        return $medico->getByEspecialidad($especialidad);
    }

    public function getHorarios() {
        $id_medico = (int) ($this->input['id_medico'] ?? 0);
        $horario = new HorarioMedico($this->db);
        return $horario->getByMedico($id_medico);
    }

    public function crearCita() {
        try {
            $dni = $this->input['dni'] ?? '';
            $celular = $this->input['celular'] ?? '';

            if (!$dni || !$celular) {
                return ['error' => 'Faltan datos del paciente'];
            }

            $usuario = new Usuario($this->db);
            $user = $usuario->getByDni($dni);

            if ($user) {
                $id_usuario = $user['id_usuario'];
            } else {
                $nombre = $this->input['nombre'] ?? 'Paciente';
                $apellido = $this->input['apellido'] ?? '';
                $id_usuario = $usuario->crearPaciente($dni, $celular, $nombre, $apellido);
            }

            $id_paciente = $usuario->getPacienteIdByUsuario($id_usuario);
            if (!$id_paciente) {
                $id_paciente = $usuario->crearPacienteTabla($id_usuario);
            }

            $cita = new Cita($this->db);
            $resultado = $cita->create([
                'id_paciente' => $id_paciente,
                'id_medico' => (int) $this->input['id_medico'],
                'tipo' => $this->input['tipo'],
                'fecha' => $this->input['fecha'],
                'hora' => $this->input['hora']
            ]);

            return ['success' => $resultado];
        } catch (\Exception $e) {
            http_response_code(500);
            error_log("❌ Error al crear cita: " . $e->getMessage());
            return ['error' => $e->getMessage()];
        }
    }

    public function getCitas() {
        $dni = $this->input['dni'] ?? '';
        $usuario = new Usuario($this->db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            return [];
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            return [];
        }
        $cita = new Cita($this->db);
        return $cita->getByPaciente((int) $id_paciente);
    }

    public function editarCita() {
        $dni = $this->input['dni'] ?? '';
        $usuario = new Usuario($this->db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            return ['error' => 'Usuario no encontrado'];
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            return ['error' => 'No tienes citas registradas'];
        }
        $cita = new Cita($this->db);
        return $cita->getByPaciente((int) $id_paciente);
    }

    public function actualizarCita() {
        $id_cita = (int) ($this->input['id_cita'] ?? 0);
        $campos = $this->input['campos'] ?? [];
        if (!$id_cita || empty($campos)) {
            return ['error' => 'Datos incompletos'];
        }
        $cita = new Cita($this->db);
        $ok = $cita->actualizarCita($id_cita, $campos);
        return ['success' => $ok];
    }

    public function eliminarCita() {
        $dni = $this->input['dni'] ?? '';
        $usuario = new Usuario($this->db);
        $user = $usuario->getByDni($dni);
        if (!$user) {
            return ['error' => 'Usuario no encontrado'];
        }
        $id_paciente = $usuario->getPacienteIdByUsuario($user['id_usuario']);
        if (!$id_paciente || !is_numeric($id_paciente)) {
            return ['error' => 'No tienes citas registradas'];
        }
        $cita = new Cita($this->db);
        return $cita->getByPaciente((int) $id_paciente);
    }

    public function confirmarEliminarCita() {
        $id_cita = (int) ($this->input['id_cita'] ?? 0);
        if (!$id_cita) {
            return ['error' => 'ID de cita no válido'];
        }
        $cita = new Cita($this->db);
        $ok = $cita->eliminarCita($id_cita);
        return ['success' => $ok];
    }

    public function getFranjasDisponibles() {
        $id_medico = (int) ($this->input['id_medico'] ?? 0);
        $dia_semana = (int) ($this->input['dia_semana'] ?? 0);
        $fecha = $this->input['fecha'] ?? date('Y-m-d');

        $horario = new HorarioMedico($this->db);
        $franjas = $horario->getFranjasDisponibles($id_medico, $dia_semana, $fecha);

        $cita = new Cita($this->db);
        $ocupadas = $cita->getHorasOcupadas($id_medico, $fecha);

        return [
            'franjas' => $franjas,
            'ocupadas' => $ocupadas
        ];
    }

    public function getDiasConHorario() {
        $id_medico = (int) ($this->input['id_medico'] ?? 0);
        $mes = $this->input['mes'] ?? date('Y-m');

        $horario = new HorarioMedico($this->db);
        return $horario->getDiasConHorario($id_medico, $mes);
    }

    public function getFranjasDisponiblesEdicion() {
        $id_medico = (int) ($this->input['id_medico'] ?? 0);
        $dia_semana = (int) ($this->input['dia_semana'] ?? 0);
        $fecha = $this->input['fecha'] ?? date('Y-m-d');
        $id_cita_excluir = (int) ($this->input['id_cita'] ?? 0);

        $horario = new HorarioMedico($this->db);
        $franjas = $horario->getFranjasDisponiblesExcluyendo($id_medico, $dia_semana, $fecha, $id_cita_excluir);

        $cita = new Cita($this->db);
        $ocupadas = $cita->getHorasOcupadas($id_medico, $fecha, $id_cita_excluir);

        return [
            'franjas' => $franjas,
            'ocupadas' => $ocupadas
        ];
    }
}
