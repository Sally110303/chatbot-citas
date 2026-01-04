<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <title>Chatbot de Citas</title>
    <style>
        #chatbox {
            border: 1px solid #ccc;
            padding: 10px;
            height: 400px;
            overflow-y: scroll;
        }

        .msg {
            margin: 5px 0;
        }

        .bot {
            color: blue;
        }

        .user {
            color: green;
            text-align: right;
        }

        body {
            font-family: Segoe UI, Roboto, Helvetica, Arial, sans-serif;
            background: #f5f7fa;
            margin: 0;
        }

        #chatbox {
            background: #fff;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, .1);
            padding: 16px;
            height: 400px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
        }

        .msg {
            margin: 6px 0;
            padding: 8px 12px;
            border-radius: 18px;
            max-width: 75%;
            word-break: break-word;
        }

        .user {
            align-self: flex-end;
            background: #0078d4;
            color: #fff;
        }

        .bot {
            align-self: flex-start;
            background: #e9ecef;
            color: #212529;
        }

        #input-wrapper {
            display: flex;
            padding: 8px;
            background: #fff;
            border-top: 1px solid #e0e0e0;
        }

        #input {
            flex: 1;
            border: 1px solid #ced4da;
            border-radius: 20px;
            padding: 8px 14px;
            font-size: 14px;
        }

        button {
            border: none;
            background: #0078d4;
            color: #fff;
            border-radius: 20px;
            padding: 8px 16px;
            margin-left: 6px;
            font-size: 14px;
            cursor: pointer;
        }

        button:hover {
            background: #005a9e;
        }

        /* calendario flotante */
        #cal-wrapper {
            background: #ffffff;
            border: 1px solid #d6d6d6;
            border-radius: 8px;
            padding: 10px;
            width: 160px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, .15);
        }

        #date-picker {
            border: 1px solid #bbb;
            border-radius: 4px;
            padding: 4px;
            font-size: 14px;
            width: 100%;
        }

        #hour-list button {
            background: #f1f1f1;
            color: #333;
            border: 1px solid #ccc;
            border-radius: 4px;
            cursor: pointer;
        }

        #hour-list button:hover {
            background: #0078d4;
            color: #fff;
        }

        /* Tarjetas de especialidad */
        .esp-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin: 8px 0;
        }

        .esp-card {
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 6px 10px;
            font-size: 13px;
            color: #334155;
            cursor: pointer;
            transition: background 0.2s, color 0.2s;
        }

        .esp-card:hover {
            background: #0ea5e9;
            color: #fff;
            border-color: #0ea5e9;
        }

        /* En tu chatbot.php, agrega estos estilos */
        #hour-list button {
            background: #f1f1f1 !important;
            color: #333 !important;
            border: 1px solid #ccc !important;
            border-radius: 4px !important;
            cursor: pointer !important;
            padding: 6px !important;
            margin: 2px 0 !important;
            width: 100% !important;
            transition: background 0.2s !important;
        }

        #hour-list button:hover {
            background: #0078d4 !important;
            color: #fff !important;
            border-color: #0078d4 !important;
        }
    </style>

</head>

<body>
    <h2>Chatbot - Clinica Regiona</h2>
    <div id="chatbox"></div>
    <input type="text" id="input" placeholder="Escribe aquí...">
    <button onclick="sendMessage()">Enviar</button>

    <script src="assets/chatbot.js"></script>

    <!-- ===== CALENDARIO FLOTANTE ===== -->
    <div id="cal-wrapper"
        style="display:none; position:fixed; bottom:20px; right:20px; z-index:999; background:#fff; border:1px solid #ccc; border-radius:8px; padding:10px; width:170px; box-shadow:0 4px 12px rgba(0,0,0,.15);">
        <label style="font-size:12px;">Elige fecha:</label>
        <input type="date" id="date-picker" min="<?= date('Y-m-d') ?>"
            style="width:100%; font-size:14px; margin:4px 0;">
        <div id="hour-list" style="margin-top:6px; max-height:120px; overflow-y:auto;"></div>
        <button id="close-cal" style="margin-top:6px; width:100%; font-size:12px;">Cerrar</button>
    </div>

    <!-- ===== CONTENEDOR DE HORARIOS (SIN CALENDARIO) ===== -->
    <div id="hour-list" style="margin-top: 8px; max-height: 150px; overflow-y: auto;"></div>

</body>

</html>