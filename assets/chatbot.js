let step = "saludo";
// Saludo inicial al cargar la página
window.addEventListener("DOMContentLoaded", () => {
  addMessage(
    "¡Hola! Bienvenido a Clinica Regional. ¿Cuál es tu nombre?",
    "bot"
  );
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
      fetch("controllers/ChatbotController.php", {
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
  if (/^[1-4]$/.test(msg)) {
    handleMenuOption(msg);
  } else {
    console.log("🧠 Enviando a PLN:", msg);
    fetch("nlp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: msg }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Respuesta HTTP no ok");
        return res.json();
      })
      .then((data) => {
        console.log("📥 Respuesta PLN:", data);
        if (data.intent) {
          handleIntent(data.intent);
        } else {
          addMessage("No entendí lo que quieres decir. Por favor, intenta de nuevo.", "bot");
        }
      })
      .catch((err) => {
        console.error("❌ Error al llamar PLN:", err);
        addMessage("Error al procesar tu mensaje. Intenta más tarde.", "bot");
      });
  }
} else if (step === "especialidad") {
    const entrada = msg.trim().toLowerCase(); // normalizamos

    fetch("chatbot", {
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
        fetch("chatbot.php", {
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

    // búsqueda por NOMBRE o APELLIDO (coincidencia parcial)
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
    addMessage("Elige un día en el calendario:", "bot");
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
    const diaSemana = new Date(data.fecha).getDay() || 7;
    fetch("controllers/ChatbotController.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "get_franjas_disponibles_edicion",
        id_medico: parseInt(data.id_medico),
        dia_semana: diaSemana,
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
        step = "elegir_hora_edicion";
      });
  } else if (step === "esperando_dia_edicion") {
    const diaSemana = new Date(data.fecha).getDay() || 7;
    fetch("controllers/ChatbotController.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "get_franjas_disponibles_edicion",
        id_medico: parseInt(data.id_medico),
        dia_semana: diaSemana,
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
        step = "elegir_hora_edicion";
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
  } else if (step === "confirmar") {
    const confirm = msg.trim().toLowerCase();
    if (confirm === "si" || confirm.startsWith("si") || confirm === "sí") {
      fetch("controllers/ChatbotController.php", {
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
          fecha: data.fecha,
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
        });
    } else {
      addMessage("❌ Proceso cancelado.", "bot");
      step = "nombre";
    }
  } else if (step === "consultar_dni") {
    fetch("controllers/ChatbotController.php", {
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
      });
  } else if (step === "editar_dni") {
    data.dni = msg;
    fetch("controllers/ChatbotController.php", {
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
      fetch("controllers/ChatbotController.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "get_medicos",
          especialidad: data.citaSeleccionada.especialidad,
        }),
      })
        .then((res) => res.json())
        .then((medicos) => {
          const nombres = medicos.map(
            (m) => `${m.primer_nombre} ${m.apellido_paterno}`
          );
          addMessage("Elige nuevo médico:\n" + lista.join("\n"), "bot");
          step = "editar_medico";
        });
    } else if (campo === "fecha") {
      data.id_medico = parseInt(data.citaSeleccionada.id_medico);
      addMessage("Elige un día en el calendario:", "bot");
      mostrarCalendario(); // 👉 muestra el calendario flotante
      cargarDiasActivos(); // 👉 carga los días que atiende ese médico
      step = "esperando_dia_edicion";
    } else if (campo === "hora") {
      addMessage("Ingresa nueva hora (HH:MM):", "bot");
      step = "editar_hora";
    } else if (campo === "especialidad") {
      fetch("controllers/ChatbotController.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_especialidades" }),
      })
        .then((res) => res.json())
        .then((especialidades) => {
          addMessage(
            "Elige nueva especialidad:\n" + especialidades.join("\n"),
            "bot"
          );
          step = "editar_especialidad";
        });
    }
  } else if (step === "editar_medico") {
    const id_medico = parseInt(msg);
    fetch("controllers/ChatbotController.php", {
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
    fetch("controllers/ChatbotController.php", {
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
      });
  } else if (step === "editar_hora") {
    const horaUsuario = msg; // HH:MM
    fetch("controllers/ChatbotController.php", {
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
    fetch("controllers/ChatbotController.php", {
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
        fetch("controllers/ChatbotController.php", {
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
    fetch("controllers/ChatbotController.php", {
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
    fetch("controllers/ChatbotController.php", {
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
      fetch("controllers/ChatbotController.php", {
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
        });
    } else {
      addMessage("❌ Eliminación cancelada.", "bot");
      step = "nombre";
    }
  }
}

/* ---------- CALENDARIO FLOTANTE ---------- */
const calWrapper = document.getElementById("cal-wrapper");
const datePicker = document.getElementById("date-picker");
const hourList = document.getElementById("hour-list");
const closeBtn = document.getElementById("close-cal");

// Mostrar calendario cuando el bot pida fecha
// Mostrar calendario cuando el bot pida fecha
function mostrarCalendario() {
  console.log("🔔 mostrarCalendario() ejecutado");

  const wrapper = document.getElementById("cal-wrapper");
  if (!wrapper) {
    console.error("❌ #cal-wrapper no encontrado");
    return;
  }
  wrapper.style.display = "block";

  const dp = document.getElementById("date-picker");
  if (!dp) return;

  dp.focus();
  dp.value = ""; // limpia para que change sí dispare

  // Listener seguro
  dp.onchange = () => {
    const fecha = dp.value;
    if (!fecha) return;
    if (!data.diasActivos.includes(fecha)) {
      alert("El médico no atiende ese día");
      return;
    }
    obtenerHorarios(fecha);
  };

  // 👇 Refresca horarios incluso si ya hay una fecha seleccionada
  if (dp.value) obtenerHorarios(dp.value);
}

// Petición AJAX para horarios disponibles
function obtenerHorarios(fecha) {
  const dia = new Date(fecha).getDay() || 7;
  fetch(`controllers/ChatbotController.php?t=${Date.now()}`, {
    // 👉 sin caché
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "get_franjas_disponibles",
      id_medico: parseInt(data.id_medico),
      dia_semana: dia,
      fecha: fecha,
    }),
  })
    .then((r) => r.json())
    .then((res) => {
      const franjas = res.franjas || [];
      const ocupadas = (res.ocupadas || []).map((h) => h.slice(0, 5)); // "08:00:00" → "08:00"

      const hourList = document.getElementById("hour-list");
      if (!hourList) {
        console.error("❌ hour-list no encontrado");
        return;
      }
      hourList.innerHTML = "";

      // ✅ Filtra solo horarios LIBRES
      const disponibles = franjas.filter((f) => !ocupadas.includes(f));

      if (!disponibles.length) {
        hourList.innerHTML = "<small>Sin horarios libres</small>";
        return;
      }

      disponibles.forEach((h) => {
        const b = document.createElement("button");
        b.textContent = h;
        b.style.cssText = "width:100%;margin:2px 0;font-size:13px;padding:4px;";
        b.onclick = () => {
          addMessage(h, "user");
          data.hora = h;
          data.fecha = fecha;

          const wrapper = document.getElementById("cal-wrapper");
          if (wrapper) wrapper.style.display = "none";

          /* -------- flujo EDITAR -------- */
          if (step === "esperando_dia_edicion") {
            // Guardamos la hora que ya eligió
            data.hora = h;
            // Actualizamos la cita directamente
            fetch("controllers/ChatbotController.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "actualizar_cita",
                id_cita: data.citaSeleccionada.id_cita,
                campos: { fecha: data.fecha, hora: h },
              }),
            })
              .then((r) => r.json())
              .then((res) => {
                addMessage(
                  res.success
                    ? "✅ Fecha y hora actualizadas."
                    : "❌ Error al actualizar.",
                  "bot"
                );
                step = "nombre";
              });
            return;
          }

          /* ---- flujo CREAR (seguir como antes) ---- */
          if (step === "esperando_dia_calendario") {
            addMessage("Ingresa tu DNI:", "bot");
            step = "dni";
          }

          document.getElementById("input").focus();
        };
        hourList.appendChild(b);
      });
    });
}

/* ----------  CALENDARIO INTELIGENTE  ---------- */
function cargarDiasActivos() {
  console.log("🔔 cargarDiasActivos() ejecutado");
  const datePicker = document.getElementById("date-picker");
  const hourList = document.getElementById("hour-list");
  if (!datePicker || !hourList) {
    console.error("❌ date-picker o hour-list no encontrados");
    return;
  }

  const mes = new Date().toISOString().slice(0, 7);
  fetch("controllers/ChatbotController.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "get_dias_con_horario",
      id_medico: data.id_medico,
      mes,
    }),
  })
    .then((r) => r.json())
    .then((dias) => {
      data.diasActivos = dias; // ['2025-12-02','2025-12-04'...]
      datePicker.min = new Date().toISOString().slice(0, 10);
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
