// Mendoza Mesh: materiales con shaders propios de la escena 3D nocturna.
//
// - Terreno: normales suaves, color por altura y pendiente (valle, roca, nieve),
//   luz de luna envolvente, hileras de viñedo, el resplandor de los pueblos,
//   perspectiva atmosférica y bruma que se mueve despacio en las quebradas.
// - Cielo: degradé con el horizonte iluminado, la Vía Láctea, el halo de la
//   luna y nubes finas que pasan.
// - Luna: disco con bordes suaves, mares y un halo; se apaga si pasa una nube.
// - Puntos: estrellas que titilan (y se tapan con las nubes) y luces del valle.
//
// Todo es determinista (ruido con hash, sin texturas) y los colores salen de
// los tokens de CSS (escena.js → colorearAmbiente). Los shaders terminan con
// los fragmentos de tone mapping y espacio de color de three.js, para que los
// colores coincidan con los de los materiales comunes.
import * as THREE from "../../../vendor/three/three.min.js";

const ADITIVA = 2; // THREE.AdditiveBlending

// Ruido de valores con hash (sin texturas) y su suma fractal. OCTAVAS se define
// por material: menos en el celular.
const GLSL_RUIDO = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float suma = 0.0, amp = 0.5, norma = 0.0;
  for (int i = 0; i < OCTAVAS; i++) {
    suma += amp * ruido(p);
    norma += amp;
    p = p * 2.03 + vec2(17.1, 9.2);
    amp *= 0.5;
  }
  return suma / norma;
}
`;

// Nubes finas a media altura del cielo, que se corren despacio. La usan el
// cielo, la luna y las estrellas, para que todo se tape con la misma nube.
const GLSL_NUBES = /* glsl */ `
uniform float uNubes;
float nubes(vec3 d, float t) {
  float h = d.y;
  vec2 p = d.xz / max(h + 0.16, 0.06);
  float n = fbm(p * 1.25 + vec2(t * 0.0075, t * 0.0021));
  float forma = smoothstep(0.5, 0.82, n);
  return forma * smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.3, 0.62, h)) * uNubes;
}
`;

const SALIDA = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
// Para lo que se suma a la escena (luna, estrellas, luces) con alfa premultiplicado:
// el alfa es el brillo, así sobre el cielo transparente de las cabeceras no
// quedan recuadros oscuros.
const SALIDA_SUMA = SALIDA + /* glsl */ `
  gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
`;

// Un uniforme de tiempo compartido por todos los materiales de una escena.
export function crearTiempo() {
  return { value: 0 };
}

// --- Terreno ---------------------------------------------------------------------
export function crearMaterialTerreno(tiempo, { octavas = 3, pueblos = [] } = {}) {
  const lista = Array.from({ length: 7 }, (_, i) => {
    const p = pueblos[i];
    return p ? new THREE.Vector4(p.x, p.z, p.r * 1.6, 1) : new THREE.Vector4(0, 0, 1, 0);
  });
  return new THREE.ShaderMaterial({
    defines: { OCTAVAS: octavas },
    uniforms: {
      uTiempo: tiempo,
      uTierra: { value: new THREE.Color() },
      uVinedo: { value: new THREE.Color() },
      uVinedo2: { value: new THREE.Color() },
      uSombra: { value: new THREE.Color() },
      uMedio: { value: new THREE.Color() },
      uLuzRoca: { value: new THREE.Color() },
      uNieve: { value: new THREE.Color() },
      uNiebla: { value: new THREE.Color() },
      uPueblo: { value: new THREE.Color() },
      uPueblos: { value: lista },
      uLuz: { value: new THREE.Vector3(0.62, 0.66, -0.24).normalize() },
      uLuna: { value: 1 },       // intensidad de la luz de luna
      uAire: { value: new THREE.Vector2(60, 0.0085) }, // distancia donde empieza el aire y su densidad
      uBruma: { value: 0.6 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aDetalle;
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec2 vDetalle;
      void main() {
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vPos = mundo.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vDetalle = aDetalle;
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTiempo;
      uniform vec3 uTierra, uVinedo, uVinedo2, uSombra, uMedio, uLuzRoca, uNieve, uNiebla, uPueblo;
      uniform vec4 uPueblos[7];
      uniform vec3 uLuz;
      uniform float uLuna, uBruma;
      uniform vec2 uAire;
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec2 vDetalle;
      ${GLSL_RUIDO}
      void main() {
        float y = vPos.y;
        // Vetas de la roca: un ruido estirado (las quebradas bajan hacia el valle).
        vec2 q = vPos.xz * vec2(0.42, 0.85);
        float vetas = fbm(q);
        // Relieve fino sin geometría: la normal se inclina según la pendiente del
        // ruido, medida en el mundo con diferencias finitas (estable en las crestas).
        // Se apaga a lo lejos (ahí solo haría ruido) y en el valle.
        float dist = length(vPos - cameraPosition);
        float fuerza = (1.0 - smoothstep(70.0, 150.0, dist)) * smoothstep(0.8, 3.0, y);
        vec3 n = normalize(vNormal);
        if (fuerza > 0.0) {
          const float E = 0.18;
          float dx = (fbm(q + vec2(E * 0.42, 0.0)) - vetas) / E;
          float dz = (fbm(q + vec2(0.0, E * 0.85)) - vetas) / E;
          n = normalize(n - vec3(dx, 0.0, dz) * 1.5 * fuerza);
        }
        float pendiente = 1.0 - n.y;
        // Luz de luna envolvente (sin sombras duras) más la que baja del cielo.
        float luz = clamp((dot(n, uLuz) + 0.35) / 1.35, 0.0, 1.0);

        // Valle: un mosaico de fincas (viñedos con hileras, tierra arada, monte)
        // separadas por callejones y acequias; los detalles se esfuman a lo lejos.
        // Las fincas van giradas respecto de la vista y cada fila corrida al azar.
        vec2 g = mat2(0.974, -0.225, 0.225, 0.974) * vPos.xz;
        vec2 celda = g * vec2(0.19, 0.42);
        celda.x += hash12(vec2(floor(celda.y), 4.0)) * 3.0;
        vec2 id = floor(celda), f = fract(celda);
        float tipo = hash12(id + 7.0);
        float fino = 1.0 - smoothstep(0.12, 0.45, max(fwidth(celda.x), fwidth(celda.y)));
        float borde = smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x) * smoothstep(0.0, 0.09, f.y) * smoothstep(1.0, 0.91, f.y);
        float fase = g.y * 10.0;
        float hilera = (0.5 + 0.5 * sin(fase)) * (1.0 - smoothstep(0.35, 0.9, fwidth(fase)));
        vec3 vinedo = mix(uVinedo, uVinedo2, 0.1 + hilera * 0.35);
        vec3 campo = tipo < 0.55 ? vinedo : tipo < 0.8 ? mix(uTierra, uVinedo, 0.2) * 1.15 : mix(uTierra, uVinedo, 0.5);
        campo *= 0.9 + 0.2 * hash12(id + 3.0);
        campo = mix(campo, uTierra * 0.75, (1.0 - borde) * fino * 0.5);
        float cultivado = smoothstep(0.42, 0.56, vDetalle.x);
        vec3 valle = mix(mix(uTierra, uVinedo, 0.25), campo, cultivado);
        valle *= 0.88 + 0.24 * vetas;
        // De noche los colores se apagan y tiran al azul (la vista nocturna).
        float lum = dot(valle, vec3(0.2126, 0.7152, 0.0722));
        valle = mix(valle, lum * vec3(0.78, 0.92, 1.18), 0.42);

        // Roca: de la sombra a la cara que mira a la luna.
        float l = clamp(luz * 0.85 + (vetas - 0.5) * 0.35, 0.0, 1.0);
        vec3 roca = mix(uSombra, uMedio, smoothstep(0.0, 0.5, l));
        roca = mix(roca, uLuzRoca, smoothstep(0.45, 1.0, l));
        roca *= 1.0 - pendiente * 0.22;
        vec3 color = mix(valle * (0.5 + 0.4 * luz), roca, smoothstep(0.7, 2.6, y));

        // Nieve en las cumbres, con borde irregular; no se queda en las paredes.
        float nieve = smoothstep(vDetalle.y - 1.2, vDetalle.y + 1.0, y + (vetas - 0.5) * 4.0);
        nieve *= 1.0 - smoothstep(0.38, 0.7, pendiente);
        color = mix(color, uNieve * (0.42 + 0.7 * luz * uLuna), nieve);

        // Resplandor cálido de los pueblos sobre el valle.
        float calor = 0.0;
        for (int i = 0; i < 7; i++) {
          vec2 d = (vPos.xz - uPueblos[i].xy) / uPueblos[i].z;
          calor += uPueblos[i].w * exp(-dot(d, d) * 2.5);
        }
        color += uPueblo * min(calor, 1.0) * 0.022 * (1.0 - smoothstep(0.5, 3.0, y));

        // Perspectiva atmosférica: lo lejano se funde con el aire iluminado.
        float aire = 1.0 - exp(-max(dist - uAire.x, 0.0) * uAire.y);
        color = mix(color, uNiebla, aire);

        // Bruma en las quebradas de la precordillera, que se corre despacio.
        float nivel = 2.2 + max(0.0, -vPos.z - 6.0) * 0.17;
        vec2 viento = vec2(uTiempo * 0.011, uTiempo * 0.0035);
        float mov = fbm(vPos.xz * vec2(0.035, 0.07) + viento);
        float bruma = smoothstep(nivel + 3.0, nivel - 1.5, y) * smoothstep(-3.0, -14.0, vPos.z);
        bruma *= smoothstep(0.32, 0.72, mov) * uBruma;
        color = mix(color, uNiebla * 1.3, bruma * 0.45);

        gl_FragColor = vec4(color, 1.0);
        ${SALIDA}
      }
    `,
  });
}

// --- Cielo -----------------------------------------------------------------------
// Una esfera que sigue a la cámara y se dibuja primero, detrás de todo. Es un
// material opaco (va en la lista de los opacos, antes del terreno): con
// NormalBlending y transparent: false, three.js no mezcla y escribe el alfa tal cual.
export function crearCielo(tiempo, { octavas = 3 } = {}) {
  const material = new THREE.ShaderMaterial({
    defines: { OCTAVAS: octavas },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTiempo: tiempo,
      uAlto: { value: new THREE.Color() },
      uBajo: { value: new THREE.Color() },
      uAstro: { value: new THREE.Color() },
      uLunaDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
      uBanda: { value: new THREE.Vector3(0, 0, 1) }, // normal del plano de la Vía Láctea
      uNoche: { value: 1 },
      uNubes: { value: 1 },
      // Fundido a transparente hacia arriba del lienzo (en las cabeceras, el
      // cielo se mezcla con el fondo de la banda): [desde, hasta] en fracción
      // de la altura, y la altura del lienzo en píxeles. 0, 0 = opaco.
      uFundido: { value: new THREE.Vector3(0, 0, 1) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTiempo, uNoche;
      uniform vec3 uAlto, uBajo, uAstro, uLunaDir, uBanda, uFundido;
      varying vec3 vDir;
      ${GLSL_RUIDO}
      ${GLSL_NUBES}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 cielo = mix(uBajo, uAlto, pow(smoothstep(-0.04, 0.38, h), 0.6));
        // Halo de la luna en el aire.
        float m = max(dot(d, uLunaDir), 0.0);
        cielo += uAstro * (pow(m, 12.0) * 0.035 + pow(m, 140.0) * 0.06);
        // La Vía Láctea: una franja tenue y despareja.
        float banda = dot(d, uBanda);
        float vl = exp(-banda * banda / 0.012) * smoothstep(0.02, 0.25, h);
        vl *= 0.35 + 0.65 * fbm(vec2(dot(d, vec3(0.8, 0.1, 0.6)), banda) * vec2(9.0, 28.0));
        cielo += uAstro * vl * 0.07 * uNoche;
        // Nubes iluminadas por la luna: más claras cerca de ella.
        float nb = nubes(d, uTiempo);
        vec3 colNube = mix(uBajo * 1.05, uAstro * 0.24, pow(m, 7.0));
        cielo = mix(cielo, colNube, nb * 0.32);
        float alfa = 1.0;
        if (uFundido.y > uFundido.x) alfa = 1.0 - smoothstep(uFundido.x, uFundido.y, gl_FragCoord.y / uFundido.z);
        gl_FragColor = vec4(cielo, 1.0);
        ${SALIDA}
        // Opaco (sin mezcla): el alfa va premultiplicado, como espera el lienzo.
        gl_FragColor = vec4(gl_FragColor.rgb * alfa, alfa);
      }
    `,
  });
  const malla = new THREE.Mesh(new THREE.SphereGeometry(380, 40, 20), material);
  malla.renderOrder = -10;
  malla.frustumCulled = false;
  return malla;
}

// --- Luna ------------------------------------------------------------------------
// Un plano que mira a la cámara: el disco ocupa un cuarto del radio; el resto es halo.
export const LUNA_HALO = 4;
export function crearLuna(tiempo, { octavas = 3 } = {}) {
  const material = new THREE.ShaderMaterial({
    defines: { OCTAVAS: octavas, HALO: LUNA_HALO.toFixed(1) },
    transparent: true,
    depthWrite: false,
    blending: ADITIVA,
    premultipliedAlpha: true,
    uniforms: {
      uTiempo: tiempo,
      uColor: { value: new THREE.Color() },
      uNubes: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vUv = uv;
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vDir = normalize(mundo.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTiempo;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vDir;
      ${GLSL_RUIDO}
      ${GLSL_NUBES}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0 * HALO;
        float r = length(p);
        float aa = fwidth(r) * 1.2;
        float disco = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
        // Mares y oscurecimiento hacia el borde.
        float mares = smoothstep(0.42, 0.7, fbm(p * 1.15 + vec2(3.1, 7.4)));
        float limbo = sqrt(max(0.0, 1.0 - r * r));
        vec3 cara = uColor * (0.74 + 0.2 * limbo) * (1.0 - mares * 0.22);
        float fuera = max(r - 1.0, 0.0);
        float halo = exp(-fuera * 2.4) * 0.1 + exp(-fuera * 8.0) * 0.12;
        float tapa = 1.0 - nubes(normalize(vDir), uTiempo) * 0.75;
        vec3 color = (cara * disco + uColor * halo * (1.0 - disco)) * tapa;
        gl_FragColor = vec4(color, 1.0);
        ${SALIDA_SUMA}
      }
    `,
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  malla.renderOrder = -1;
  return malla;
}

// --- Puntos: estrellas y luces del valle --------------------------------------------
// Atributos: position, color (tinte), aTam (píxeles CSS o unidades, según
// ATENUAR), aFase (titileo) y aBrillo.
export function crearMaterialPuntos(tiempo, { atenuar = false, nubes = false, titileo = 0.3, octavas = 2 } = {}) {
  const defines = { OCTAVAS: octavas };
  if (atenuar) defines.ATENUAR = "";
  if (nubes) defines.NUBES = "";
  return new THREE.ShaderMaterial({
    defines,
    transparent: true,
    depthWrite: false,
    blending: ADITIVA,
    premultipliedAlpha: true,
    vertexColors: true,
    uniforms: {
      uTiempo: tiempo,
      uColor: { value: new THREE.Color() },
      uPx: { value: 1 },
      uEscala: { value: 400 },
      uTitileo: { value: titileo },
      uNubes: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aTam;
      attribute float aFase;
      attribute float aBrillo;
      uniform float uTiempo, uPx, uEscala, uTitileo;
      varying vec3 vColor;
      ${nubes ? GLSL_RUIDO + GLSL_NUBES : ""}
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float velocidad = 0.9 + fract(aFase * 7.31) * 2.2;
        float titila = 1.0 - uTitileo + uTitileo * (0.5 + 0.5 * sin(uTiempo * velocidad + aFase * 6.2832));
        float brillo = aBrillo * titila;
        #ifdef NUBES
          vec3 d = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
          brillo *= 1.0 - nubes(d, uTiempo) * 0.9;
        #endif
        vColor = color * brillo;
        float tam = aTam * uPx;
        #ifdef ATENUAR
          tam *= uEscala / -mv.z;
        #endif
        gl_PointSize = max(tam, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d2 = dot(c, c) * 4.0;
        float a = exp(-d2 * 6.0) + 0.25 * exp(-d2 * 2.0);
        a *= 1.0 - smoothstep(0.75, 1.0, d2);
        gl_FragColor = vec4(uColor * vColor * a, 1.0);
        ${SALIDA_SUMA}
      }
    `,
  });
}

// --- Colores --------------------------------------------------------------------------
// Pasa los colores de los tokens (leídos en escena.js) a los uniformes.
const _a = new THREE.Color();
export function colorearAmbiente({ terreno, cielo, luna, estrellas, luces }, c, oscuro) {
  // El aire iluminado por la luna: entre el cielo bajo y la roca clara.
  const niebla = _a.copy(c.cielo).lerp(c.cerroCerca, oscuro ? 0.24 : 0.3);
  const u = terreno.uniforms;
  u.uTierra.value.copy(c.tierra);
  u.uVinedo.value.copy(c.vinedoClaro);
  u.uVinedo2.value.copy(c.vinedoOscuro);
  u.uSombra.value.copy(c.cerroLejano).multiplyScalar(oscuro ? 0.62 : 1);
  u.uMedio.value.copy(c.cerroMedio);
  u.uLuzRoca.value.copy(c.cerroCerca).multiplyScalar(oscuro ? 1.2 : 1);
  u.uNieve.value.copy(c.nieve).multiplyScalar(oscuro ? 1.15 : 1);
  u.uNiebla.value.copy(niebla);
  u.uPueblo.value.copy(c.luces);
  u.uLuna.value = oscuro ? 1 : 1.2;
  u.uBruma.value = oscuro ? 0.6 : 0.35;
  const s = cielo.material.uniforms;
  s.uAlto.value.copy(c.cieloAlto);
  s.uBajo.value.copy(niebla);
  s.uAstro.value.copy(c.astro);
  s.uNoche.value = oscuro ? 1 : 0;
  luna.material.uniforms.uColor.value.copy(c.astro);
  if (estrellas) estrellas.material.uniforms.uColor.value.copy(c.astro);
  if (luces) luces.material.uniforms.uColor.value.copy(c.luces);
  return niebla;
}
