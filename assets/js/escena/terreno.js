// Mendoza Mesh: relieve de la escena 3D (valle, precordillera, cordillera frontal
// y cordillera lejana). Arma la geometría; el color, la luz y la bruma los pone el
// shader del terreno (materiales.js). Todo es determinista: el mismo paisaje en
// cada visita, sin Math.random.
import * as THREE from "../../../vendor/three/three.min.js";

// Medidas del terreno en unidades de la escena. La cámara mira hacia -z
// (el oeste, donde está la cordillera vista desde Mendoza).
export const TERRENO = { ancho: 340, frente: 30, fondo: -70 };

const suave = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Generador pseudoaleatorio con semilla (mulberry32).
export function aleatorio(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ruido de valores en 2D, interpolado con suavidad.
function azar2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function ruido(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = azar2(ix, iz), b = azar2(ix + 1, iz), c = azar2(ix, iz + 1), d = azar2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, octavas) {
  let suma = 0, amp = 0.5, frec = 1, norma = 0;
  for (let i = 0; i < octavas; i++) {
    suma += amp * ruido(x * frec, z * frec);
    norma += amp;
    amp *= 0.5;
    frec *= 2.03;
  }
  return suma / norma;
}
// Ruido de crestas: aristas filosas, como una cordillera.
function crestas(x, z, octavas) {
  let suma = 0, amp = 0.5, frec = 1, norma = 0;
  for (let i = 0; i < octavas; i++) {
    const n = 1 - Math.abs(2 * ruido(x * frec + 17.3, z * frec - 9.1) - 1);
    suma += amp * n * n;
    norma += amp;
    amp *= 0.5;
    frec *= 2.07;
  }
  return suma / norma;
}

// Altura del terreno en (x, z).
export function alturaEn(x, z) {
  const d = Math.min(1, Math.max(0, (TERRENO.frente - z) / (TERRENO.frente - TERRENO.fondo)));
  // Tres franjas, de adelante hacia atrás: valle llano con parcelas y viñedos,
  // precordillera y cordillera.
  const valle = 0.4 * fbm(x * 0.07, z * 0.07, 3);
  const lomas = suave(0.26, 0.5, d) * 6 * fbm(x * 0.045 + 31, z * 0.05, 3);
  const montes = suave(0.45, 0.78, d) * 21 * crestas(x * 0.026, z * 0.038, 4);
  // Un pico más alto que el resto, como el Aconcagua en el horizonte.
  const pico = suave(0.5, 0.78, d) * 10 * Math.exp(-((x - 16) ** 2 + (z + 50) ** 2) / 110);
  return valle + lomas + montes + pico;
}

// Altura de la cordillera lejana: las cumbres altas de los Andes, detrás de la
// cordillera frontal. Empieza bajo el terreno de adelante y sube hacia el fondo.
export const LEJANA = { frente: -56, fondo: -176 };
export function alturaLejana(x, z) {
  const d = suave(LEJANA.frente - 2, LEJANA.frente - 40, z);
  const envolvente = 0.5 + 0.5 * fbm(x * 0.007 + 5, z * 0.004 + 1.3, 2);
  return d * (6 + 32 * envolvente * crestas(x * 0.019 + 40, z * 0.027, 4));
}

// Arma un plano con la altura de alturaFn y los atributos que usa el shader del
// terreno (materiales.js): aDetalle.x es la parcela del valle (tierra o viñedo)
// y aDetalle.y, la altura donde empieza la nieve. Las normales son suaves.
function armarRelieve(ancho, frente, fondo, segX, segZ, alturaFn, detalleFn, desorden) {
  const profundidad = frente - fondo;
  const geometria = new THREE.PlaneGeometry(ancho, profundidad, segX, segZ);
  geometria.rotateX(-Math.PI / 2);
  geometria.translate(0, 0, (frente + fondo) / 2);
  const pos = geometria.attributes.position;
  const detalle = new Float32Array(pos.count * 2);
  // Un poco de desorden horizontal para que la grilla no se note.
  const azar = aleatorio(1810);
  const celdaX = ancho / segX, celdaZ = profundidad / segZ;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + (azar() - 0.5) * celdaX * desorden;
    const z = pos.getZ(i) + (azar() - 0.5) * celdaZ * desorden;
    pos.setXYZ(i, x, alturaFn(x, z), z);
    detalleFn(x, z, detalle, i * 2);
  }
  geometria.setAttribute("aDetalle", new THREE.BufferAttribute(detalle, 2));
  geometria.computeVertexNormals();
  geometria.computeBoundingSphere();
  return geometria;
}

// Puntos altos de una geometría: sirven para encuadrar la cámara (las cumbres
// son las que tocan el borde de arriba; el valle nunca).
function puntosAltos(geometria, minimo) {
  const pos = geometria.attributes.position;
  const lista = [];
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > minimo) lista.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  }
  return lista;
}

/**
 * Crea el relieve: el terreno de adelante (valle, precordillera y cordillera
 * frontal) y la cordillera lejana, los dos con el material del terreno.
 * Devuelve las mallas y los puntos altos para el encuadre.
 */
export function crearTerreno(material, segX, segZ, ancho = TERRENO.ancho) {
  const cerca = armarRelieve(ancho, TERRENO.frente, TERRENO.fondo, segX, segZ, alturaEn, (x, z, d, j) => {
    d[j] = fbm(x * 0.18, z * 0.18, 2);
    d[j + 1] = 15.5 + fbm(x * 0.3, z * 0.3, 2) * 3;
  }, 0.3);
  const lejos = armarRelieve(ancho * 1.6, LEJANA.frente, LEJANA.fondo, Math.round(segX * 0.75), Math.max(14, Math.round(segZ * 0.45)), alturaLejana, (x, z, d, j) => {
    d[j] = 0;
    d[j + 1] = 21 + fbm(x * 0.05, z * 0.05, 2) * 6;
  }, 0.3);
  const grilla = Float32Array.from([...puntosAltos(cerca, 4), ...puntosAltos(lejos, 10)]);
  const mallas = [cerca, lejos].map((geometria) => {
    const m = new THREE.Mesh(geometria, material);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  });
  return { mallas, grilla };
}
