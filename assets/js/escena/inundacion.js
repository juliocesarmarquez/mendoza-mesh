// Mendoza Mesh: simulador de la «inundación gestionada» de Meshtastic.
//
// Módulo puro (sin three.js ni DOM): recibe una red y devuelve la línea de
// tiempo de lo que pasa con un mensaje. Lo usan la escena 3D (malla.js) y las
// pruebas (herramientas/probar_inundacion.mjs). Sigue lo que explica
// meshtastic.html, según la documentación oficial de Meshtastic:
//
// - La radio es difusión: cuando un nodo transmite, lo reciben todos sus
//   vecinos a la vez.
// - El mensaje sale con un límite de saltos H. Quien lo retransmite le resta
//   uno; con el límite en cero, nadie lo retransmite más. Un «salto» es una
//   retransmisión (no un tramo de radio).
// - Al recibirlo por primera vez, el nodo espera un instante antes de
//   retransmitir. La espera es más corta cuanto más débil llegó la señal (SNR
//   bajo), así los nodos lejanos retransmiten primero.
// - Un CLIENT que, mientras espera, escucha que otro nodo ya lo retransmitió,
//   cancela su retransmisión. ROUTER y ROUTER_LATE retransmiten siempre (el
//   ROUTER con prioridad y el ROUTER_LATE después de todos). CLIENT_MUTE no
//   retransmite nunca.
// - Los duplicados se descartan. Si el origen escucha una retransmisión de su
//   mensaje, la toma como confirmación (ACK implícito).
//
// Es una simplificación con fines didácticos: no modela colisiones, tiempos
// reales de aire ni el enrutamiento por siguiente salto de los mensajes directos.

export const ROLES = {
  CLIENT: { retransmite: "si-nadie-lo-hizo" },
  CLIENT_MUTE: { retransmite: "nunca" },
  ROUTER: { retransmite: "siempre", factor: 0.3 },
  ROUTER_LATE: { retransmite: "siempre", tarde: true },
};

// Tiempos de la animación, en segundos (no son tiempos reales de LoRa).
export const TIEMPOS = {
  aire: 0.75,          // lo que tarda una transmisión en llegar a los vecinos
  ventanaMin: 0.25,    // espera mínima antes de retransmitir (SNR más bajo)
  ventanaRango: 1.1,   // espera extra para el SNR más alto
  azar: 0.15,          // dispersión aleatoria de la espera
  tarde: 1.6,          // espera adicional del ROUTER_LATE
};
const SNR_MIN = -15;
const SNR_MAX = 10;

// Generador pseudoaleatorio con semilla (mulberry32): mismo resultado con la misma semilla.
export function aleatorio(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Espera antes de retransmitir según el SNR con que llegó el mensaje y el rol.
export function espera(snr, rol, azar, tiempos = TIEMPOS) {
  const n = Math.min(1, Math.max(0, (snr - SNR_MIN) / (SNR_MAX - SNR_MIN)));
  let e = tiempos.ventanaMin + n * tiempos.ventanaRango + azar() * tiempos.azar;
  const r = ROLES[rol] || ROLES.CLIENT;
  if (r.factor) e *= r.factor;
  if (r.tarde) e += tiempos.ventanaMin + tiempos.ventanaRango + tiempos.tarde;
  return e;
}

/**
 * Simula un mensaje de difusión.
 * @param red      { nodos: [{ rol }], enlaces: [{ a, b, snr }] } (enlaces simétricos)
 * @param opciones { origen, saltos (1 a 7), semilla, tiempos }
 * @returns { eventos, resumen, nodos }
 *   eventos: ordenados por t. Tipos:
 *     tx        { t, nodo, saltosRestantes, original }       el nodo transmite
 *     rx        { t, nodo, desde, saltos, snr }              lo recibe por primera vez
 *     duplicado { t, nodo, desde }                           ya lo tenía: lo descarta
 *     espera    { t, nodo, hasta }                           programa su retransmisión
 *     cancela   { t, nodo, por }                             otro lo retransmitió antes
 *     ack       { t, nodo, desde }                           el origen escucha la retransmisión
 *   nodos: por nodo, { recibido, saltos, desde, snr, t, retransmitio, cancelo, motivo }
 *   resumen: { origen, saltos, total, recibieron, porSaltos, noLlego, fueraDeAlcance,
 *              transmisiones, canceladas, ack, duracion }
 */
export function simularInundacion(red, opciones) {
  const { origen, saltos: H, semilla = 1, tiempos = TIEMPOS } = opciones;
  const n = red.nodos.length;
  const azar = aleatorio(semilla);
  const vecinos = Array.from({ length: n }, () => []);
  for (const e of red.enlaces) {
    vecinos[e.a].push({ v: e.b, snr: e.snr });
    vecinos[e.b].push({ v: e.a, snr: e.snr });
  }

  const estado = red.nodos.map(() => ({
    recibido: false, saltos: null, desde: null, snr: null, t: null,
    retransmitio: false, cancelo: false, pendiente: null, motivo: null,
  }));
  const eventos = [];
  // Cola de sucesos futuros, ordenada por tiempo (la red es chica: alcanza con un arreglo).
  const cola = [];
  let orden = 0;
  function programar(suceso) {
    suceso.orden = orden++;
    let i = cola.length;
    while (i > 0 && (cola[i - 1].t > suceso.t || (cola[i - 1].t === suceso.t && cola[i - 1].orden > suceso.orden))) i--;
    cola.splice(i, 0, suceso);
  }

  function transmitir(t, nodo, saltosRestantes, original) {
    eventos.push({ tipo: "tx", t, nodo, saltosRestantes, original });
    for (const { v, snr } of vecinos[nodo]) {
      programar({ tipo: "llega", t: t + tiempos.aire, nodo: v, desde: nodo, saltosRestantes, snr });
    }
  }

  estado[origen].recibido = true;
  estado[origen].saltos = 0;
  estado[origen].t = 0;
  estado[origen].motivo = "origen";
  let transmisiones = 1;
  let canceladas = 0;
  let ack = null;
  transmitir(0, origen, H, true);

  while (cola.length) {
    const s = cola.shift();
    const yo = estado[s.nodo];
    if (s.tipo === "retransmite") {
      if (yo.pendiente !== s) continue; // fue cancelada
      yo.pendiente = null;
      yo.retransmitio = true;
      transmisiones++;
      transmitir(s.t, s.nodo, s.saltosRestantes, false);
      continue;
    }
    // s.tipo === "llega"
    if (s.nodo === origen) {
      if (ack === null) {
        ack = s.t;
        eventos.push({ tipo: "ack", t: s.t, nodo: s.nodo, desde: s.desde });
      } else {
        eventos.push({ tipo: "duplicado", t: s.t, nodo: s.nodo, desde: s.desde });
      }
      continue;
    }
    if (yo.recibido) {
      eventos.push({ tipo: "duplicado", t: s.t, nodo: s.nodo, desde: s.desde });
      // Escuchó que otro ya lo retransmitió: un CLIENT cancela su retransmisión.
      const rol = ROLES[red.nodos[s.nodo].rol] || ROLES.CLIENT;
      if (yo.pendiente && rol.retransmite === "si-nadie-lo-hizo") {
        yo.pendiente = null;
        yo.cancelo = true;
        yo.motivo = "cancelo";
        canceladas++;
        eventos.push({ tipo: "cancela", t: s.t, nodo: s.nodo, por: s.desde });
      }
      continue;
    }
    // Primera vez que lo recibe
    yo.recibido = true;
    yo.saltos = H - s.saltosRestantes;
    yo.desde = s.desde;
    yo.snr = s.snr;
    yo.t = s.t;
    eventos.push({ tipo: "rx", t: s.t, nodo: s.nodo, desde: s.desde, saltos: yo.saltos, snr: s.snr });
    const rolNombre = red.nodos[s.nodo].rol;
    const rol = ROLES[rolNombre] || ROLES.CLIENT;
    if (s.saltosRestantes <= 0) {
      yo.motivo = "sin-saltos";
    } else if (rol.retransmite === "nunca") {
      yo.motivo = "mudo";
    } else {
      const hasta = s.t + espera(s.snr, rolNombre, azar, tiempos);
      const r = { tipo: "retransmite", t: hasta, nodo: s.nodo, saltosRestantes: s.saltosRestantes - 1 };
      yo.pendiente = r;
      yo.motivo = "retransmitio";
      programar(r);
      eventos.push({ tipo: "espera", t: s.t, nodo: s.nodo, hasta });
    }
  }

  // ¿A quién no le llegó, y por qué? Distancia en tramos de radio desde el origen.
  const tramos = new Array(n).fill(-1);
  tramos[origen] = 0;
  const bfs = [origen];
  while (bfs.length) {
    const x = bfs.shift();
    for (const { v } of vecinos[x]) if (tramos[v] === -1) { tramos[v] = tramos[x] + 1; bfs.push(v); }
  }
  const recibieron = [];
  const porSaltos = {};
  const noLlego = { limite: [], sinRetransmision: [] };
  const fueraDeAlcance = [];
  for (let i = 0; i < n; i++) {
    if (i === origen) continue;
    const e = estado[i];
    if (e.recibido) {
      recibieron.push(i);
      porSaltos[e.saltos] = (porSaltos[e.saltos] || 0) + 1;
    } else if (tramos[i] === -1) {
      fueraDeAlcance.push(i);
      e.motivo = "fuera";
    } else if (tramos[i] - 1 > H) {
      // Necesitaba más retransmisiones que las que permite el límite.
      noLlego.limite.push(i);
      e.motivo = "limite";
    } else {
      // Había camino dentro del límite, pero los nodos de ese lado cancelaron o no retransmiten.
      noLlego.sinRetransmision.push(i);
      e.motivo = "sin-retransmision";
    }
    delete e.pendiente;
  }
  delete estado[origen].pendiente;

  eventos.sort((x, y) => x.t - y.t);
  const ultimo = eventos.length ? eventos[eventos.length - 1].t : 0;
  return {
    eventos,
    nodos: estado,
    resumen: {
      origen,
      saltos: H,
      total: n - 1,
      recibieron,
      porSaltos,
      maxSaltos: recibieron.reduce((m, i) => Math.max(m, estado[i].saltos), 0),
      noLlego,
      fueraDeAlcance,
      transmisiones,
      canceladas,
      ack,
      duracion: ultimo + tiempos.aire,
    },
  };
}
