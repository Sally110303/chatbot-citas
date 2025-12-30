<?php

namespace App\Services;

require_once __DIR__ . '/../../vendor/autoload.php';

use Phpml\Classification\NaiveBayes;
use Phpml\FeatureExtraction\TokenCountVectorizer;
use Phpml\FeatureExtraction\TfIdfTransformer;
use Phpml\Tokenization\WhitespaceTokenizer;

class NlpService
{
    private $classifier;
    private $vectorizer;
    private $tfIdfTransformer;

    public function __construct()
    {
        // 1. Cargar y preparar los datos de entrenamiento
        $samples = [
            'quiero una cita',
            'agendar una cita',
            'necesito un doctor',
            'reservar hora',
            'ver mis citas',
            'consultar mi agenda',
            'mis próximas horas',
            'revisar mis citas',
            'cambiar una cita',
            'modificar mi hora',
            'editar una reserva',
            'mover una cita',
            'borrar una cita',
            'eliminar mi reserva',
            'cancelar una hora',
            'anular mi cita',
        ];
        $labels = [
            'agendar_cita',
            'agendar_cita',
            'agendar_cita',
            'agendar_cita',
            'consultar_cita',
            'consultar_cita',
            'consultar_cita',
            'consultar_cita',
            'editar_cita',
            'editar_cita',
            'editar_cita',
            'editar_cita',
            'eliminar_cita',
            'eliminar_cita',
            'eliminar_cita',
            'eliminar_cita',
        ];

        // 2. Preprocesar el texto
        $this->vectorizer = new TokenCountVectorizer(new WhitespaceTokenizer());
        $this->vectorizer->fit($samples);
        $this->vectorizer->transform($samples);

        $this->tfIdfTransformer = new TfIdfTransformer($samples);
        $this->tfIdfTransformer->transform($samples);

        // 3. Entrenar el clasificador
        $this->classifier = new NaiveBayes();
        $this->classifier->train($samples, $labels);
    }

    public function getIntent($message)
    {
        // Preprocesar el mensaje del usuario
        $processedMessage = [$message];
        $this->vectorizer->transform($processedMessage);
        $this->tfIdfTransformer->transform($processedMessage);

        // Predecir la intención
        return $this->classifier->predict($processedMessage)[0];
    }
}
