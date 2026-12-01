// Mendoza Mesh: escena 3D nocturna (la cordillera a la luz de la luna, con una
// malla de nodos). Los shaders del paisaje están en materiales.js.
//
// La carga assets/js/interfaz.js, solo si el navegador soporta módulos y WebGL 2,
// si no pediste reducir el movimiento y cuando el contenedor está a la vista.
// Mientras tanto (y si algo falla) se ve la ilustración de respaldo.
//
// En la portada es el explorador de la malla: se gira arrastrando, se toca un
// nodo para enviar un mensaje y la interfaz (explorador.js) muestra la lista,
// los controles y la ficha. En las cabeceras internas es solo decorativa.
//
// Sigue las prácticas de three.js r186: setAnimationLoop, Timer, sin crear
// objetos dentro del bucle, una sola llamada de dibujo por tipo de objeto.
import * as THREE from "../../../vendor/three/three.min.js";
import { crearTerreno, aleatorio, alturaEn } from "./terreno.js";
import { crearMalla } from "./malla.js";
import { crearTiempo, crearMaterialTerreno, crearCielo, crearLuna, LUNA_HALO, crearMaterialPuntos, colorearAmbiente } from "./materiales.js";

// intervalo: segundos entre un mensaje automático y el siguiente.
// octavas: detalle del ruido de los shaders (menos en el celular).
const PRESETS = {
  portada: { ancho: 360, segX: 180, segZ: 64, nodos: 14, estrellas: 320, luces: 170, dpr: 2, fps: 60, scroll: true, octavas: 3, intervalo: 1.4 },
  movil: { ancho: 300, segX: 110, segZ: 40, nodos: 9, estrellas: 180, luces: 90, dpr: 1.5, fps: 30, scroll: true, octavas: 2, intervalo: 1.4 },
  cabecera: { ancho: 620, segX: 200, segZ: 34, nodos: 7, estrellas: 140, luces: 0, dpr: 1.5, fps: 30, scroll: false, octavas: 2, intervalo: 0.9 },
};
const AZIMUT_MAX = 0.42;   // giro máximo al arrastrar (unos 24°)
const RADIO_TOQUE = 26;    // píxeles alrededor de un nodo que cuentan como tocarlo
const PIVOTE = new THREE.Vector3(0, 0, -14); // centro del giro de la cámara

// Cede el hilo principal entre etapas: la página sigue respondiendo mientras arranca la escena.
const ceder = () => new Promise((listo) => setTimeout(listo, 0));
const consultaReducir = window.matchMedia("(prefers-reduced-motion: reduce)");

// Los colores salen de los tokens del contenedor: dentro de la zona nocturna
// (explorador y bandas internas) son siempre los de la noche.
function leerColores(contenedor) {
  const estilo = getComputedStyle(contenedor);
  const c = (nombre) => new THREE.Color(estilo.getPropertyValue(nombre).trim() || "#888888");
  return {
    cielo: c("--cielo-bajo"),
    cieloAlto: c("--cielo-alto"),
    tierra: c("--tierra"),
    vinedoClaro: c("--vinedo-claro"),
    vinedoOscuro: c("--vinedo-oscuro"),
    cerroCerca: c("--cerro-cerca"),
    cerroMedio: c("--cerro-medio"),
    cerroLejano: c("--cerro-lejano"),
    nieve: c("--nieve"),
    enlace: c("--enlace-radio"),
    pulso: c("--pulso"),
    astro: c("--astro"),
    luces: c("--luces"),
    senal: c("--senal"),
    seleccion: c("--ocre"),
    apagado: c("--borde"),
    rolRouter: c("--rol-router"),
    rolLate: c("--rol-router-late"),
    rolClient: c("--rol-client"),
    rolMute: c("--rol-client-mute"),
  };
}

// No todos los navegadores avisan cuando el contexto es por software (con
// failIfMajorPerformanceCaveat): por las dudas se mira el nombre del renderizador.
// Chrome y Safari lo esconden tras «WebKit WebGL» y lo dan con la extensión.
function porSoftware(gl) {
  let nombre = gl.getParameter(gl.RENDERER) || "";
  if (/^WebKit/i.test(nombre)) {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (ext) nombre = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "";
  }
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nombre);
}

function temaOscuro(contenedor) {
  if (contenedor.closest(".nocturno, .banda-pagina")) return true;
  const tema = window.MendozaMesh && window.MendozaMesh.tema;
  if (tema) return tema.efectivo() === "oscuro";
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

async function iniciar(contenedor) {
  const tipo = contenedor.dataset.escena;
  const interactivo = tipo === "portada";
  const seccion = interactivo ? contenedor.closest(".explorador") : null;
  const angosto = window.matchMedia("(pointer: coarse), (max-width: 40rem)").matches;
  const cfg = tipo === "cabecera" ? PRESETS.cabecera : angosto ? PRESETS.movil : PRESETS.portada;

  const lienzo = document.createElement("canvas");
  lienzo.className = "escena__lienzo";
  lienzo.setAttribute("aria-hidden", "true");
  contenedor.appendChild(lienzo);

  // Se pide el contexto WebGL 2 antes de crear el renderer: si no hay, o si
  // solo hay uno por software (sin placa de video, trabaría toda la página),
  // se sale en silencio y queda la ilustración de respaldo.
  const atributos = {
    alpha: true, // mientras arranca se ve el respaldo; después el cielo lo dibuja la escena
    antialias: (window.devicePixelRatio || 1) < 2,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
  };
  const contexto = lienzo.getContext("webgl2", atributos);
  if (!contexto || porSoftware(contexto)) {
    if (contexto) contexto.getExtension("WEBGL_lose_context")?.loseContext();
    lienzo.remove();
    throw new Error("WebGL 2 no está disponible (o solo por software)");
  }
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, context: contexto, ...atributos });
  await ceder();
  renderer.setClearColor(0x000000, 0);
  const pixeles = Math.min(window.devicePixelRatio || 1, cfg.dpr);
  renderer.setPixelRatio(pixeles);

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0xffffff, 62, 185);
  const camara = new THREE.PerspectiveCamera(32, 2, 0.5, 420);
  const base = new THREE.Vector3(0, 15, 56);
  const camBase = base.clone(); // la posición de base, alejada si hace falta para que entre la malla
  const mira = new THREE.Vector3(0, 6, -30);
  let miraBaseY = 6;
  let objetivo = 0.32;

  // --- Contenido --------------------------------------------------------------
  const tiempoU = crearTiempo(); // reloj de los shaders (bruma, nubes, titileo)

  // Pueblos del valle: sus luces y el resplandor cálido que dejan en el suelo.
  const azarLuces = aleatorio(2603);
  const pueblos = cfg.luces
    ? Array.from({ length: 7 }, () => ({ x: (azarLuces() - 0.5) * 150, z: 2 + azarLuces() * 22, r: 2.5 + azarLuces() * 5 }))
    : [];

  const matTerreno = crearMaterialTerreno(tiempoU, { octavas: cfg.octavas, pueblos });
  const { mallas: relieve, grilla } = crearTerreno(matTerreno, cfg.segX, cfg.segZ, cfg.ancho);
  escena.add(...relieve);

  // Cielo (esfera que sigue a la cámara) y luna con su halo.
  const cielo = crearCielo(tiempoU, { octavas: cfg.octavas });
  const astro = crearLuna(tiempoU, { octavas: cfg.octavas });
  escena.add(cielo, astro);

  // Estrellas: tamaño, brillo y tinte variados; titilan y se tapan con las nubes.
  const geoEstrellas = new THREE.BufferGeometry();
  geoEstrellas.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cfg.estrellas * 3), 3));
  for (const [nombre, n] of [["color", 3], ["aTam", 1], ["aBrillo", 1], ["aFase", 1]]) {
    geoEstrellas.setAttribute(nombre, new THREE.BufferAttribute(new Float32Array(cfg.estrellas * n), n));
  }
  {
    const azar = aleatorio(7741);
    const fase = geoEstrellas.attributes.aFase.array;
    for (let i = 0; i < cfg.estrellas; i++) fase[i] = azar();
  }
  const estrellas = new THREE.Points(geoEstrellas, crearMaterialPuntos(tiempoU, { nubes: true, titileo: 0.35, octavas: cfg.octavas }));
  estrellas.frustumCulled = false;
  estrellas.renderOrder = -2;
  escena.add(estrellas);

  // Luces de los pueblos (puntos cálidos que tiemblan apenas, como de noche a lo lejos)
  let luces = null;
  if (cfg.luces) {
    const pos = new Float32Array(cfg.luces * 3);
    const col = new Float32Array(cfg.luces * 3);
    const tam = new Float32Array(cfg.luces);
    const brillo = new Float32Array(cfg.luces);
    const fase = new Float32Array(cfg.luces);
    for (let i = 0; i < cfg.luces; i++) {
      const p = pueblos[i % pueblos.length];
      const ang = azarLuces() * Math.PI * 2, rad = Math.sqrt(azarLuces()) * p.r;
      const x = p.x + Math.cos(ang) * rad * 1.6, z = p.z + Math.sin(ang) * rad * 0.6;
      pos.set([x, alturaEn(x, z) + 0.12, z], i * 3);
      // La mayoría, luz de sodio; algunas, más blancas.
      const blanca = azarLuces() < 0.22;
      col.set(blanca ? [1, 1.05, 1.15] : [1, 0.92 + azarLuces() * 0.1, 0.8], i * 3);
      tam[i] = 0.3 + azarLuces() * 0.26;
      brillo[i] = 0.55 + azarLuces() * 0.45;
      fase[i] = azarLuces();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aTam", new THREE.BufferAttribute(tam, 1));
    geo.setAttribute("aBrillo", new THREE.BufferAttribute(brillo, 1));
    geo.setAttribute("aFase", new THREE.BufferAttribute(fase, 1));
    luces = new THREE.Points(geo, crearMaterialPuntos(tiempoU, { atenuar: true, titileo: 0.22 }));
    luces.material.uniforms.uPx.value = pixeles;
    escena.add(luces);
  }
  estrellas.material.uniforms.uPx.value = pixeles;

  let malla = null;
  let zonaMalla = 0;
  // Lo que pasa en la simulación (mensajes, recepciones, resultado) se avisa al explorador.
  let interfaz = null;
  function avisar(tipo, datos) { if (interfaz) interfaz.alAviso(tipo, datos); }

  // --- Encuadre ------------------------------------------------------------------
  // «Zona libre»: el rectángulo del lienzo donde tiene que quedar la malla. En la
  // portada es la vista del explorador (a la derecha del panel en escritorio);
  // en las cabeceras, todo el lienzo.
  let ancho = lienzo.clientWidth || 1;
  let alto = lienzo.clientHeight || 1;
  const zona = { x: 0, y: 0, w: 1, h: 1, arriba: 0 };
  function medirZona() {
    zona.x = 0; zona.y = 0; zona.w = ancho; zona.h = alto; zona.arriba = 0;
    if (!interactivo) return;
    const rL = lienzo.getBoundingClientRect();
    const vista = seccion.querySelector(".explorador__vista");
    if (!vista || !rL.width) return;
    const rV = vista.getBoundingClientRect();
    zona.x = Math.max(0, rV.left - rL.left);
    zona.w = Math.min(ancho - zona.x, rV.width);
    zona.y = Math.max(0, rV.top - rL.top);
    zona.h = Math.min(alto - zona.y, rV.height);
    // Las cumbres quedan debajo de los controles.
    const controles = seccion.querySelector(".explorador__controles");
    const rC = controles && !controles.hidden ? controles.getBoundingClientRect() : null;
    zona.arriba = rC && rC.height ? rC.bottom - rL.top + 20 : zona.y + 64;
  }

  // Corre el centro de la proyección al centro de la zona libre (setViewOffset).
  function aplicarDesplazamiento() {
    const s = Math.round(zona.x + zona.w / 2 - ancho / 2);
    if (Math.abs(s) < 2) {
      camara.aspect = ancho / alto;
      camara.clearViewOffset();
    } else {
      const total = ancho + 2 * Math.abs(s);
      camara.aspect = total / alto;
      camara.setViewOffset(total, alto, Math.abs(s) - s, 0, ancho, alto);
    }
    camara.updateProjectionMatrix();
  }

  const _p = new THREE.Vector3();
  const _q = new THREE.Vector3();
  // Franja horizontal (en coordenadas normalizadas) donde se mide el encuadre.
  const franja = [-1.25, 1.25];
  function techo() {
    camara.updateMatrixWorld();
    let max = -Infinity;
    const revisar = () => {
      _p.project(camara);
      if (_p.z < 1 && _p.x > franja[0] && _p.x < franja[1] && _p.y > max) max = _p.y;
    };
    for (let i = 0; i < grilla.length; i += 3) {
      _p.set(grilla[i], grilla[i + 1], grilla[i + 2]);
      revisar();
    }
    if (malla) for (const punta of malla.puntas) { _p.copy(punta); revisar(); }
    return (1 - max) / 2; // fracción de la altura del lienzo, desde arriba
  }

  function calcularObjetivo() {
    if (interactivo) return Math.min(0.55, Math.max(0.12, zona.arriba / alto));
    // Cabeceras: las cumbres quedan debajo del texto.
    const referencia = contenedor.parentElement.querySelector(".banda-pagina__texto");
    if (!referencia) return 0.32;
    const rLienzo = lienzo.getBoundingClientRect();
    const rTexto = referencia.getBoundingClientRect();
    return Math.min(0.62, Math.max(0.22, (rTexto.bottom - rLienzo.top + 16) / rLienzo.height));
  }

  // El nodo más bajo en pantalla (fracción de la altura, desde arriba).
  function piso() {
    let min = Infinity;
    for (const punta of malla.puntas) {
      _p.copy(punta).project(camara);
      if (_p.x > franja[0] && _p.x < franja[1]) min = Math.min(min, _p.y);
    }
    return (1 - min) / 2;
  }

  function encuadrar() {
    medirZona();
    aplicarDesplazamiento();
    objetivo = calcularObjetivo();
    if (interactivo) {
      franja[0] = (zona.x / ancho) * 2 - 1;
      franja[1] = ((zona.x + zona.w) / ancho) * 2 - 1;
    }
    // En el explorador, la malla entera (de las cumbres al valle) tiene que
    // entrar en la vista, por encima de la ayuda: si no entra, la cámara se aleja.
    const limiteAbajo = (zona.y + zona.h - Math.max(60, zona.h * 0.12)) / alto;
    for (let alejar = 1; ; alejar += 0.08) {
      camBase.copy(base).sub(PIVOTE).multiplyScalar(alejar).add(PIVOTE);
      camara.position.copy(camBase);
      // Búsqueda binaria: a qué altura mira la cámara para que la cumbre más alta
      // quede justo en el objetivo.
      let bajo = -40, alto_ = 40;
      for (let i = 0; i < 18; i++) {
        const medio = (bajo + alto_) / 2;
        mira.set(0, medio, -30);
        camara.lookAt(mira);
        if (techo() < objetivo) bajo = medio;
        else alto_ = medio;
      }
      miraBaseY = alto_;
      mira.set(0, miraBaseY, -30);
      camara.lookAt(mira);
      if (!interactivo || !malla || alejar >= 1.7 || piso() <= limiteAbajo) break;
    }
    mira.set(0, miraBaseY, -30);
    camara.lookAt(mira);
    camara.updateMatrixWorld();
    ubicarCielo();
  }

  function direccionEnPantalla(x, y, distancia, destino) {
    destino.set(x, y, 0.5).unproject(camara).sub(camara.position).normalize();
    return destino.multiplyScalar(distancia).add(camara.position);
  }

  // Rectángulos (en coordenadas de pantalla normalizadas) del texto sobre el lienzo.
  function zonasOcupadas() {
    if (interactivo) return [];
    const rL = lienzo.getBoundingClientRect();
    const margen = 18;
    const zonas = [];
    for (const el of contenedor.parentElement.querySelectorAll(".banda-pagina__texto > *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      zonas.push([
        ((r.left - margen - rL.left) / rL.width) * 2 - 1,
        1 - ((r.bottom + margen - rL.top) / rL.height) * 2,
        ((r.right + margen - rL.left) / rL.width) * 2 - 1,
        1 - ((r.top - margen - rL.top) / rL.height) * 2,
      ]);
    }
    return zonas;
  }

  // Dirección (unitaria, desde la cámara) de un punto de la pantalla.
  function direccion(x, y, destino) {
    return direccionEnPantalla(x, y, 1, destino).sub(camara.position).normalize();
  }

  const _r = new THREE.Vector3();
  function ubicarCielo() {
    const horizonte = 1 - 2 * objetivo; // y (NDC) de la cumbre más alta
    // En el explorador, la luna asoma detrás de la cordillera, a la derecha.
    if (interactivo) direccionEnPantalla(ancho < 600 ? 0.66 : 0.84, horizonte - 0.02, 300, astro.position);
    else direccionEnPantalla(0.62, Math.min(0.8, horizonte + 0.22), 300, astro.position);
    const radio = 300 * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * (interactivo ? 0.06 : 0.11);
    // La perspectiva estira lo que está lejos del centro: se compensa en x.
    camara.getWorldDirection(_q);
    const coseno = Math.max(0.35, _q.dot(_p.copy(astro.position).sub(camara.position).normalize()));
    astro.scale.set(radio * LUNA_HALO * coseno, radio * LUNA_HALO, 1);
    astro.lookAt(camara.position);

    // La Vía Láctea sube desde el horizonte, a la izquierda de la luna: es el
    // círculo máximo que pasa por estos dos puntos de la pantalla.
    const bandaA = [-0.3, horizonte - 0.05], bandaB = [0.32, 1.15];
    direccion(bandaA[0], bandaA[1], _p);
    direccion(bandaB[0], bandaB[1], _r);
    cielo.material.uniforms.uBanda.value.crossVectors(_p, _r).normalize();

    // Estrellas: la mayoría sueltas y algunas apiñadas sobre la Vía Láctea. Las
    // de las cabeceras evitan el texto; las bajas se ven más tenues.
    const ocupadas = zonasOcupadas();
    const azar = aleatorio(4653);
    const g = geoEstrellas.attributes;
    const bx = bandaB[0] - bandaA[0], by = bandaB[1] - bandaA[1];
    const largo = Math.hypot(bx, by);
    let puestas = 0;
    for (let intento = 0; intento < cfg.estrellas * 6 && puestas < cfg.estrellas; intento++) {
      const enBanda = azar() < 0.38;
      let x, y;
      if (enBanda) {
        const t = azar() * 1.3 - 0.15;
        const desvio = (azar() + azar() + azar() - 1.5) * 0.09;
        x = bandaA[0] + bx * t - (by / largo) * desvio;
        y = bandaA[1] + by * t + (bx / largo) * desvio;
      } else {
        x = azar() * 2.6 - 1.3;
        y = horizonte - 0.1 + azar() * (1.1 - horizonte);
      }
      const m = azar() ** 3; // pocas brillantes, muchas tenues
      const tinte = azar();
      if (y < horizonte - 0.12 || ocupadas.some((z) => x > z[0] && x < z[2] && y > z[1] && y < z[3])) continue;
      direccionEnPantalla(x, y, 360, _q);
      g.position.setXYZ(puestas, _q.x, _q.y, _q.z);
      g.aTam.setX(puestas, enBanda ? 1.2 + m * 1.4 : 1.4 + m * 2.6);
      const extincion = 0.35 + 0.65 * THREE.MathUtils.smoothstep(y, horizonte - 0.1, horizonte + 0.4);
      g.aBrillo.setX(puestas, (enBanda ? 0.35 + 0.45 * m : 0.45 + 0.6 * m) * extincion);
      // Tintes leves: azuladas, blancas y alguna cálida.
      if (tinte < 0.3) g.color.setXYZ(puestas, 0.82, 0.9, 1.12);
      else if (tinte > 0.88) g.color.setXYZ(puestas, 1.12, 0.96, 0.8);
      else g.color.setXYZ(puestas, 1, 1, 1);
      puestas++;
    }
    geoEstrellas.setDrawRange(0, puestas);
    for (const nombre of ["position", "color", "aTam", "aBrillo"]) g[nombre].needsUpdate = true;
    seguirCamara();
  }

  // El cielo sigue a la cámara y el halo del aire apunta a la luna.
  function seguirCamara() {
    cielo.position.copy(camara.position);
    cielo.material.uniforms.uLunaDir.value.copy(astro.position).sub(camara.position).normalize();
  }

  function construirMalla() {
    if (malla) {
      escena.remove(malla.grupo);
      liberar(malla.grupo);
    }
    // Media anchura útil a cada profundidad: la de la zona libre.
    const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const proporcion = zona.w / alto;
    malla = crearMalla(cfg, (z) => (base.z - z) * tan * proporcion * 0.94, camara, avisar);
    zonaMalla = proporcion;
    escena.add(malla.grupo);
    if (colores) malla.colorear(colores);
    malla.automatico(!pausado && !suspendido, saltos);
    if (interfaz) interfaz.alReconstruir();
  }

  // --- Colores del tema ------------------------------------------------------------
  let colores = null;
  function aplicarColores() {
    colores = leerColores(contenedor);
    const oscuro = temaOscuro(contenedor);
    const niebla = colorearAmbiente({ terreno: matTerreno, cielo, luna: astro, estrellas, luces }, colores, oscuro);
    escena.fog.color.copy(niebla); // nodos y enlaces lejanos se funden con el mismo aire
    if (malla) malla.colorear(colores);
    estrellas.visible = oscuro;
    if (luces) luces.visible = oscuro;
    if (!enMarcha && !destruida) renderer.render(escena, camara);
  }

  await ceder();

  // --- Estado de la simulación ------------------------------------------------------
  let saltos = 3;
  let pausado = false;
  let suspendido = false; // los envíos automáticos esperan mientras la ficha está abierta
  let seleccionado = -1;

  // --- Tamaño ---------------------------------------------------------------------
  // Donde el lienzo no llega al borde de arriba de su sección (cabeceras y la
  // portada en el celular), el cielo se funde con el fondo hacia arriba.
  function medirFundido() {
    const f = cielo.material.uniforms.uFundido.value;
    const altoPx = renderer.getContext().drawingBufferHeight;
    if (!interactivo) f.set(0.3, 0.8, altoPx);
    else if (lienzo.getBoundingClientRect().top - seccion.getBoundingClientRect().top > 8) f.set(0.8, 1, altoPx);
    else f.set(0, 0, 1);
    if (luces) luces.material.uniforms.uEscala.value = alto * 0.5;
  }
  renderer.setSize(ancho, alto, false);
  medirFundido();
  encuadrar();
  construirMalla();
  encuadrar(); // otra vez, ahora contando la punta de los nodos

  const observadorTamano = new ResizeObserver(() => {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h || (w === ancho && h === alto)) return;
    ancho = w;
    alto = h;
    renderer.setSize(w, h, false);
    medirFundido();
    calidad.antes = 0; // con otro tamaño, la prueba en curso ya no compara bien
    reiniciarMedicion();
    encuadrar();
    if (Math.abs(zona.w / alto / zonaMalla - 1) > 0.2) {
      construirMalla();
      encuadrar();
    }
    if (!enMarcha) renderer.render(escena, camara);
  });
  observadorTamano.observe(lienzo);

  // --- Puntero: girar, señalar y tocar nodos (solo en la portada) -------------------
  const orbita = { az: 0, el: 0, azObj: 0, elObj: 0, zoom: 1, zoomObj: 1, tocada: false };
  const arrastre = { activo: false, id: null, x: 0, y: 0, movio: false, az: 0, el: 0 };
  let encima = -1;
  function enLienzo(e) {
    const r = lienzo.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function alBajarPuntero(e) {
    if (e.button !== 0) return;
    arrastre.activo = true;
    arrastre.id = e.pointerId;
    arrastre.x = e.clientX;
    arrastre.y = e.clientY;
    arrastre.movio = false;
    arrastre.az = orbita.azObj;
    arrastre.el = orbita.elObj;
  }
  function alMoverPuntero(e) {
    if (arrastre.activo && e.pointerId === arrastre.id) {
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (!arrastre.movio && Math.hypot(dx, dy) > 6) {
        arrastre.movio = true;
        lienzo.setPointerCapture(e.pointerId);
        lienzo.classList.add("escena__lienzo--arrastrando");
      }
      if (arrastre.movio) {
        orbita.tocada = true;
        orbita.azObj = Math.max(-AZIMUT_MAX, Math.min(AZIMUT_MAX, arrastre.az - dx * 0.0035));
        orbita.elObj = Math.max(0, Math.min(1, arrastre.el + dy * 0.004));
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    const p = enLienzo(e);
    senalar(malla.nodoCerca(p.x, p.y, ancho, alto, RADIO_TOQUE));
  }
  function alSoltarPuntero(e) {
    if (!arrastre.activo || e.pointerId !== arrastre.id) return;
    arrastre.activo = false;
    lienzo.classList.remove("escena__lienzo--arrastrando");
    if (arrastre.movio) return;
    // Fue un toque: si hay un nodo cerca, se elige y envía un mensaje.
    const p = enLienzo(e);
    const i = malla.nodoCerca(p.x, p.y, ancho, alto, e.pointerType === "mouse" ? RADIO_TOQUE : RADIO_TOQUE * 1.6);
    if (i >= 0) api.enviar(i);
  }
  function alCancelarPuntero() {
    arrastre.activo = false;
    lienzo.classList.remove("escena__lienzo--arrastrando");
  }
  function alSalirPuntero() { senalar(-1); }
  function alDobleClic() {
    orbita.azObj = 0;
    orbita.elObj = 0;
    orbita.zoomObj = 1;
  }
  function alRueda(e) {
    // La rueda acerca la vista solo en pantalla completa (si no, roba el scroll).
    if (document.fullscreenElement !== seccion) return;
    e.preventDefault();
    orbita.zoomObj = Math.max(0.62, Math.min(1, orbita.zoomObj * (e.deltaY > 0 ? 1.06 : 0.94)));
  }
  function senalar(i) {
    if (i === encima) return;
    encima = i;
    malla.resaltar(i);
    lienzo.style.cursor = i >= 0 ? "pointer" : "";
    if (interfaz) interfaz.alSenalar(i);
  }
  if (interactivo) {
    lienzo.addEventListener("pointerdown", alBajarPuntero);
    lienzo.addEventListener("pointermove", alMoverPuntero);
    lienzo.addEventListener("pointerup", alSoltarPuntero);
    lienzo.addEventListener("pointercancel", alCancelarPuntero);
    lienzo.addEventListener("pointerleave", alSalirPuntero);
    lienzo.addEventListener("dblclick", alDobleClic);
    lienzo.addEventListener("wheel", alRueda, { passive: false });
  }

  // Scroll: al bajar por la página, la cámara sube un poco y mira hacia el valle.
  let progreso = 0;
  function alHacerScroll() {
    const r = contenedor.getBoundingClientRect();
    progreso = Math.min(1, Math.max(0, -r.top / r.height));
  }
  if (cfg.scroll) {
    window.addEventListener("scroll", alHacerScroll, { passive: true });
    alHacerScroll();
  }

  // --- API para la interfaz del explorador --------------------------------------------
  const api = {
    nodos: () => malla.nodos,
    datos: (i) => malla.datos(i),
    get saltos() { return saltos; },
    set saltos(v) {
      saltos = Math.max(1, Math.min(7, Math.round(v)));
      malla.automatico(!pausado && !suspendido, saltos);
    },
    get pausado() { return pausado; },
    pausar(valor) {
      pausado = !!valor;
      malla.automatico(!pausado && !suspendido, saltos);
    },
    // Con la ficha abierta, los mensajes automáticos esperan (así se lee el resultado).
    suspender(valor) {
      suspendido = !!valor;
      malla.automatico(!pausado && !suspendido, saltos);
    },
    enviar(i) {
      if (pausado) {
        pausado = false;
        if (interfaz) interfaz.alReanudar();
      }
      api.seleccionar(i);
      malla.enviar(i, saltos, true);
    },
    enviarAlAzar() {
      const n = malla.nodos.length;
      let i = Math.floor(Math.random() * n);
      if (i === seleccionado) i = (i + 1) % n;
      api.enviar(i);
    },
    seleccionar(i) {
      seleccionado = i;
      malla.seleccionar(i);
      if (interfaz) interfaz.alSeleccionar(i);
    },
    // Posición de un nodo en la sección (para la etiqueta), o null.
    posicion(i) {
      const p = malla.proyectar(i, ancho, alto);
      if (!p) return null;
      const rL = lienzo.getBoundingClientRect();
      const rS = seccion.getBoundingClientRect();
      return { x: p.x + rL.left - rS.left, y: p.y + rL.top - rS.top };
    },
    pantallaCompleta() {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (seccion.requestFullscreen) seccion.requestFullscreen().catch(() => {});
    },
    reencuadrar() {
      encuadrar();
      if (Math.abs(zona.w / alto / zonaMalla - 1) > 0.2) {
        construirMalla();
        encuadrar();
      }
    },
  };

  // --- Bucle ------------------------------------------------------------------------
  const timer = new THREE.Timer();
  timer.connect(document); // congela el tiempo mientras la pestaña está oculta
  let paso = 1 / cfg.fps;
  let acumulado = 0;
  let tiempo = 0;      // tiempo de la escena (cámara)
  let tiempoSim = 0;   // tiempo de la simulación (se detiene con la pausa)

  const _mira0 = new THREE.Vector3();

  // --- Calidad que se ajusta sola ----------------------------------------------------
  // Se mide la mediana del tiempo entre cuadros. Si pasa 1,5 veces la meta, se
  // baja la resolución del lienzo un escalón (todos de una, si va a menos de 12
  // cuadros por segundo). Si al bajar no mejora, el freno es otro (por ejemplo, el
  // ahorro de energía limita los cuadros): se vuelve atrás y no se prueba más.
  // Cuando la resolución ya no ayuda y sigue lenta, se alivia (ver aliviar()).
  const ESCALONES = [1, 0.75, 0.56, 0.42].map((f) => f * pixeles).filter((p, i) => i === 0 || p >= 0.5);
  const MUY_LENTO = 1000 / 12;
  const calidad = {
    escalon: 0, previo: 0, desde: 0, antes: 0, anterior: 0,
    activa: true, resolucion: true, liviana: false, muestras: [],
  };
  function reiniciarMedicion() {
    calidad.muestras.length = 0;
    calidad.previo = 0;
    calidad.desde = 0;
  }
  function ponerPixeles(p) {
    renderer.setPixelRatio(p);
    renderer.setSize(ancho, alto, false);
    estrellas.material.uniforms.uPx.value = p;
    if (luces) luces.material.uniforms.uPx.value = p;
    medirFundido();
    reiniciarMedicion();
  }
  function medirCuadro() {
    if (!calidad.activa) return;
    const ahora = performance.now();
    if (!calidad.desde) calidad.desde = ahora + 600; // deja pasar el arranque
    if (ahora < calidad.desde) return;
    if (calidad.previo) calidad.muestras.push(ahora - calidad.previo);
    calidad.previo = ahora;
    const n = calidad.muestras.length;
    if (n < 40 && !(n >= 3 && ahora - calidad.desde > 2000)) return;
    const mediana = calidad.muestras.sort((a, b) => a - b)[n >> 1];
    reiniciarMedicion();
    revisarCalidad(mediana);
  }
  function revisarCalidad(mediana) {
    const lenta = mediana > paso * 1000 * 1.5;
    if (calidad.antes) {
      // El escalón anterior era una prueba: si no mejoró, no era la resolución.
      // Se vuelve atrás y no se baja más.
      const mejoro = mediana < calidad.antes * 0.9;
      calidad.antes = 0;
      if (!mejoro) {
        calidad.escalon = calidad.anterior;
        calidad.resolucion = false;
        ponerPixeles(ESCALONES[calidad.escalon]);
      }
    }
    if (!lenta) return;
    if (calidad.resolucion && calidad.escalon < ESCALONES.length - 1) {
      calidad.anterior = calidad.escalon;
      calidad.escalon = mediana > MUY_LENTO ? ESCALONES.length - 1 : calidad.escalon + 1;
      calidad.antes = mediana;
      ponerPixeles(ESCALONES[calidad.escalon]);
    } else {
      aliviar(mediana);
    }
  }
  // Cuando bajar la resolución ya no ayuda. Una cabecera (solo decorativa) se
  // apaga. En la portada, de a un paso por medición: 30 cuadros por segundo;
  // después el modo liviano (sin desenfoques, ver portada.css); si igual va a
  // menos de 12 cuadros por segundo, se apaga y queda la ilustración.
  function aliviar(mediana) {
    if (!interactivo) destruir();
    else if (paso < 1 / 30) paso = 1 / 30;
    else if (!calidad.liviana) {
      calidad.liviana = true;
      document.documentElement.classList.add("escena-liviana");
    } else if (mediana > MUY_LENTO) destruir();
    else calidad.activa = false;
  }

  function animar() {
    timer.update();
    acumulado += Math.min(timer.getDelta(), 0.1);
    if (acumulado < paso * 0.9) return; // limita los cuadros por segundo en equipos modestos
    medirCuadro();
    if (destruida) return;
    const dt = Math.min(acumulado, 0.1);
    acumulado = 0;
    tiempo += dt;
    tiempoU.value = tiempo;
    if (!pausado) tiempoSim += dt;

    const k = 1 - Math.exp(-dt * 3);
    if (interactivo) {
      // Giro alrededor del centro de la malla; antes de tocarla, se balancea sola.
      const vaiven = orbita.tocada ? 0 : Math.sin(tiempo * 0.13) * 0.07;
      orbita.az += (orbita.azObj + vaiven - orbita.az) * k;
      orbita.el += (orbita.elObj - orbita.el) * k;
      orbita.zoom += (orbita.zoomObj - orbita.zoom) * k;
      const r = Math.hypot(camBase.x - PIVOTE.x, camBase.z - PIVOTE.z) * orbita.zoom;
      camara.position.set(
        PIVOTE.x + Math.sin(orbita.az) * r,
        camBase.y * (0.7 + 0.3 * orbita.zoom) + orbita.el * 9 + progreso * 5,
        PIVOTE.z + Math.cos(orbita.az) * r,
      );
      _mira0.set(0, miraBaseY - orbita.el * 4 - progreso * 2.5, -30).sub(PIVOTE);
      const c = Math.cos(orbita.az), s = Math.sin(orbita.az);
      mira.set(PIVOTE.x + _mira0.x * c + _mira0.z * s, PIVOTE.y + _mira0.y, PIVOTE.z - _mira0.x * s + _mira0.z * c);
    } else {
      // Cabeceras: un vaivén lento.
      const x = Math.sin(tiempo * 0.12) * 0.7;
      camara.position.set(base.x + x * 3.4, base.y, base.z);
      mira.set(x * 1.2, miraBaseY, -30);
    }
    camara.lookAt(mira);
    seguirCamara();

    malla.actualizar(tiempoSim, pausado ? 0 : dt, tiempo);
    if (interfaz) interfaz.alCuadro();
    renderer.render(escena, camara);
  }

  // Solo anima cuando se ve: fuera de pantalla o con la pestaña oculta, se detiene.
  let visible = true;
  let enMarcha = false;
  let destruida = false;
  function revisarBucle() {
    const debe = visible && !document.hidden && !destruida;
    if (debe === enMarcha) return;
    enMarcha = debe;
    if (debe) reiniciarMedicion(); // la pausa no cuenta como un cuadro lento
    renderer.setAnimationLoop(debe ? animar : null);
  }
  const observadorVista = new IntersectionObserver((entradas) => {
    visible = entradas[entradas.length - 1].isIntersecting;
    revisarBucle();
  });

  // --- Limpieza ------------------------------------------------------------------------
  function liberar(objeto) {
    objeto.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const materiales = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of materiales) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
      if (o.isInstancedMesh) o.dispose();
    });
  }
  function alCambiarMovimiento() { if (consultaReducir.matches) destruir(); }
  function destruir() {
    if (destruida) return;
    destruida = true;
    renderer.setAnimationLoop(null);
    enMarcha = false;
    observadorTamano.disconnect();
    observadorVista.disconnect();
    window.removeEventListener("scroll", alHacerScroll);
    document.removeEventListener("visibilitychange", revisarBucle);
    document.removeEventListener("mm:tema", aplicarColores);
    consultaReducir.removeEventListener("change", alCambiarMovimiento);
    timer.dispose();
    if (interfaz) interfaz.destruir();
    interfaz = null;
    contenedor.classList.remove("escena-lista"); // vuelve la ilustración de respaldo
    if (calidad.liviana) document.documentElement.classList.remove("escena-liviana");
    liberar(escena);
    renderer.dispose();
    lienzo.remove();
  }

  lienzo.addEventListener("webglcontextlost", destruir);
  consultaReducir.addEventListener("change", alCambiarMovimiento);
  document.addEventListener("mm:tema", aplicarColores);
  document.addEventListener("visibilitychange", revisarBucle);

  // --- Primer cuadro ---------------------------------------------------------------------
  aplicarColores();
  await renderer.compileAsync(escena, camara); // compila los shaders sin trabar la página
  if (consultaReducir.matches) destruir(); // por si se pidió reducir el movimiento mientras cargaba
  if (destruida) return;
  if (interactivo) {
    const { iniciarExplorador } = await import("./explorador.js");
    if (destruida) return;
    interfaz = iniciarExplorador(seccion, api);
    api.reencuadrar(); // los controles ya se ven: el encuadre los tiene en cuenta
  }
  malla.actualizar(0, 0);
  renderer.render(escena, camara);
  observadorVista.observe(contenedor);
  window.requestAnimationFrame(() => {
    if (!destruida) contenedor.classList.add("escena-lista");
  });
}

for (const contenedor of document.querySelectorAll("[data-escena]")) {
  if (contenedor.dataset.escenaIniciada) continue;
  contenedor.dataset.escenaIniciada = "si";
  iniciar(contenedor).catch((error) => {
    // Sin WebGL o con un error: queda la ilustración de respaldo.
    contenedor.classList.remove("escena-lista");
    const lienzo = contenedor.querySelector(".escena__lienzo");
    if (lienzo) lienzo.remove();
    console.info("Mendoza Mesh: la escena 3D no está disponible.", error && error.message);
  });
}
