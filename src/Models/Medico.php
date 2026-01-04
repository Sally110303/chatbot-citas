<?php

namespace App\Models;

use PDO;

class Medico
{
    private $conn;
    private $table = "regionalclinic.medicos";

    public function __construct($db)
    {
        $this->conn = $db;
    }

    public function getByEspecialidad($especialidad)
    {
        $sql = "SELECT m.*, u.primer_nombre, u.apellido_paterno 
                FROM $this->table m
                JOIN usuarios u ON m.id_usuario = u.id_usuario
                WHERE m.especialidad = :especialidad";
        $stmt = $this->conn->prepare($sql);
        $params = [':especialidad' => $especialidad];
        error_log("Medico::getByEspecialidad() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getById($id_medico)
    {
        $sql = "SELECT m.*, u.primer_nombre, u.apellido_paterno 
                FROM $this->table m
                JOIN usuarios u ON m.id_usuario = u.id_usuario
                WHERE m.id_medico = :id_medico";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_medico' => $id_medico];
        error_log("Medico::getById() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function getEspecialidades()
{
    $sql = "SELECT DISTINCT especialidad 
            FROM $this->table 
            ORDER BY especialidad";
    $stmt = $this->conn->prepare($sql);
    $stmt->execute();
    return $stmt->fetchAll(\PDO::FETCH_COLUMN); // array simple
}

}
