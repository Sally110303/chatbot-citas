<?php
class Cita
{
    private $conn;
    private $table = "regionalclinic.citas";

    public function __construct($db)
    {
        $this->conn = $db;
    }

    private function haySolapamiento($id_medico, $fecha, $hora_inicio, $id_cita_excluir = null)
    {
        $hora_fin = date('H:i:s', strtotime($hora_inicio . ' +30 minutes'));
        $sql = "SELECT COUNT(*) FROM $this->table
            WHERE id_medico = :id_medico
              AND fecha = :fecha
              AND hora >= :hora_inicio
              AND hora < :hora_fin";
        if ($id_cita_excluir) {
            $sql .= " AND id_cita != :id_cita_excluir";
        }

        $stmt = $this->conn->prepare($sql);
        $params = [
            ':id_medico' => $id_medico,
            ':fecha' => $fecha,
            ':hora_inicio' => $hora_inicio,
            ':hora_fin' => $hora_fin
        ];
        if ($id_cita_excluir) {
            $params[':id_cita_excluir'] = $id_cita_excluir;
        }
        error_log("Cita::haySolapamiento() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchColumn() > 0;
    }

    public function create($data)
    {
        if ($this->haySolapamiento($data['id_medico'], $data['fecha'], $data['hora'])) {
            throw new Exception("El horario seleccionado ya está ocupado.");
        }

        $sql = "INSERT INTO $this->table 
                (id_paciente, id_medico, tipo, fecha, hora, estado)
                VALUES (:id_paciente, :id_medico, :tipo, :fecha, :hora, :estado)";
        $stmt = $this->conn->prepare($sql);
        $params = [
            ':id_paciente' => $data['id_paciente'],
            ':id_medico' => $data['id_medico'],
            ':tipo' => $data['tipo'],
            ':fecha' => $data['fecha'],
            ':hora' => $data['hora'],
            ':estado' => 'pendiente'
        ];
        error_log("Cita::create() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return true;
    }

    public function getByPaciente($id_paciente)
    {
        $sql = "SELECT c.*, m.especialidad, u.primer_nombre, u.apellido_paterno
        FROM $this->table c
        JOIN regionalclinic.medicos m ON c.id_medico = m.id_medico
        JOIN regionalclinic.usuarios u ON m.id_usuario = u.id_usuario
        WHERE c.id_paciente = :id_paciente";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_paciente' => $id_paciente];
        error_log("Cita::getByPaciente() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function actualizarCita($id_cita, $campos)
    {
        if (isset($campos['fecha'], $campos['hora'], $campos['id_medico'])) {
            if ($this->haySolapamiento($campos['id_medico'], $campos['fecha'], $campos['hora'], $id_cita)) {
                throw new Exception("El nuevo horario seleccionado ya está ocupado.");
            }
        }
        $sets = [];
        foreach ($campos as $key => $value) {
            $sets[] = "$key = :$key";
        }
        $sql = "UPDATE $this->table SET " . implode(', ', $sets) . " WHERE id_cita = :id_cita";
        $stmt = $this->conn->prepare($sql);
        foreach ($campos as $key => $value) {
            $stmt->bindValue(":$key", $value);
        }
        $stmt->bindValue(':id_cita', $id_cita, PDO::PARAM_INT);
        $params = array_merge($campos, ['id_cita' => $id_cita]);
        error_log("Cita::actualizarCita() SQL: $sql | Params: " . json_encode($params));
        return $stmt->execute();
    }

    public function eliminarCita($id_cita)
    {
        $sql = "DELETE FROM $this->table WHERE id_cita = :id_cita";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_cita' => $id_cita];
        error_log("Cita::eliminarCita() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->rowCount() > 0;
    }

    public function getHorasOcupadas($id_medico, $fecha, $id_cita_excluir = null) {
        $sql = "SELECT hora::text FROM $this->table
                WHERE id_medico = :id_medico
                  AND fecha = :fecha";
        if ($id_cita_excluir) {
            $sql .= " AND id_cita != :id_cita_excluir";
        }

        $stmt = $this->conn->prepare($sql);
        $params = [
            ':id_medico' => $id_medico,
            ':fecha' => $fecha
        ];
        if ($id_cita_excluir) {
            $params[':id_cita_excluir'] = $id_cita_excluir;
        }
        error_log("Cita::getHorasOcupadas() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }
}
?>