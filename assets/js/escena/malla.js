// Mendoza Mesh: la malla de nodos de la escena 3D.
// Nodos ficticios en el valle, las lomas y las cumbres, con rol y nombre;
// enlaces de radio donde hay línea de vista; y mensajes que se propagan con la
// inundación gestionada de Meshtastic (inundacion.js). No representa la red real.
import * as THREE from "../../../vendor/three/three.min.js";
import { alturaEn } from "./terreno.js";
import { simularInundacion, aleatorio, TIEMPOS } from "./inundacion.js";

const ADITIVA = 2;            // THREE.AdditiveBlending (constante de three.js)
const ESPACIO_PUNTOS = 1.1;   // distancia entre los puntos que fluyen por un enlace
const MAX_COMETAS = 72;       // mensajes en vuelo a la vez
const ESTELA = 10;            // puntos de la estela de cada mensaje
const MAX_ONDAS = 16;         // ondas de transmisión a la vez
const SEGMENTOS_ARCO = 10;    // tramos con que se dibuja cada enlace
const PERSISTENCIA = 3.2;     // segundos que se ve el resultado de un mensaje

// Nombres ficticios (largo y corto, como en Meshtastic: hasta 4 caracteres).
const NOMBRES = {
  valle: [["Plaza Central", "PLZC"], ["Escuela Rural", "ESCR"], ["Bodega del Sur", "BDGS"], ["Finca Álamos", "FNCA"], ["Acequia Norte", "ACQN"], ["Pueblo Viejo", "PBVJ"]],
  lomas: [["Loma Ventosa", "LMVT"], ["Mirador Este", "MRDE"], ["Puesto del Arroyo", "PSTA"], ["Refugio Bajo", "RFGB"]],
  cumbres: [["Cumbre Norte", "CMBN"], ["Pico Nevado", "PCNV"], ["Filo Alto", "FLAL"], ["Portezuelo", "PRTZ"], ["Cumbre Sur", "CMBS"], ["Cerro Solitario", "CRSL"]],
};

// Texturas radiales dibujadas en un canvas: [posición, opacidad] de 0 (centro) a 1 (borde).
function texturaRadial(paradas, lado = 64) {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = lado;
  const ctx = lienzo.getContext("2d");
  const g = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
  for (const [pos, a] of paradas) g.addColorStop(pos, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, lado, lado);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}
// Brillo suave, casi gaussiano: halos, mensajes y puntos de los enlaces.
const texturaPunto = () => texturaRadial([[0, 1], [0.18, 0.62], [0.42, 0.22], [0.7, 0.05], [1, 0]]);
// Núcleo del nodo: un disco con el borde difuso (sin serrucho).
const texturaNucleo = () => texturaRadial([[0, 1], [0.55, 1], [0.72, 0.85], [0.84, 0.25], [1, 0]]);
// Anillo fino y difuso (selección, puntero y ondas de radio); su radio es 0.86.
const RADIO_ANILLO = 0.86;
const texturaAnillo = () => texturaRadial([[0, 0], [0.72, 0], [0.86, 1], [0.97, 0], [1, 0]], 128);

// Busca el punto más alto cerca de (x, z): los nodos de cumbre van en las cimas.
function cumbreCerca(x, z, radio) {
  let mejor = { x, z, y: alturaEn(x, z) };
  for (let i = -3; i <= 3; i++) {
    for (let k = -3; k <= 3; k++) {
      const px = x + (i / 3) * radio, pz = z + (k / 3) * radio;
      const y = alturaEn(px, pz);
      if (y > mejor.y) mejor = { x: px, z: pz, y };
    }
  }
  return mejor;
}

// ¿Hay línea de vista entre las antenas de a y b? Se muestrea el terreno.
function hayVista(a, b) {
  const pasos = 32;
  for (let k = 1; k < pasos; k++) {
    const s = k / pasos;
    const y = a.y + (b.y - a.y) * s;
    if (alturaEn(a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * s) > y - 0.3) return false;
  }
  return true;
}

/**
 * Crea la malla.
 * @param cfg        preset (cantidad de nodos, intervalo de los envíos automáticos)
 * @param mitadAncho función z → media anchura útil en x a esa profundidad
 * @param camara     cámara (tamaño de los nodos según la distancia y orientación)
 * @param avisar     función (tipo, datos) que recibe lo que pasa en la simulación
 */
export function crearMalla(cfg, mitadAncho, camara, avisar = () => {}) {
  const grupo = new THREE.Object3D();
  const azar = aleatorio(915);

  // --- Nodos: valle (pueblos), lomas y cumbres -------------------------------
  const reparto = cfg.nodos >= 12 ? [4, 4, 6] : cfg.nodos >= 9 ? [3, 3, 3] : [2, 2, 3];
  const bandas = [
    { nombre: "valle", z: [3, 10], cumbre: 0 },
    { nombre: "lomas", z: [-18, -8], cumbre: 3 },
    { nombre: "cumbres", z: [-44, -28], cumbre: 4.5 },
  ];
  const nodos = [];
  bandas.forEach((banda, b) => {
    const n = reparto[b];
    for (let i = 0; i < n; i++) {
      const z = banda.z[0] + azar() * (banda.z[1] - banda.z[0]);
      const fraccion = (i + 0.5) / n + (azar() - 0.5) * (0.6 / n);
      const x = (fraccion * 2 - 1) * mitadAncho(z) * 0.86;
      let lugar = banda.cumbre ? cumbreCerca(x, z, banda.cumbre) : { x, z, y: alturaEn(x, z) };
      // Sin nodos encimados: si la cima ya tiene uno cerca, se queda donde estaba.
      if (nodos.some((o) => Math.hypot(o.x - lugar.x, o.z - lugar.z) < 7)) lugar = { x, z, y: alturaEn(x, z) };
      const distancia = camara.position.distanceTo(new THREE.Vector3(lugar.x, lugar.y, lugar.z));
      const escala = distancia * 0.0125;
      const [nombre, corto] = NOMBRES[banda.nombre][i % NOMBRES[banda.nombre].length];
      nodos.push({
        nombre, corto, banda: banda.nombre, rol: "CLIENT",
        x: lugar.x, y: lugar.y + escala * 2.4, z: lugar.z, suelo: lugar.y, escala,
        bateria: Math.round(46 + azar() * 52),
        vecinos: [],
      });
    }
  });
  // Roles: los ROUTER en las cumbres más altas, un ROUTER_LATE y un nodo mudo
  // en el valle (por ejemplo, un segundo equipo en la misma casa).
  const cumbres = nodos.filter((n) => n.banda === "cumbres").sort((a, b) => b.suelo - a.suelo);
  const routers = cumbres.length >= 6 ? 2 : 1;
  cumbres.forEach((n, i) => {
    if (i < routers) n.rol = "ROUTER";
    else if (i === routers && cumbres.length >= 3) n.rol = "ROUTER_LATE";
  });
  const valle = nodos.filter((n) => n.banda === "valle");
  if (valle.length >= 3) valle[2].rol = "CLIENT_MUTE";
  nodos.forEach((n, i) => {
    n.i = i;
    n.id = "!mm" + i.toString(16).padStart(2, "0");
  });

  // --- Enlaces: donde hay línea de vista, con la red siempre conectada --------
  const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.5, a.z - b.z);
  const pares = [];
  for (let i = 0; i < nodos.length; i++) {
    for (let k = i + 1; k < nodos.length; k++) {
      pares.push({ a: i, b: k, d: dist(nodos[i], nodos[k]), vista: hayVista(nodos[i], nodos[k]) });
    }
  }
  pares.sort((p, q) => p.d - q.d);
  const grupoDe = nodos.map((_, i) => i);
  const raiz = (i) => (grupoDe[i] === i ? i : (grupoDe[i] = raiz(grupoDe[i])));
  const enlaces = [];
  // Primero un árbol con los enlaces más cortos con línea de vista; si algún
  // nodo queda aislado, se lo une con el enlace más corto que haya.
  for (const pasada of [true, false]) {
    for (const p of pares) {
      if (pasada && !p.vista) continue;
      if (raiz(p.a) !== raiz(p.b)) { grupoDe[raiz(p.a)] = raiz(p.b); enlaces.push(p); }
    }
  }
  for (const e of enlaces) { nodos[e.a].vecinos.push(e.b); nodos[e.b].vecinos.push(e.a); }
  // …y después algunos enlaces cortos más, para que sea una malla y no un árbol.
  const umbral = pares[Math.floor(pares.length * 0.2)].d;
  for (const p of pares) {
    if (p.d > umbral || !p.vista || enlaces.includes(p)) continue;
    if (nodos[p.a].vecinos.length > 3 || nodos[p.b].vecinos.length > 3) continue;
    enlaces.push(p);
    nodos[p.a].vecinos.push(p.b);
    nodos[p.b].vecinos.push(p.a);
  }
  // SNR y RSSI simulados: bajan con la distancia.
  const dRef = Math.max(...enlaces.map((e) => e.d));
  for (const e of enlaces) {
    const f = e.d / dRef;
    e.snr = Math.round(Math.max(-15, Math.min(10, 9 - 22 * f + (azar() - 0.5) * 3)) * 4) / 4;
    e.rssi = Math.round(Math.max(-125, Math.min(-40, -48 - 66 * f + (azar() - 0.5) * 6)));
  }
  const red = { nodos: nodos.map((n) => ({ rol: n.rol })), enlaces };
  const enlaceEntre = (a, b) => enlaces.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));

  // --- Geometrías ---------------------------------------------------------------
  const textura = texturaPunto();
  const auxiliar = new THREE.Object3D();

  // Nodos: un núcleo de borde difuso y un halo que brilla (los dos miran siempre a la cámara)
  const plano = new THREE.PlaneGeometry(2, 2);
  const matNucleo = new THREE.MeshBasicMaterial({ map: texturaNucleo(), transparent: true, depthWrite: false });
  const matHaloNodo = new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, blending: ADITIVA });
  const instNucleos = new THREE.InstancedMesh(plano, matNucleo, nodos.length);
  const instHalos = new THREE.InstancedMesh(plano, matHaloNodo, nodos.length);
  instHalos.renderOrder = 2;
  instNucleos.renderOrder = 3;
  instNucleos.frustumCulled = instHalos.frustumCulled = false;
  grupo.add(instHalos, instNucleos);

  // Mástiles
  const mastiles = new Float32Array(nodos.length * 6);
  nodos.forEach((n, i) => mastiles.set([n.x, n.suelo, n.z, n.x, n.y, n.z], i * 6));
  const geoMastiles = new THREE.BufferGeometry();
  geoMastiles.setAttribute("position", new THREE.BufferAttribute(mastiles, 3));
  const matMastil = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.45 });
  grupo.add(new THREE.LineSegments(geoMastiles, matMastil));

  // Enlaces: un arco tenue entre nodos, con puntos que fluyen despacio
  function enArco(a, b, s, largo, destino, desde) {
    destino[desde] = a.x + (b.x - a.x) * s;
    destino[desde + 1] = a.y + (b.y - a.y) * s + Math.sin(Math.PI * s) * largo * 0.07;
    destino[desde + 2] = a.z + (b.z - a.z) * s;
  }
  const tramos = enlaces.map((e) => {
    const a = nodos[e.a], b = nodos[e.b];
    const largo = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    return { a, b, largo, cantidad: Math.max(2, Math.floor(largo / ESPACIO_PUNTOS)) };
  });
  const arcos = new Float32Array(tramos.length * SEGMENTOS_ARCO * 6);
  tramos.forEach((tr, i) => {
    for (let k = 0; k < SEGMENTOS_ARCO; k++) {
      const base = (i * SEGMENTOS_ARCO + k) * 6;
      enArco(tr.a, tr.b, k / SEGMENTOS_ARCO, tr.largo, arcos, base);
      enArco(tr.a, tr.b, (k + 1) / SEGMENTOS_ARCO, tr.largo, arcos, base + 3);
    }
  });
  const geoArcos = new THREE.BufferGeometry();
  geoArcos.setAttribute("position", new THREE.BufferAttribute(arcos, 3));
  const matArco = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false });
  grupo.add(new THREE.LineSegments(geoArcos, matArco));

  const totalPuntos = tramos.reduce((s, t) => s + t.cantidad, 0);
  const geoPuntos = new THREE.BufferGeometry();
  const posPuntos = new THREE.BufferAttribute(new Float32Array(totalPuntos * 3), 3);
  posPuntos.setUsage(THREE.DynamicDrawUsage);
  geoPuntos.setAttribute("position", posPuntos);
  const matPuntos = new THREE.PointsMaterial({ size: 0.42, map: textura, transparent: true, depthWrite: false, opacity: 0.55, blending: ADITIVA });
  const puntos = new THREE.Points(geoPuntos, matPuntos);
  puntos.frustumCulled = false;
  grupo.add(puntos);
  function moverPuntos(t) {
    const arr = posPuntos.array;
    const fase = (t * 0.35) % 1;
    let j = 0;
    for (const tr of tramos) {
      for (let k = 0; k < tr.cantidad; k++) {
        enArco(tr.a, tr.b, (k + fase) / tr.cantidad, tr.largo, arr, j);
        j += 3;
      }
    }
    posPuntos.needsUpdate = true;
  }

  // Mensajes en vuelo («cometas»): cabeza, halo y estela que se apaga
  const geoCabezas = new THREE.BufferGeometry();
  const posCabezas = new THREE.BufferAttribute(new Float32Array(MAX_COMETAS * 3), 3);
  posCabezas.setUsage(THREE.DynamicDrawUsage);
  geoCabezas.setAttribute("position", posCabezas);
  geoCabezas.setDrawRange(0, 0);
  const matCabeza = new THREE.PointsMaterial({ size: 1.5, map: textura, transparent: true, depthWrite: false, blending: ADITIVA });
  const matHaloCabeza = new THREE.PointsMaterial({ size: 4.6, map: textura, transparent: true, depthWrite: false, blending: ADITIVA, opacity: 0.3 });
  const cabezas = new THREE.Points(geoCabezas, matCabeza);
  const halos = new THREE.Points(geoCabezas, matHaloCabeza);
  const geoEstela = new THREE.BufferGeometry();
  const posEstela = new THREE.BufferAttribute(new Float32Array(MAX_COMETAS * ESTELA * 3), 3);
  const colEstela = new THREE.BufferAttribute(new Float32Array(MAX_COMETAS * ESTELA * 3), 3);
  posEstela.setUsage(THREE.DynamicDrawUsage);
  colEstela.setUsage(THREE.DynamicDrawUsage);
  geoEstela.setAttribute("position", posEstela);
  geoEstela.setAttribute("color", colEstela);
  geoEstela.setDrawRange(0, 0);
  const matEstela = new THREE.PointsMaterial({ size: 0.95, map: textura, transparent: true, depthWrite: false, blending: ADITIVA, vertexColors: true });
  const estela = new THREE.Points(geoEstela, matEstela);
  cabezas.frustumCulled = halos.frustumCulled = estela.frustumCulled = false;
  cabezas.renderOrder = halos.renderOrder = estela.renderOrder = 4;
  grupo.add(estela, halos, cabezas);
  const cometas = Array.from({ length: MAX_COMETAS }, () => ({ activo: false, de: null, a: null, inicio: 0, largo: 0 }));

  // Ondas: la transmisión de radio que se expande desde el nodo. No las tapa el
  // terreno (el corte se veía como un arco roto): son una señal, no un objeto.
  const texAnillo = texturaAnillo();
  const ondas = Array.from({ length: MAX_ONDAS }, () => {
    const m = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: texAnillo, transparent: true, depthWrite: false, depthTest: false, opacity: 0, blending: ADITIVA }));
    m.visible = false;
    m.renderOrder = 1;
    grupo.add(m);
    return { malla: m, inicio: -10, nodo: null, duracion: 1.6, crece: true };
  });
  let turnoOnda = 0;
  function onda(nodo, t, color, crece = true, duracion = 1.6) {
    const o = ondas[turnoOnda++ % ondas.length];
    o.inicio = t;
    o.nodo = nodo;
    o.crece = crece;
    o.duracion = duracion;
    o.malla.material.color.copy(color);
  }

  // Anillos de selección y de «puntero encima»
  const matSeleccion = new THREE.MeshBasicMaterial({ map: texAnillo, transparent: true, depthWrite: false, opacity: 0.95 });
  const anilloSeleccion = new THREE.Mesh(plano, matSeleccion);
  const matEncima = new THREE.MeshBasicMaterial({ map: texAnillo, transparent: true, depthWrite: false, opacity: 0.6 });
  const anilloEncima = new THREE.Mesh(plano, matEncima);
  anilloSeleccion.visible = anilloEncima.visible = false;
  anilloSeleccion.renderOrder = anilloEncima.renderOrder = 5;
  grupo.add(anilloSeleccion, anilloEncima);
  let seleccionado = -1;
  let encima = -1;

  // --- Colores --------------------------------------------------------------------
  let colores = null;
  const colorRol = (rol) => {
    if (!colores) return new THREE.Color(1, 1, 1);
    return rol === "ROUTER" ? colores.rolRouter : rol === "ROUTER_LATE" ? colores.rolLate : rol === "CLIENT_MUTE" ? colores.rolMute : colores.rolClient;
  };
  const _c = new THREE.Color();
  const _blanco = new THREE.Color(1, 1, 1);

  // Estado visual de cada nodo durante y después de un mensaje
  const visual = nodos.map(() => ({ energia: 0, estado: "reposo", hasta: 0 }));

  let tiempoVisual = 0; // para la respiración de los halos
  function ubicarNodos() {
    const q = camara.quaternion;
    for (let i = 0; i < nodos.length; i++) {
      const n = nodos[i];
      const v = visual[i];
      const destaca = i === seleccionado || i === encima ? 0.2 : 0;
      const s = n.escala * (1 + v.energia * 0.5 + destaca);
      // En reposo, el halo respira despacio (cada nodo a su ritmo).
      const respira = 1 + 0.07 * Math.sin(tiempoVisual * 1.4 + i * 1.7);
      auxiliar.position.set(n.x, n.y, n.z);
      auxiliar.quaternion.copy(q);
      auxiliar.scale.setScalar(s * 0.78);
      auxiliar.updateMatrix();
      instNucleos.setMatrixAt(i, auxiliar.matrix);
      auxiliar.scale.setScalar(s * (2.1 + v.energia * 1.1) * respira);
      auxiliar.updateMatrix();
      instHalos.setMatrixAt(i, auxiliar.matrix);

      // Color según el estado: rol en reposo, destello al recibir, apagado si no le llegó
      let brillo = 0.75;
      if (v.estado === "origen") {
        _c.copy(colores ? colores.pulso : _blanco);
        brillo = 1;
      } else if (v.estado === "no-llego") {
        _c.copy(colores ? colores.apagado : _blanco);
        brillo = 0.8;
      } else {
        _c.copy(colorRol(nodos[i].rol));
        if (v.estado === "recibido") brillo = 1;
        else if (v.estado === "cancelo") brillo = 0.6;
      }
      _c.multiplyScalar(brillo).lerp(_blanco, v.energia * 0.35);
      instNucleos.setColorAt(i, _c);
      _c.multiplyScalar(0.42 + v.energia * 0.38);
      instHalos.setColorAt(i, _c);
    }
    instNucleos.instanceMatrix.needsUpdate = true;
    instHalos.instanceMatrix.needsUpdate = true;
    if (instNucleos.instanceColor) instNucleos.instanceColor.needsUpdate = true;
    if (instHalos.instanceColor) instHalos.instanceColor.needsUpdate = true;
  }

  // --- Reproducción de un mensaje -----------------------------------------------------
  let envio = null;       // mensaje en curso (o el último, mientras se ve su resultado)
  let semilla = 1;
  let ultimo = null;      // último resultado completo (para la ficha)
  let tiempo = 0;

  function lanzarCometa(de, a, t) {
    const libre = cometas.find((c) => !c.activo);
    if (!libre) return;
    libre.activo = true;
    libre.de = nodos[de];
    libre.a = nodos[a];
    libre.inicio = t;
    libre.largo = Math.hypot(libre.a.x - libre.de.x, libre.a.y - libre.de.y, libre.a.z - libre.de.z);
  }

  function enviar(origen, saltos, porUsuario = false) {
    // Un mensaje nuevo reemplaza al anterior, para que se lea claro.
    for (const c of cometas) c.activo = false;
    visual.forEach((v) => { v.estado = "reposo"; v.energia = 0; });
    const r = simularInundacion(red, { origen, saltos, semilla: semilla++ });
    envio = { ...r, inicio: tiempo + 0.05, idx: 0, porUsuario, terminado: false };
    ultimo = envio;
    visual[origen].estado = "origen";
    avisar("envio", { origen, saltos, porUsuario });
    return r.resumen;
  }

  function procesar(t) {
    if (!envio) return;
    const ev = envio.eventos;
    while (envio.idx < ev.length && envio.inicio + ev[envio.idx].t <= t) {
      const e = ev[envio.idx++];
      const te = envio.inicio + e.t;
      if (e.tipo === "tx") {
        visual[e.nodo].energia = 1;
        onda(nodos[e.nodo], te, e.original ? colores.pulso : colorRol(nodos[e.nodo].rol));
        for (const v of nodos[e.nodo].vecinos) lanzarCometa(e.nodo, v, te);
        avisar("tx", { nodo: e.nodo, original: e.original });
      } else if (e.tipo === "rx") {
        visual[e.nodo].estado = "recibido";
        visual[e.nodo].energia = 1;
        avisar("rx", { nodo: e.nodo, saltos: e.saltos });
      } else if (e.tipo === "cancela") {
        visual[e.nodo].estado = "cancelo";
        onda(nodos[e.nodo], te, colores.apagado, false, 0.9);
        avisar("cancela", { nodo: e.nodo });
      } else if (e.tipo === "ack") {
        onda(nodos[e.nodo], te, colores.senal, false, 1.1);
      }
    }
    if (!envio.terminado && t >= envio.inicio + envio.resumen.duracion) {
      envio.terminado = true;
      envio.fin = t;
      const r = envio.resumen;
      for (const i of [...r.noLlego.limite, ...r.noLlego.sinRetransmision, ...r.fueraDeAlcance]) visual[i].estado = "no-llego";
      avisar("fin", { resumen: r, porUsuario: envio.porUsuario });
    }
    if (envio.terminado && t > envio.fin + PERSISTENCIA) {
      visual.forEach((v) => { v.estado = "reposo"; });
      envio = null;
    }
  }

  // Envíos automáticos: de a uno, turnándose entre los nodos.
  let proximoAuto = 1.2;
  let turnoAuto = 0;
  let saltosAuto = 3;
  let autoActivo = true;
  const ordenAuto = nodos.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % nodos.length) - ((b * 7 + 3) % nodos.length));

  function actualizar(t, dt, tVisual = t) {
    tiempo = t;
    tiempoVisual = tVisual;
    moverPuntos(t);
    if (autoActivo && !envio && t >= proximoAuto) {
      enviar(ordenAuto[turnoAuto++ % ordenAuto.length], saltosAuto, false);
    }
    if (envio) {
      procesar(t);
      // Después de un mensaje tuyo, los automáticos esperan un poco más.
      if (!envio) proximoAuto = t + cfg.intervalo + (ultimo && ultimo.porUsuario ? 6 : 0);
    }

    // Mensajes en vuelo
    const cab = posCabezas.array;
    const est = posEstela.array;
    const col = colEstela.array;
    const cp = colores ? colores.pulso : _blanco;
    let visibles = 0;
    for (const c of cometas) {
      if (!c.activo) continue;
      const s = (t - c.inicio) / TIEMPOS.aire;
      if (s < 0) continue;
      if (s >= 1) { c.activo = false; continue; }
      const e = s < 0.5 ? 2 * s * s : 1 - (-2 * s + 2) ** 2 / 2; // aceleración suave
      enArco(c.de, c.a, e, c.largo, cab, visibles * 3);
      for (let k = 0; k < ESTELA; k++) {
        const j = (visibles * ESTELA + k) * 3;
        enArco(c.de, c.a, Math.max(0, e - (k + 1) * 0.022), c.largo, est, j);
        const f = 0.7 * (1 - k / ESTELA) ** 1.6;
        col[j] = cp.r * f;
        col[j + 1] = cp.g * f;
        col[j + 2] = cp.b * f;
      }
      visibles++;
    }
    posCabezas.needsUpdate = posEstela.needsUpdate = colEstela.needsUpdate = true;
    geoCabezas.setDrawRange(0, visibles);
    geoEstela.setDrawRange(0, visibles * ESTELA);

    // Destellos que se apagan de a poco (caída exponencial, sin cortes)
    const caida = Math.exp(-dt * 2.4);
    for (const v of visual) if (v.energia > 0) v.energia = v.energia > 0.01 ? v.energia * caida : 0;
    ubicarNodos();

    // Ondas
    for (const o of ondas) {
      const s = (t - o.inicio) / o.duracion;
      if (!o.nodo || s < 0 || s > 1) { o.malla.visible = false; continue; }
      o.malla.visible = true;
      o.malla.position.set(o.nodo.x, o.nodo.y, o.nodo.z);
      o.malla.quaternion.copy(camara.quaternion);
      // Crece rápido al principio y se frena (como una onda que se disipa).
      const sale = 1 - (1 - s) ** 2.4;
      o.malla.scale.setScalar((o.nodo.escala / RADIO_ANILLO) * (o.crece ? 1.2 + sale * 7 : 3.4 - sale * 2.4));
      o.malla.material.opacity = 0.62 * (1 - s) ** 1.5;
    }

    // Anillos de selección y de puntero
    for (const [anillo, i, base] of [[anilloSeleccion, seleccionado, 3.1], [anilloEncima, encima, 2.6]]) {
      anillo.visible = i >= 0;
      if (i < 0) continue;
      const n = nodos[i];
      anillo.position.set(n.x, n.y, n.z);
      anillo.quaternion.copy(camara.quaternion);
      anillo.scale.setScalar((n.escala / RADIO_ANILLO) * (base + Math.sin(tVisual * 2.2) * 0.12));
    }
  }

  function colorear(c) {
    colores = c;
    matNucleo.color.setRGB(1, 1, 1);
    matHaloNodo.color.setRGB(1, 1, 1);
    matMastil.color.copy(c.enlace).multiplyScalar(0.8);
    matArco.color.copy(c.enlace);
    matPuntos.color.copy(c.enlace);
    matCabeza.color.copy(c.pulso);
    matHaloCabeza.color.copy(c.pulso);
    matSeleccion.color.copy(c.seleccion);
    matEncima.color.setRGB(1, 1, 1);
    ubicarNodos();
  }

  // --- Para la interfaz ---------------------------------------------------------------
  const _v = new THREE.Vector3();
  // Posición del nodo i en píxeles del lienzo (o null si queda detrás de la cámara).
  function proyectar(i, ancho, alto) {
    const n = nodos[i];
    _v.set(n.x, n.y, n.z).project(camara);
    if (_v.z > 1) return null;
    return { x: (_v.x * 0.5 + 0.5) * ancho, y: (-_v.y * 0.5 + 0.5) * alto };
  }
  // El nodo más cercano a (px, py), dentro de un radio en píxeles; -1 si no hay.
  function nodoCerca(px, py, ancho, alto, radio) {
    let mejor = -1, mejorD = radio * radio;
    for (let i = 0; i < nodos.length; i++) {
      const p = proyectar(i, ancho, alto);
      if (!p) continue;
      const d = (p.x - px) ** 2 + (p.y - py) ** 2;
      if (d < mejorD) { mejorD = d; mejor = i; }
    }
    return mejor;
  }

  // Datos de un nodo para la ficha: rol, vecinos, batería y lo que le pasó en el último mensaje.
  function datos(i) {
    const n = nodos[i];
    const d = { i, nombre: n.nombre, corto: n.corto, id: n.id, rol: n.rol, vecinos: n.vecinos.length, bateria: n.bateria, mensaje: null };
    if (ultimo) {
      const e = ultimo.nodos[i];
      const enlace = e.desde !== null ? enlaceEntre(i, e.desde) : null;
      d.mensaje = {
        origen: ultimo.resumen.origen,
        nombreOrigen: nodos[ultimo.resumen.origen].nombre,
        saltosLimite: ultimo.resumen.saltos,
        enCurso: !ultimo.terminado,
        recibido: e.recibido,
        saltos: e.saltos,
        desde: e.desde,
        nombreDesde: e.desde !== null ? nodos[e.desde].nombre : null,
        snr: enlace ? enlace.snr : null,
        rssi: enlace ? enlace.rssi : null,
        retransmitio: e.retransmitio,
        cancelo: e.cancelo,
        motivo: e.motivo,
        ack: ultimo.resumen.ack,
      };
    }
    return d;
  }

  ubicarNodos(); // crea los colores por instancia antes de compilar los shaders

  // Puntos para el encuadre: la punta de cada nodo.
  const puntas = nodos.map((n) => new THREE.Vector3(n.x, n.y + n.escala * 1.9, n.z));

  return {
    grupo, actualizar, colorear, puntas,
    nodos: nodos.map((n) => ({ i: n.i, nombre: n.nombre, corto: n.corto, id: n.id, rol: n.rol })),
    enviar,
    datos,
    proyectar,
    nodoCerca,
    seleccionar(i) { seleccionado = i; },
    resaltar(i) { encima = i; },
    automatico(activo, saltos) {
      autoActivo = activo;
      if (saltos) saltosAuto = saltos;
    },
    esperarAuto(segundos) { proximoAuto = Math.max(proximoAuto, tiempo + segundos); },
    resumenActual() { return ultimo ? ultimo.resumen : null; },
  };
}
