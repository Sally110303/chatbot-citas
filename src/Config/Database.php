<?php

namespace App\Config;

use PDO;
use PDOException;

class Database
{
    private $host = "localhost";
    private $db = "RegionalClinic";
    private $user = "clinic_user";
    private $pass = "CLin25+-"; 
    private $conn;

    public function connect()
    {
        if ($this->conn !== null) {
            return $this->conn;
        }

        try {
            $dsn = "pgsql:host={$this->host};dbname={$this->db}";
            $this->conn = new PDO($dsn, $this->user, $this->pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
            ]);
            $this->conn->exec("SET search_path TO regionalclinic");
        } catch (PDOException $e) {
            error_log("❌ Error de conexión: " . $e->getMessage());
            throw new \Exception("Error al conectar con la base de datos.");
        }

        return $this->conn;
    }
}
