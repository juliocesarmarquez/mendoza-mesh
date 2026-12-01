// Mendoza Mesh: interfaz del explorador de la malla (portada).
//
// La importa escena.js cuando la escena 3D está lista. Muestra la lista de
// nodos, los controles y la ficha de telemetría, y anuncia el resultado de los
// mensajes que mandás. Sin escena (sin WebGL o con «reducir movimiento»), todo
// esto queda oculto y se ve la invitación al simulador del Laboratorio.

// Qué hace cada rol (los mismos textos de meshtastic.html, tomados de la
// documentación del firmware 2.8).
const ROLES = {
  CLIENT: "Envía y recibe mensajes. Retransmite lo que escucha si ningún otro nodo lo hizo antes.",
  CLIENT_MUTE: "Participa de la malla, pero no retransmite los mensajes de otros.",
  ROUTER: "Nodo de infraestructura: siempre retransmite una vez y tiene prioridad.",
  ROUTER_LATE: "Siempre retransmite una vez, pero después de todos los demás.",
};
const CLASE_ROL = { ROUTER: "router", ROUTER_LATE: "router-late", CLIENT_MUTE: "client-mute", CLIENT: "client" };

const numero = (n, decimales = 0) => {
  const texto = Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: decimales, minimumFractionDigits: 0 });
  return (n < 0 ? "−" : "") + texto;
};
const textoSaltos = (n) => (n === 0 ? "directo" : n === 1 ? "1 salto" : n + " saltos");
const limite = (n) => `un límite de ${n} ${n === 1 ? "salto" : "saltos"}`;
function enumerar(nombres) {
  if (nombres.length <= 1) return nombres.join("");
  return nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1];
}

export function iniciarExplorador(seccion, api) {
  const $ = (s) => seccion.querySelector(s);
  const bloqueNodos = $('[data-explorador="nodos"]');
  const lista = $('[data-explorador="lista"]');
  const controles = $('[data-explorador="controles"]');
  const ayuda = $('[data-explorador="ayuda"]');
  const sinEscena = $('[data-explorador="sin-escena"]');
  const ficha = $('[data-explorador="ficha"]');
  const anuncio = $('[data-explorador="estado"]');
  const rango = $("#explorador-saltos");
  const salida = $('[data-explorador="saltos-valor"]');
  const botonPausa = $('[data-accion="pausa"]');
  const botonAzar = $('[data-accion="azar"]');
  const botonPantalla = $('[data-accion="pantalla"]');
  const botonCerrar = $('[data-accion="cerrar-ficha"]');
  const botonEnviar = $('[data-accion="enviar-desde"]');
  const campo = (nombre) => ficha.querySelector(`[data-campo="${nombre}"]`);

  // Etiqueta que sigue al nodo señalado con el puntero
  const etiqueta = document.createElement("div");
  etiqueta.className = "explorador__etiqueta";
  etiqueta.setAttribute("aria-hidden", "true");
  etiqueta.hidden = true;
  seccion.appendChild(etiqueta);

  let seleccionado = -1;
  let encima = -1;
  let botones = [];
  let detalles = [];

  // --- Lista de nodos -----------------------------------------------------------------
  function pintarLista() {
    lista.textContent = "";
    botones = [];
    detalles = [];
    for (const n of api.nodos()) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nodo-boton nodo-boton--" + CLASE_ROL[n.rol];
      b.dataset.nodo = n.i;
      const nombre = document.createElement("span");
      nombre.className = "nodo-boton__nombre";
      nombre.textContent = n.nombre;
      const detalle = document.createElement("span");
      detalle.className = "nodo-boton__detalle";
      detalle.textContent = n.corto;
      const rol = document.createElement("span");
      rol.className = "nodo-boton__rol";
      rol.textContent = n.rol;
      b.append(nombre, detalle, rol);
      li.append(b);
      lista.append(li);
      botones.push(b);
      detalles.push(detalle);
    }
    marcarSeleccion();
  }
  function marcarSeleccion() {
    botones.forEach((b, i) => {
      if (i === seleccionado) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }
  function detalle(i, texto) {
    const n = api.nodos()[i];
    if (detalles[i]) detalles[i].textContent = texto ? `${n.corto} · ${texto}` : n.corto;
  }

  // --- Ficha de telemetría ------------------------------------------------------------
  function historia(d) {
    const m = d.mensaje;
    if (!m) return "Todavía no pasó ningún mensaje por este nodo.";
    if (m.origen === d.i) {
      if (m.enCurso) return `Está enviando un mensaje con ${limite(m.saltosLimite)}.`;
      return m.ack !== null
        ? `Envió un mensaje con ${limite(m.saltosLimite)}. Escuchó que otro nodo lo retransmitía: esa es su confirmación implícita (ACK).`
        : `Envió un mensaje con ${limite(m.saltosLimite)}. Nadie lo retransmitió, así que no recibió la confirmación implícita.`;
    }
    if (!m.recibido) {
      if (m.enCurso) return `El mensaje de ${m.nombreOrigen} todavía no llegó a este nodo.`;
      if (m.motivo === "limite") return `No le llegó el mensaje de ${m.nombreOrigen}: hacían falta más saltos que el límite (${m.saltosLimite}). Probá subirlo.`;
      if (m.motivo === "fuera") return `No le llegó el mensaje de ${m.nombreOrigen}: no tiene enlace de radio con el resto de la malla.`;
      return `No le llegó el mensaje de ${m.nombreOrigen}: había camino, pero los nodos de ese lado cancelaron su retransmisión o no retransmiten. Es un límite conocido de la inundación gestionada.`;
    }
    const via = m.desde === m.origen ? `directamente de ${m.nombreOrigen}` : `de ${m.nombreOrigen}, a través de ${m.nombreDesde}`;
    let texto = `Recibió el mensaje ${via} (${textoSaltos(m.saltos)}).`;
    if (m.motivo === "retransmitio") texto += m.retransmitio ? " Lo retransmitió." : " Espera su turno para retransmitirlo.";
    else if (m.motivo === "cancelo") texto += " Iba a retransmitirlo, pero escuchó que otro nodo ya lo había hecho y canceló.";
    else if (m.motivo === "mudo") texto += " Como es CLIENT_MUTE, no retransmite mensajes de otros.";
    else if (m.motivo === "sin-saltos") texto += " Llegó con el límite de saltos en cero, así que no lo retransmite.";
    return texto;
  }

  function pintarFicha() {
    if (seleccionado < 0) return;
    const d = api.datos(seleccionado);
    const m = d.mensaje;
    ficha.className = "ficha ficha--" + CLASE_ROL[d.rol];
    campo("rol").textContent = d.rol;
    campo("nombre").textContent = d.nombre;
    campo("id").textContent = d.id;
    campo("corto").textContent = d.corto;
    let saltos = "—";
    if (m) {
      if (m.origen === d.i) saltos = "origen";
      else if (m.recibido) saltos = m.saltos === 0 ? "directo" : String(m.saltos);
      else saltos = m.enCurso ? "…" : "no llegó";
    }
    campo("saltos").textContent = saltos;
    campo("vecinos").textContent = String(d.vecinos);
    const conSenal = m && m.recibido && m.snr !== null;
    campo("snr").textContent = conSenal ? numero(m.snr, 2) + " dB" : "—";
    campo("rssi").textContent = conSenal ? numero(m.rssi) + " dBm" : "—";
    campo("bateria").textContent = d.bateria + " %";
    campo("bateria-barra").style.width = d.bateria + "%";
    campo("rol-nombre").textContent = d.rol + ":";
    campo("explicacion").textContent = ROLES[d.rol] || "";
    campo("historia").textContent = historia(d);
  }

  function abrirFicha() {
    ficha.hidden = false;
    api.suspender(true);
    pintarFicha();
  }
  function cerrarFicha() {
    const teniaFoco = ficha.contains(document.activeElement);
    const antes = seleccionado;
    api.seleccionar(-1);
    if (teniaFoco && botones[antes]) botones[antes].focus();
  }

  // --- Anuncios (solo para los mensajes que mandás vos) ---------------------------------
  function anunciar(resumen) {
    const nodos = api.nodos();
    const nombre = (i) => nodos[i].nombre;
    const r = resumen;
    let texto = `Mensaje de ${nombre(r.origen)} con ${limite(r.saltos)}: llegó a ${r.recibieron.length} de ${r.total} nodos`;
    texto += r.recibieron.length ? `, el más lejano en ${textoSaltos(r.maxSaltos)}.` : ".";
    if (r.noLlego.limite.length) texto += ` Por el límite de saltos no les llegó a ${enumerar(r.noLlego.limite.map(nombre))}.`;
    if (r.noLlego.sinRetransmision.length) texto += ` Por retransmisiones canceladas no les llegó a ${enumerar(r.noLlego.sinRetransmision.map(nombre))}.`;
    if (r.fueraDeAlcance.length) texto += ` Fuera de alcance: ${enumerar(r.fueraDeAlcance.map(nombre))}.`;
    anuncio.textContent = texto;
  }

  // --- Eventos de la interfaz -------------------------------------------------------------
  function alClicLista(e) {
    const b = e.target.closest("button[data-nodo]");
    if (b) api.enviar(Number(b.dataset.nodo));
  }
  function alCambiarSaltos() {
    api.saltos = Number(rango.value);
    salida.textContent = String(api.saltos);
  }
  function alPausar() {
    api.pausar(!api.pausado);
    botonPausa.setAttribute("aria-pressed", String(api.pausado));
  }
  function alAzar() { api.enviarAlAzar(); }
  function alPantalla() { api.pantallaCompleta(); }
  function alCambiarPantalla() {
    botonPantalla.setAttribute("aria-pressed", String(document.fullscreenElement === seccion));
  }
  function alTecla(e) {
    if (e.key === "Escape" && !ficha.hidden) {
      e.preventDefault();
      cerrarFicha();
    }
  }
  function alEnviarDesde() { if (seleccionado >= 0) api.enviar(seleccionado); }

  lista.addEventListener("click", alClicLista);
  rango.addEventListener("input", alCambiarSaltos);
  botonPausa.addEventListener("click", alPausar);
  botonAzar.addEventListener("click", alAzar);
  botonPantalla.addEventListener("click", alPantalla);
  botonCerrar.addEventListener("click", cerrarFicha);
  botonEnviar.addEventListener("click", alEnviarDesde);
  document.addEventListener("keydown", alTecla);
  document.addEventListener("fullscreenchange", alCambiarPantalla);

  // --- Mostrar la interfaz ----------------------------------------------------------------
  api.saltos = Number(rango.value) || 3;
  salida.textContent = String(api.saltos);
  botonPantalla.hidden = !document.fullscreenEnabled || !seccion.requestFullscreen;
  bloqueNodos.hidden = false;
  controles.hidden = false;
  ayuda.hidden = false;
  sinEscena.hidden = true;
  pintarLista();

  return {
    alAviso(tipo, datos) {
      if (tipo === "envio") {
        api.nodos().forEach((_, i) => detalle(i, ""));
        detalle(datos.origen, "origen");
      } else if (tipo === "rx") {
        detalle(datos.nodo, textoSaltos(datos.saltos));
      } else if (tipo === "fin") {
        const r = datos.resumen;
        for (const i of [...r.noLlego.limite, ...r.noLlego.sinRetransmision, ...r.fueraDeAlcance]) detalle(i, "no llegó");
        if (datos.porUsuario) anunciar(r);
      }
      if (seleccionado >= 0 && (tipo !== "tx" || datos.nodo === seleccionado)) pintarFicha();
    },
    alReconstruir() {
      seleccionado = -1;
      ficha.hidden = true;
      api.suspender(false);
      pintarLista();
    },
    alSenalar(i) {
      encima = i;
      etiqueta.hidden = i < 0;
      if (i >= 0) {
        const n = api.nodos()[i];
        etiqueta.textContent = `${n.nombre} · ${n.rol}`;
      }
    },
    alSeleccionar(i) {
      seleccionado = i;
      marcarSeleccion();
      if (i >= 0) abrirFicha();
      else {
        ficha.hidden = true;
        api.suspender(false);
      }
    },
    alReanudar() { botonPausa.setAttribute("aria-pressed", "false"); },
    alCuadro() {
      if (encima < 0) return;
      const p = api.posicion(encima);
      if (!p) { etiqueta.hidden = true; return; }
      etiqueta.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    },
    destruir() {
      lista.removeEventListener("click", alClicLista);
      rango.removeEventListener("input", alCambiarSaltos);
      botonPausa.removeEventListener("click", alPausar);
      botonAzar.removeEventListener("click", alAzar);
      botonPantalla.removeEventListener("click", alPantalla);
      botonCerrar.removeEventListener("click", cerrarFicha);
      botonEnviar.removeEventListener("click", alEnviarDesde);
      document.removeEventListener("keydown", alTecla);
      document.removeEventListener("fullscreenchange", alCambiarPantalla);
      etiqueta.remove();
      lista.textContent = "";
      bloqueNodos.hidden = true;
      controles.hidden = true;
      ayuda.hidden = true;
      ficha.hidden = true;
      sinEscena.hidden = false;
    },
  };
}
