let step = "saludo";
// Saludo inicial al cargar la página
window.addEventListener("DOMContentLoaded", () => {
  addMessage(
    "¡Hola! Bienvenido a Clinica Regional. ¿En qué puedo ayudarte hoy?\n\n(1) Agendar cita\n(2) Consultar cita\n(3) Editar cita\n(4) Eliminar cita",
    "bot"
  );
  step = "menu"; // directamente al menú
});

let data = {};

function addMessage(text, sender) {
  const box = document.getElementById("chatbox");
  const div = document.createElement("div");
  div.className = "msg " + sender;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;

  // Si el mensaje es la lista de especialidades, la convertimos en tarjetas
  if (text.startsWith("Elige especialidad:") && sender === "bot") {
    const items = text.replace("Elige especialidad: ", "").split(", ");
    const container = document.createElement("div");
    container.className = "esp-list";
    items.forEach((esp) => {
      const card = document.createElement("div");
      card.className = "esp-card";
      card.textContent = esp;
      card.onclick = () => {
        // al pinchar la tarjeta rellenamos el input y enviamos
        document.getElementById("input").value = esp;
        sendMessage();
      };
      container.appendChild(card);
    });
    div.innerHTML = ""; // borramos el texto plano
    div.appendChild(container);
  }
}

function handleIntent(intent) {
  switch (intent) {
    case "agendar_cita":
      handleMenuOption("1");
      break;
    case "consultar_cita":
      handleMenuOption("2");
      break;
    case "editar_cita":
      handleMenuOption("3");
      break;
    case "eliminar_cita":
      handleMenuOption("4");
      break;
    default:
      addMessage(
        "No entendí lo que quieres decir. Por favor, intenta de nuevo.",
        "bot"
      );
  }
}

function handleMenuOption(opc) {
  // solo aceptamos un dígito entre 1 y 4
  if (!/^[1-4]$/.test(opc)) {
    addMessage("❌ Opción no válida. Por favor ingresa 1, 2, 3 o 4.", "bot");
    return; // no avanzamos
  }

  // ya es válido, proseguimos
  switch (opc) {
    case "1":
      fetch("/chatbot-citas/.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_especialidades" }),
      })
        .then((res) => res.json())
        .then((list) => {
          addMessage("Elige especialidad: " + list.join(", "), "bot");
          step = "especialidad";
        });
      break;

    case "2":
      addMessage("Ingresa tu DNI para consultar tus citas:", "bot");
      step = "consultar_dni";
      break;

    case "3":
      addMessage("Ingresa tu DNI para editar tus citas:", "bot");
      step = "editar_dni";
      break;

    case "4":
      addMessage("Ingresa tu DNI para eliminar tus citas:", "bot");
      step = "eliminar_dni";
      break;
  }
}

function sendMessage() {
  const input = document.getElementById("input");
  const msg = input.value.trim();
  if (!msg) return;

  addMessage(msg, "user");
  input.value = "";

  if (step === "saludo") {
    if (!msg.trim()) return;
    data.nombre = msg.trim();
    addMessage(
      `Hola ${data.nombre}, ¿qué deseas hacer? (1) Agendar cita, (2) Consultar cita, (3) Editar cita, (4) Eliminar cita`,
      "bot"
    );
    step = "menu";
  } else if (step === "nombre") {
    // ya no se usa, pero lo dejamos por si acaso
    data.nombre = msg;
    addMessage(
      `Hola ${msg}, ¿qué deseas hacer? (1) Agendar cita, (2) Consultar cita, (3) Editar cita, (4) Eliminar cita`,
      "bot"
    );
    step = "menu";
  } else if (step === "menu") {
    if (!/^[1-4]$/.test(msg)) {
      addMessage("❌ Opción no válida. Por favor ingresa 1, 2, 3 o 4.", "bot");
      return;
    }
    if (msg === "1") {
      // AGENDAR → pedir nombre y apellido primero
      addMessage("Para agendar tu cita, dime tu nombre:", "bot");
      step = "pedir_nombre";
      return;
    }
    // los demás casos siguen igual
    handleMenuOption(msg);
  } else if (step === "especialidad") {
    const entrada = msg.trim().toLowerCase(); // normalizamos

    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_especialidades" }),
    })
      .then((res) => res.json())
      .then((list) => {
        // comparamos sin tildes y en minúsculas
        const listaLimpia = list.map((e) =>
          e
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
        );
        const entradaLimpia = entrada
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");

        const indice = listaLimpia.indexOf(entradaLimpia);
        if (indice === -1) {
          addMessage(
            "❌ Especialidad no válida. Por favor elige una de la lista.",
            "bot"
          );
          return; // no avanzamos
        }

        // guardamos la forma original (con tildes y mayúsculas)
        data.especialidad = list[indice];

        // continuamos con médicos
        fetch("/chatbot-citas/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "get_medicos",
            especialidad: data.especialidad,
          }),
        })
          .then((r) => r.json())
          .then((medicos) => {
            data.medicos = medicos;
            const nombres = medicos.map(
              (m) => `${m.primer_nombre} ${m.apellido_paterno}`
            );
            addMessage("Elige médico: " + nombres.join(", "), "bot");
            step = "medico";
          });
      });
  } else if (step === "medico") {
    const texto = msg
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const medicos = data.medicos;

    const encontrado = medicos.find((m) => {
      const nom = (m.primer_nombre + " " + m.apellido_paterno)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return nom.includes(texto);
    });

    if (!encontrado) {
      addMessage("❌ Médico no encontrado. Inténtalo de nuevo.", "bot");
      return;
    }

    data.id_medico = encontrado.id_medico;

    // ✅ LIMPIAR VARIABLES PREVIAS
    data.hora = null;
    data.fecha = null;

    addMessage("Elige un día en el calendario:", "bot");

    // Limpiar horarios previos
    const hourList = document.getElementById("hour-list");
    if (hourList) hourList.innerHTML = "";

    mostrarCalendario();
    cargarDiasActivos();

    step = "esperando_dia_calendario";
  } else if (step === "elegir_franja") {
    const idx = parseInt(msg) - 1;
    if (isNaN(idx) || !data.franjas[idx]) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.hora = data.franjas[idx];
    addMessage("Ingresa tu DNI:", "bot");
    step = "dni";
  } else if (step === "esperando_dia_edicion") {
    const fecha = msg; // La fecha viene del date picker

    // Validar que sea una fecha válida
    if (!fecha || !data.diasActivos.includes(fecha)) {
      addMessage("❌ Fecha no válida o el médico no atiende ese día.", "bot");
      return;
    }

    data.fecha = fecha;

    // Ahora pedir horario para esa fecha
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "get_franjas_disponibles_edicion",
        id_medico: parseInt(data.id_medico),
        dia_semana: new Date(fecha).getDay() || 7,
        fecha: fecha,
        id_cita: data.citaSeleccionada.id_cita,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        const franjas = res.franjas || [];
        if (!franjas.length) {
          addMessage("No hay horarios libres ese día.", "bot");
          step = "nombre";
          return;
        }

        // Mostrar botones de horario
        data.fracasDisponibles = franjas;
        const hourList = document.getElementById("hour-list");
        if (hourList) {
          hourList.innerHTML = "";
          franjas.forEach((hora, index) => {
            const btn = document.createElement("button");
            btn.textContent = hora;
            btn.style.cssText =
              "display:block; width:100%; margin:2px 0; padding:4px; border:1px solid #ccc; background:#f9f9f9; cursor:pointer;";
            btn.onclick = () => {
              data.hora = hora;
              addMessage(`Horario seleccionado: ${hora}`, "user");

              // Actualizar cita
              fetch("/chatbot-citas/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "actualizar_cita",
                  id_cita: data.citaSeleccionada.id_cita,
                  campos: {
                    fecha: data.fecha,
                    hora: data.hora,
                  },
                }),
              })
                .then((res) => res.json())
                .then((res) => {
                  addMessage(
                    res.success
                      ? "✅ Fecha y hora actualizadas."
                      : "❌ Error al actualizar.",
                    "bot"
                  );
                  step = "nombre";
                  document.getElementById("cal-wrapper").style.display = "none";
                });
            };
            hourList.appendChild(btn);
          });
        }

        step = "elegir_hora_edicion_manual";
      });
  } else if (step === "dni") {
    if (!/^\d{8}$/.test(msg.trim())) {
      addMessage("❌ DNI debe ser numérico de 8 dígitos.", "bot");
      return;
    }
    data.dni = msg.trim();
    addMessage("Ingresa tu apellido:", "bot");
    step = "apellido";
  } else if (step === "apellido") {
    data.apellido = msg;
    addMessage("Ingresa tu celular:", "bot");
    step = "celular";
  } else if (step === "celular") {
    // Validación: 9 dígitos numéricos
    if (!/^\d{9}$/.test(msg.trim())) {
      addMessage("❌ Celular debe ser numérico de 9 dígitos.", "bot");
      return; // no avanzamos
    }
    data.celular = msg.trim();

    // continuamos con el resumen
    addMessage(
      `Resumen: Especialidad: ${data.especialidad}, Médico: ${data.id_medico}, Hora: ${data.hora}, DNI: ${data.dni}, Celular: ${data.celular}. ¿Confirmar? (si/no)`,
      "bot"
    );
    step = "confirmar";
    // En tu paso "confirmar", agrega validación:
  } else if (step === "confirmar") {
    const confirm = msg.trim().toLowerCase();

    if (!data.dni) {
      addMessage("Ingresa tu DNI:", "bot");
      step = "dni_agendar";
      return;
    }
    if (!data.celular) {
      addMessage("Ingresa tu celular (9 dígitos):", "bot");
      step = "celular_agendar";
      return;
    }

    // ✅ VERIFICAR QUE TENGAMOS FECHA
    if (!data.fecha) {
      addMessage("❌ Error: No se ha seleccionado una fecha válida.", "bot");
      step = "esperando_dia_calendario";
      return;
    }

    if (confirm === "si" || confirm.startsWith("si") || confirm === "sí") {
      fetch("/chatbot-citas/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "crear_cita",
          dni: data.dni,
          celular: data.celular,
          nombre: data.nombre,
          apellido: data.apellido,
          id_medico: parseInt(data.id_medico),
          tipo: data.especialidad,
          fecha: data.fecha, // ← Aquí debe venir la fecha
          hora: data.hora,
        }),
      })
        .then((res) => res.json())
        .then((res) => {
          addMessage(
            res.success
              ? "✅ Cita creada con éxito."
              : `❌ Error: ${res.error || "Error desconocido al crear cita."}`,
            "bot"
          );
          step = "nombre";

          addMessage(
            "✅ Atención finalizada. Gracias por preferirnos. ¡Hasta pronto!",
            "bot"
          );
          step = "fin";
        });
    } else {
      addMessage("❌ Proceso cancelado.", "bot");
      step = "nombre";
    }
  } else if (step === "consultar_dni") {
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_citas", dni: msg }),
    })
      .then((res) => res.json())
      .then((citas) => {
        if (citas.length === 0) {
          addMessage("No tienes citas registradas.", "bot");
        } else {
          citas.forEach((c) => {
            addMessage(
              `Cita: ${c.especialidad} con ${c.primer_nombre} ${c.apellido_paterno} el ${c.fecha} a las ${c.hora}`,
              "bot"
            );
          });
        }
        step = "nombre";

        addMessage(
          "✅ Atención finalizada. Gracias por preferirnos. ¡Hasta pronto!",
          "bot"
        );
        step = "fin";
      });
  } else if (step === "editar_dni") {
    data.dni = msg;
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "editar_cita", dni: msg }),
    })
      .then((res) => res.json())
      .then((citas) => {
        if (citas.error || citas.length === 0) {
          addMessage("No tienes citas para editar.", "bot");
          step = "nombre";
          return;
        }
        data.citas = citas;
        const lista = citas.map(
          (c, i) =>
            `${i + 1}: ${c.especialidad} con ${c.primer_nombre} ${
              c.apellido_paterno
            } el ${c.fecha} a las ${c.hora}`
        );
        addMessage("Elige la cita a editar:\n" + lista.join("\n"), "bot");
        step = "elegir_cita";
      });
  } else if (step === "elegir_cita") {
    const idx = parseInt(msg) - 1;
    if (isNaN(idx) || !data.citas[idx]) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.citaSeleccionada = data.citas[idx];
    addMessage(
      `¿Qué deseas editar?\n1. Médico\n2. Fecha\n3. Hora\n4. Especialidad\n\nEscribe el número:`,
      "bot"
    );
    step = "elegir_campo";
  } else if (step === "elegir_campo") {
    const opciones = ["medico", "fecha", "hora", "especialidad"];
    const campo = opciones[parseInt(msg) - 1];
    if (!campo) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.campoEditar = campo;

    if (campo === "medico") {
    } else if (campo === "fecha") {
      // 🔥 MODO EDITAR FECHA: Mostrar calendario completo
      data.id_medico = data.citaSeleccionada.id_medico; // mismo médico
      data.modoSoloHora = false; // Mostrar calendario completo

      addMessage("Elige una nueva fecha:", "bot");

      // Limpiar horarios previos
      const hourList = document.getElementById("hour-list");
      if (hourList) hourList.innerHTML = "";

      mostrarCalendario();
      cargarDiasActivos();

      step = "esperando_dia_edicion";

      // ... código existente ...
    } else if (campo === "hora") {
      // 🔥 MODO EDICIÓN: Solo mostrar horarios, no calendario
      data.fecha = data.citaSeleccionada.fecha;
      data.id_medico = data.citaSeleccionada.id_medico;

      addMessage("Elige un nuevo horario:", "bot");

      fetch("/chatbot-citas/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "get_franjas_disponibles_edicion",
          id_medico: parseInt(data.id_medico),
          dia_semana: new Date(data.fecha).getDay() || 7,
          fecha: data.fecha,
          id_cita: data.citaSeleccionada.id_cita,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          const franjas = res.franjas || [];
          if (!franjas.length) {
            addMessage("No hay horarios libres ese día.", "bot");
            step = "nombre";
            return;
          }
          data.fracasDisponibles = franjas;

          // Crear contenedor de botones
          const container = document.createElement("div");
          container.className = "esp-list"; // reutilizamos estilo

          franjas.forEach((hora, index) => {
            const btn = document.createElement("div");
            btn.className = "esp-card";
            btn.textContent = hora;
            btn.onclick = () => {
              data.hora = hora;
              addMessage(`Horario seleccionado: ${hora}`, "user");

              fetch("/chatbot-citas/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "actualizar_cita",
                  id_cita: data.citaSeleccionada.id_cita,
                  campos: { fecha: data.fecha, hora: data.hora },
                }),
              })
                .then((res) => res.json())
                .then((res) => {
                  addMessage(
                    res.success
                      ? "✅ Hora actualizada."
                      : "❌ Error al actualizar.",
                    "bot"
                  );

                  step = "nombre";
                });
            };
            container.appendChild(btn);
          });

          // Insertar botones en el chat
          const box = document.getElementById("chatbox");
          box.appendChild(container);
          box.scrollTop = box.scrollHeight;

          step = "nombre"; // ya no necesitamos esperar input numérico
        });
    } else if (campo === "especialidad") {
      // ... código existente ...
    }
  } else if (step === "editar_medico") {
    const id_medico = parseInt(msg);
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "actualizar_cita",
        id_cita: data.citaSeleccionada.id_cita,
        campos: { id_medico: id_medico },
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        addMessage(
          res.success ? "✅ Médico actualizado." : "❌ Error al actualizar.",
          "bot"
        );
        step = "nombre";
      });
  } else if (step === "elegir_hora_edicion") {
    const idx = parseInt(msg) - 1;
    if (isNaN(idx) || !data.fracasDisponibles?.[idx]) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.hora = data.fracasDisponibles[idx];

    // Actualizar cita con fecha y hora que eligió
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "actualizar_cita",
        id_cita: data.citaSeleccionada.id_cita,
        campos: {
          fecha: data.fecha,
          hora: data.hora,
        },
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        addMessage(
          res.success
            ? "✅ Fecha y hora actualizadas."
            : "❌ Error al actualizar.",
          "bot"
        );
        step = "nombre";

        addMessage(
          "✅ Atención finalizada. Gracias por preferirnos. ¡Hasta pronto!",
          "bot"
        );
        step = "fin";
      });
  } else if (step === "elegir_hora_edicion_manual") {
    const idx = parseInt(msg) - 1;
    if (isNaN(idx) || !data.fracasDisponibles?.[idx]) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.hora = data.fracasDisponibles[idx];

    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "actualizar_cita",
        id_cita: data.citaSeleccionada.id_cita,
        campos: {
          fecha: data.fecha,
          hora: data.hora,
        },
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        addMessage(
          res.success ? "✅ Hora actualizada." : "❌ Error al actualizar.",
          "bot"
        );
        step = "nombre";
      });
  } else if (step === "esperando_hora_edicion") {
    const dia = new Date(data.fecha).getDay() || 7;
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "get_franjas_disponibles_edicion",
        id_medico: parseInt(data.id_medico),
        dia_semana: dia,
        fecha: data.fecha,
        id_cita: data.citaSeleccionada.id_cita,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        const franjas = res.franjas || [];
        if (!franjas.length) {
          addMessage("No hay horarios libres ese día.", "bot");
          step = "nombre";
          return;
        }
        data.fracasDisponibles = franjas;
        const lista = franjas.map((f, i) => `${i + 1}: ${f}`);
        addMessage("Horarios disponibles:\n" + lista.join("\n"), "bot");
        step = "elegir_hora_edicion_manual"; // nuevo paso
      });
  } else if (step === "editar_hora") {
    const horaUsuario = msg; // HH:MM
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "actualizar_cita",
        id_cita: data.citaSeleccionada.id_cita,
        campos: {
          fecha: data.fecha, // fecha que eligió
          hora: horaUsuario,
        },
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        addMessage(
          res.success
            ? "✅ Hora y fecha actualizadas."
            : "❌ Error al actualizar.",
          "bot"
        );
        step = "nombre";
      });
  } else if (step === "especialidad") {
    // normalizamos
    const esp = msg.trim();
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_especialidades" }),
    })
      .then((res) => res.json())
      .then((list) => {
        if (!list.includes(esp)) {
          addMessage("❌ Especialidad no válida. Inténtalo de nuevo.", "bot");
          return; // no avanzamos
        }
        data.especialidad = esp;
        // ahora sí pedimos médicos
        fetch("/chatbot-citas/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "get_medicos", especialidad: esp }),
        })
          .then((r) => r.json())
          .then((medicos) => {
            data.medicos = medicos;
            const nombres = medicos.map(
              (m) => `${m.primer_nombre} ${m.apellido_paterno}`
            );
            addMessage("Elige médico: " + nombres.join(", "), "bot");
            step = "medico";
          });
      });
  } else if (step === "editar_medico_especialidad") {
    const id_medico = parseInt(msg);
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "actualizar_cita",
        id_cita: data.citaSeleccionada.id_cita,
        campos: {
          id_medico: id_medico,
          tipo: data.nuevaEspecialidad,
          fecha: data.fecha, // fecha que eligió
          hora: new Date().toTimeString().slice(0, 5), // ⏰ ahora
        },
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        addMessage(
          res.success
            ? "✅ Especialidad, médico y fecha/hora actualizados."
            : "❌ Error al actualizar.",
          "bot"
        );
        step = "nombre";
      });
  } else if (step === "eliminar_dni") {
    data.dni = msg;
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "eliminar_cita", dni: msg }),
    })
      .then((res) => res.json())
      .then((citas) => {
        if (citas.error || citas.length === 0) {
          addMessage("No tienes citas para eliminar.", "bot");
          step = "nombre";
          return;
        }
        data.citas = citas;
        const lista = citas.map(
          (c, i) =>
            `${i + 1}: ${c.especialidad} con ${c.primer_nombre} ${
              c.apellido_paterno
            } el ${c.fecha} a las ${c.hora}`
        );
        addMessage("Elige la cita a eliminar:\n" + lista.join("\n"), "bot");
        step = "elegir_cita_eliminar";
      });
  } else if (step === "elegir_cita_eliminar") {
    const idx = parseInt(msg) - 1;
    if (isNaN(idx) || !data.citas[idx]) {
      addMessage("Opción inválida.", "bot");
      return;
    }
    data.citaAEliminar = data.citas[idx];
    addMessage(
      `¿Confirmas eliminar esta cita?\n${data.citaAEliminar.especialidad} con ${data.citaAEliminar.primer_nombre} ${data.citaAEliminar.apellido_paterno} el ${data.citaAEliminar.fecha} a las ${data.citaAEliminar.hora}\n\nEscribe "si" para confirmar o "no" para cancelar:`,
      "bot"
    );
    step = "confirmar_eliminar";
  } else if (step === "confirmar_eliminar") {
    const confirm = msg.trim().toLowerCase();
    if (confirm === "si" || confirm.startsWith("si")) {
      fetch("/chatbot-citas/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirmar_eliminar_cita",
          id_cita: data.citaAEliminar.id_cita,
        }),
      })
        .then((res) => res.json())
        .then((res) => {
          addMessage(
            res.success
              ? "✅ Cita eliminada con éxito."
              : "❌ Error al eliminar cita.",
            "bot"
          );
          step = "nombre";

          addMessage(
            "✅ Atención finalizada. Gracias por preferirnos. ¡Hasta pronto!",
            "bot"
          );
          step = "fin";
        });
    } else {
      addMessage("❌ Eliminación cancelada.", "bot");
      step = "nombre";
    }
  } else if (step === "pedir_nombre") {
    data.nombre = msg.trim();
    addMessage("Ahora tu apellido:", "bot");
    step = "pedir_apellido";
  } else if (step === "pedir_apellido") {
    data.apellido = msg.trim();
    // continúa con especialidad (igual que antes)
    fetch("/chatbot-citas/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_especialidades" }),
    })
      .then((res) => res.json())
      .then((list) => {
        addMessage("Elige especialidad: " + list.join(", "), "bot");
        step = "especialidad";
      });
  } else if (step === "dni_agendar") {
    if (!/^\d{8}$/.test(msg.trim())) {
      addMessage("❌ DNI debe ser numérico de 8 dígitos.", "bot");
      return;
    }
    data.dni = msg.trim();
    addMessage("Ingresa tu celular (9 dígitos):", "bot");
    step = "celular_agendar";
  } else if (step === "celular_agendar") {
    if (!/^\d{9}$/.test(msg.trim())) {
      addMessage("❌ Celular debe ser numérico de 9 dígitos.", "bot");
      return;
    }
    data.celular = msg.trim();
    // volvemos a mostrar el resumen
    addMessage(
      `Resumen: Especialidad: ${data.especialidad}, Médico: ${data.id_medico}, Hora: ${data.hora}, DNI: ${data.dni}, Celular: ${data.celular}. ¿Confirmar? (si/no)`,
      "bot"
    );
    step = "confirmar";
  }
}

/* ---------- CALENDARIO FLOTANTE ---------- */
const calWrapper = document.getElementById("cal-wrapper");
const datePicker = document.getElementById("date-picker");
const hourList = document.getElementById("hour-list");
const closeBtn = document.getElementById("close-cal");

// Mostrar calendario cuando el bot pida fecha
function mostrarCalendario() {
  console.log("🔔 mostrarCalendario() ejecutado");

  const wrapper = document.getElementById("cal-wrapper");
  if (!wrapper) {
    console.error("❌ #cal-wrapper no encontrado");
    return;
  }

  // 🔥 MODO CREAR: Mostrar todo el calendario
  data.modoSoloHora = false;

  wrapper.style.display = "block";

  const dp = document.getElementById("date-picker");
  const closeBtn = document.getElementById("close-cal");

  if (!dp) return;

  dp.focus();
  dp.value = ""; // limpia para que change sí dispare

  // Listener para cuando cambie la fecha
  dp.onchange = () => {
    const fecha = dp.value;
    if (!fecha) return;

    if (!fechaEnMesActual(fecha)) {
      alert(
        "No es posible agendar con tanta anticipación; los horarios se actualizan mensualmente."
      );
      dp.value = ""; // limpia la selección
      return;
    }

    if (!data.diasActivos.includes(fecha)) {
      alert("El médico no atiende ese día");
      return;
    }
    // 🔥 Mostrar horarios para la fecha seleccionada
    obtenerHorarios(fecha);
  };

  // Agrega este listener en mostrarCalendario()
  // ✅ BOTÓN CERRAR FUNCIONAL
  if (closeBtn) {
    closeBtn.onclick = () => {
      wrapper.style.display = "none";
      // Si estamos en modo crear, volver al paso anterior
      if (step === "esperando_dia_calendario") {
        step = "medico";
        addMessage("Elige un médico de la lista:", "bot");
      }
    };
  }
}

function obtenerHorarios(fecha) {
  // ✅ BLOQUEO MES POSTERIOR
  if (!fechaEnMesActual(fecha)) {
    alert(
      "No es posible agendar con tanta anticipación; los horarios se actualizan mensualmente."
    );
    return; // no continúa
  }

  // ✅ VALIDAR PASO PARA EDICIÓN
  const dia = new Date(fecha).getDay() || 7;
  const action = step.includes("edicion")
    ? "get_franjas_disponibles_edicion"
    : "get_franjas_disponibles";
  const bodyData = step.includes("edicion")
    ? {
        action: action,
        id_medico: parseInt(data.id_medico),
        dia_semana: dia,
        fecha: fecha,
        id_cita: data.citaSeleccionada?.id_cita,
      }
    : {
        action: action,
        id_medico: parseInt(data.id_medico),
        dia_semana: dia,
        fecha: fecha,
      };

  fetch(`/chatbot-citas/?t=${Date.now()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bodyData),
  })
    .then((r) => r.json())
    .then((res) => {
      const franjas = res.franjas || [];
      const ocupadas = (res.ocupadas || []).map((h) => h.slice(0, 5));

      const hourList = document.getElementById("hour-list");
      if (!hourList) return;

      hourList.innerHTML = ""; // limpia lista previa

      const disponibles = franjas.filter((f) => !ocupadas.includes(f));

      if (!disponibles.length) {
        hourList.innerHTML = `
          <small style="color: #666; display: block; text-align: center; padding: 10px;">
            😔 No hay horarios libres para este día
          </small>
        `;
        return;
      }

      // 🔥 CREAR BOTONES DE HORARIO - SIN AUTOSELECCIÓN
      disponibles.forEach((hora, index) => {
        const btn = document.createElement("button");
        btn.textContent = hora;
        btn.style.cssText =
          "display:block; width:100%; margin:2px 0; padding:4px; border:1px solid #ccc; background:#f9f9f9; cursor:pointer;";

        // ✅ EL USUARIO DEBE HACER CLIC PARA SELECCIONAR
        btn.onclick = () => {
          data.hora = hora;
          data.fecha = fecha; // ✅ ASEGURAR QUE SE GUARDE LA FECHA
          addMessage(`Horario seleccionado: ${hora}`, "user");

          if (step === "esperando_dia_calendario") {
            // ✅ MODO AGENDAR → pedir DNI
            addMessage("Ingresa tu DNI:", "bot");
            step = "dni";
            document.getElementById("cal-wrapper").style.display = "none";
          } else if (
            step === "esperando_dia_edicion" ||
            step === "elegir_hora_edicion"
          ) {
            // ✅ MODO EDITAR → actualizar cita directamente
            fetch("/chatbot-citas/", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "actualizar_cita",
                id_cita: data.citaSeleccionada.id_cita,
                campos: {
                  fecha: data.fecha,
                  hora: data.hora,
                },
              }),
            })
              .then((res) => res.json())
              .then((res) => {
                addMessage(
                  res.success
                    ? "✅ Fecha y hora actualizadas."
                    : "❌ Error al actualizar.",
                  "bot"
                );
                step = "nombre";
                document.getElementById("cal-wrapper").style.display = "none";
              });
          }
        };
        hourList.appendChild(btn);
      });
    });
}

function cargarDiasActivos() {
  const datePicker = document.getElementById("date-picker");
  if (!datePicker) return;

  // ✅ PERMITIR HASTA 1 AÑO ADELANTE (2026 incluido)
  const fechaActual = new Date();
  const fechaMaxima = new Date(fechaActual.getFullYear() + 1, 11, 31); // 31 dic del siguiente año

  // ✅ Cargar múltiples meses si es necesario
  const mesesACargar = [];
  for (let i = 0; i < 12; i++) {
    const fecha = new Date(
      fechaActual.getFullYear(),
      fechaActual.getMonth() + i,
      1
    );
    mesesACargar.push(fecha.toISOString().slice(0, 7));
  }

  // ✅ Hacer peticiones para todos los meses
  Promise.all(
    mesesACargar.map((mes) =>
      fetch("/chatbot-citas/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "get_dias_con_horario",
          id_medico: data.id_medico,
          mes: mes,
        }),
      }).then((r) => r.json())
    )
  ).then((resultados) => {
    // ✅ Combinar todos los días disponibles
    const todosLosDias = resultados.flat();
    data.diasActivos = todosLosDias;

    datePicker.min = fechaActual.toISOString().slice(0, 10);
    datePicker.max = fechaMaxima.toISOString().slice(0, 10);

    datePicker.addEventListener("input", (e) => {
      const val = e.target.value;
      if (val && !data.diasActivos.includes(val)) {
        alert("El médico no atiende ese día");
        e.target.value = "";
      }
    });
  });
}

/* ---------- HELPERS PLN LIGERO ---------- */
function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quita tildes
    .replace(/[^\w\s]/g, " ") // signos → espacio
    .trim();
}

function fechaEnMesActual(fechaISO) {
  const hoy = new Date();
  const mesActual = hoy.getFullYear() * 12 + hoy.getMonth(); // número único
  const fecha = new Date(fechaISO);
  const mesElegido = fecha.getFullYear() * 12 + fecha.getMonth();
  return mesElegido === mesActual;
}
