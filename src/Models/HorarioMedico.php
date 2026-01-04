<?php

namespace App\Models;

use PDO;

class HorarioMedico
{
    private $conn;
    private $table = "regionalclinic.horarios_medico";

    public function __construct($db)
    {
        $this->conn = $db;
    }

    public function getByMedico($id_medico)
    {
        $sql = "SELECT * FROM $this->table WHERE id_medico = :id_medico AND activo = true";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_medico' => $id_medico];
        error_log("HorarioMedico::getByMedico() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getFranjasDisponibles($id_medico, $dia_semana, $fecha)
    {
        // ✅ 1. No permitir fechas pasadas
        if ($fecha < date('Y-m-d')) {
            return [];
        }

        // 2. Bloques horarios
        $sql = "SELECT hora_inicio, hora_fin, duracion_minutos
            FROM $this->table
            WHERE id_medico = :id_medico AND dia_semana = :dia AND activo = true";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_medico' => $id_medico, ':dia' => $dia_semana];
        error_log("HorarioMedico::getFranjasDisponibles() SQL1: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        $bloques = $stmt->fetchAll(PDO::FETCH_ASSOC);
        if (!$bloques)
            return [];

        // 3. Citas ocupadas
        $sql2 = "SELECT hora::time AS hora FROM regionalclinic.citas
             WHERE id_medico = :id_medico AND fecha = :fecha";
        $stmt2 = $this->conn->prepare($sql2);
        $params2 = [':id_medico' => $id_medico, ':fecha' => $fecha];
        error_log("HorarioMedico::getFranjasDisponibles() SQL2: $sql2 | Params: " . json_encode($params2));
        $stmt2->execute($params2);
        $ocupadas = array_column($stmt2->fetchAll(PDO::FETCH_ASSOC), 'hora');

        // 4. Generar franjas disponibles
        $disponibles = [];
        foreach ($bloques as $b) {
            $inicio = strtotime($b['hora_inicio']);
            $fin = strtotime($b['hora_fin']);
            $duracion = $b['duracion_minutos'] ?: 30;
            $salto = $duracion * 60;
            for ($h = $inicio; $h < $fin; $h += $salto) {
                $franja = date('H:i', $h);
                if (!in_array($franja, $ocupadas)) {
                    $disponibles[] = $franja;
                }
            }
        }
        return $disponibles;
    }

    /* Igual que getFranjasDisponibles() pero excluyendo una cita concreta */
    public function getFranjasDisponiblesExcluyendo($id_medico, $dia_semana, $fecha, $id_cita_excluir)
    {
        if ($fecha < date('Y-m-d'))
            return [];

        // 1. bloques
        $sql = "SELECT hora_inicio, hora_fin, duracion_minutos
            FROM {$this->table}
            WHERE id_medico = :id_medico
              AND dia_semana = :dia
              AND activo = true";
        $stmt = $this->conn->prepare($sql);
        $stmt->execute([':id_medico' => $id_medico, ':dia' => $dia_semana]);
        $bloques = $stmt->fetchAll(PDO::FETCH_ASSOC);
        if (!$bloques)
            return [];

        // 2. citas ocupadas (sin la que estamos editando)
        $sql2 = "SELECT hora::time AS hora
             FROM regionalclinic.citas
             WHERE id_medico = :id_medico
               AND fecha = :fecha
               AND id_cita <> :id_cita";
        $stmt2 = $this->conn->prepare($sql2);
        $stmt2->execute([
            ':id_medico' => $id_medico,
            ':fecha' => $fecha,
            ':id_cita' => $id_cita_excluir
        ]);
        $ocupadas = array_column($stmt2->fetchAll(PDO::FETCH_ASSOC), 'hora');

        // 3. generar franjas libres
        $disponibles = [];
        foreach ($bloques as $b) {
            $inicio = strtotime($b['hora_inicio']);
            $fin = strtotime($b['hora_fin']);
            $duracion = $b['duracion_minutos'] ?: 30;
            $salto = $duracion * 60;
            for ($h = $inicio; $h < $fin; $h += $salto) {
                $franja = date('H:i', $h);
                if (!in_array($franja, $ocupadas)) {
                    $disponibles[] = $franja;
                }
            }
        }
        return $disponibles;
    }
    public function getDiasConHorario($id_medico, $mes)
    {
        // $mes = '2025-12'
        $sql = "SELECT DISTINCT dia_semana
            FROM regionalclinic.horarios_medico
            WHERE id_medico = :id_medico
              AND activo = true";
        $stmt = $this->conn->prepare($sql);
        $stmt->execute([':id_medico' => $id_medico]);
        $diasSemana = $stmt->fetchAll(\PDO::FETCH_COLUMN); // [1,2,3,4,5]

        // Convertimos números de día a fechas del mes pedido
        $anyoMes = explode('-', $mes); // ['2025','12']
        $primerDia = new \DateTime("{$anyoMes[0]}-{$anyoMes[1]}-01");
        $ultimoDia = clone $primerDia;
        $ultimoDia->modify('last day of this month');

        $fechas = [];
        $intervalo = new \DateInterval('P1D');
        $periodo = new \DatePeriod($primerDia, $intervalo, $ultimoDia->modify('+1 day'));

        foreach ($periodo as $dia) {
            // domingo = 7, lunes = 1 ... sábado = 6
            $numDia = (int) $dia->format('N');
            if (in_array($numDia, $diasSemana)) {
                $fechas[] = $dia->format('Y-m-d');
            }
        }
        return $fechas; // ['2025-12-02','2025-12-03'...]
    }
}
