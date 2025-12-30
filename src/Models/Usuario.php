<?php

namespace App\Models;

use PDO;

class Usuario
{
    private $conn;
    private $table = "regionalclinic.usuarios";

    public function __construct($db)
    {
        $this->conn = $db;
    }

    public function getByDni($dni)
    {
        $sql = "SELECT * FROM $this->table WHERE dni = :dni";
        $stmt = $this->conn->prepare($sql);
        $params = [':dni' => $dni];
        error_log("Usuario::getByDni() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function crearPaciente($dni, $telefono, $nombre, $apellido)
    {
        $correo = "paciente{$dni}@clinica.com";
        $sql = "INSERT INTO regionalclinic.usuarios 
                (dni, telefono, primer_nombre, apellido_paterno, correo, rol)
                VALUES (:dni, :telefono, :nombre, :apellido, :correo, :rol)
                RETURNING id_usuario";
        $stmt = $this->conn->prepare($sql);
        $params = [
            ':dni' => $dni,
            ':telefono' => $telefono,
            ':nombre' => $nombre,
            ':apellido' => $apellido,
            ':correo' => $correo,
            ':rol' => 'paciente'
        ];
        error_log("Usuario::crearPaciente() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }

    public function crearPacienteTabla($id_usuario)
    {
        $sql = "INSERT INTO regionalclinic.pacientes (id_usuario) 
                VALUES (:id_usuario) 
                RETURNING id_paciente";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_usuario' => $id_usuario];
        error_log("Usuario::crearPacienteTabla() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }

    public function getPacienteIdByUsuario($id_usuario)
    {
        $sql = "SELECT id_paciente FROM regionalclinic.pacientes WHERE id_usuario = :id_usuario";
        $stmt = $this->conn->prepare($sql);
        $params = [':id_usuario' => $id_usuario];
        error_log("Usuario::getPacienteIdByUsuario() SQL: $sql | Params: " . json_encode($params));
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }
}
