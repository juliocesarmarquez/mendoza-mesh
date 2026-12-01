#!/usr/bin/env node
// Pruebas del simulador de inundación gestionada (assets/js/escena/inundacion.js).
// Uso: node herramientas/probar_inundacion.mjs   (Node 18 o más nuevo)
// Sale con código 1 si alguna prueba falla.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// El sitio no tiene package.json: se carga el módulo como data: URL para que
// Node lo trate como módulo ES en cualquier versión.
const ruta = fileURLToPath(new URL("../assets/js/escena/inundacion.js", import.meta.url));
const codigo = readFileSync(ruta, "utf8");
const { simularInundacion, ROLES } = await import("data:text/javascript;base64," + Buffer.from(codigo).toString("base64"));

let fallas = 0;
let total = 0;
function probar(nombre, condicion, detalle = "") {
  total++;
  if (condicion) console.log("OK   " + nombre);
  else { fallas++; console.log("FALLA " + nombre + (detalle ? " — " + detalle : "")); }
}

// Una cadena A—B—C—D—E—F—G—H (8 nodos, todos CLIENT).
function cadena(n, rol = "CLIENT", snr = -5) {
  return {
    nodos: Array.from({ length: n }, () => ({ rol })),
    enlaces: Array.from({ length: n - 1 }, (_, i) => ({ a: i, b: i + 1, snr })),
  };
}

// Red de ejemplo con malla, roles mezclados y un nodo aislado.
function malla() {
  const roles = ["CLIENT", "ROUTER", "CLIENT", "CLIENT_MUTE", "CLIENT", "ROUTER_LATE", "CLIENT", "CLIENT", "CLIENT", "CLIENT"];
  const enlaces = [
    [0, 1, -12], [0, 2, 4], [1, 2, -3], [1, 3, -8], [2, 3, 6], [3, 4, -10], [2, 4, -1],
    [4, 5, -6], [5, 6, -14], [4, 6, 2], [6, 7, -9], [7, 8, 3],
  ].map(([a, b, snr]) => ({ a, b, snr }));
  return { nodos: roles.map((rol) => ({ rol })), enlaces }; // el nodo 9 queda sin enlaces
}

// 1. El límite de saltos se respeta en una cadena.
for (let H = 1; H <= 7; H++) {
  const { resumen, eventos } = simularInundacion(cadena(10), { origen: 0, saltos: H, semilla: 3 });
  const maxSaltos = Math.max(...eventos.filter((e) => e.tipo === "rx").map((e) => e.saltos));
  probar(`cadena, límite ${H}: llega a ${H + 1} nodos y nunca supera ${H} saltos`,
    resumen.recibieron.length === Math.min(9, H + 1) && maxSaltos <= H,
    `recibieron ${resumen.recibieron.length}, máximo ${maxSaltos}`);
  const conCero = eventos.filter((e) => e.tipo === "tx" && e.saltosRestantes < 0);
  probar(`cadena, límite ${H}: ninguna transmisión con el límite negativo`, conCero.length === 0);
}

// 2. CLIENT_MUTE nunca retransmite.
{
  const red = cadena(5, "CLIENT_MUTE");
  const { eventos, resumen } = simularInundacion(red, { origen: 0, saltos: 7, semilla: 1 });
  const tx = eventos.filter((e) => e.tipo === "tx");
  probar("CLIENT_MUTE: solo transmite el origen", tx.length === 1 && tx[0].nodo === 0);
  probar("CLIENT_MUTE: el mensaje llega solo al vecino directo", resumen.recibieron.length === 1);
}

// 3. Con H = 7, la red conectada y todos los nodos retransmitiendo siempre,
//    llega a todos los alcanzables.
{
  const red = malla();
  red.nodos.forEach((n) => { n.rol = "ROUTER"; });
  for (let origen = 0; origen < 9; origen++) {
    const { resumen } = simularInundacion(red, { origen, saltos: 7, semilla: 11 + origen });
    const noLlegaron = resumen.noLlego.limite.length + resumen.noLlego.sinRetransmision.length;
    probar(`malla, origen ${origen}, límite 7: llega a los 8 alcanzables`,
      resumen.recibieron.length === 8 && noLlegaron === 0 && resumen.fueraDeAlcance.join() === "9",
      JSON.stringify(resumen.noLlego) + " fuera " + resumen.fueraDeAlcance.join());
  }
}

// 4. Un CLIENT cancela si escucha otra retransmisión antes de la suya.
{
  // Triángulo: 0 transmite; 1 (SNR bajo, espera poco) y 2 (SNR alto, espera más) lo reciben.
  // 1 retransmite primero; 2 lo escucha y cancela.
  const red = {
    nodos: [{ rol: "CLIENT" }, { rol: "CLIENT" }, { rol: "CLIENT" }],
    enlaces: [{ a: 0, b: 1, snr: -15 }, { a: 0, b: 2, snr: 10 }, { a: 1, b: 2, snr: 0 }],
  };
  const r = simularInundacion(red, { origen: 0, saltos: 3, semilla: 5 });
  probar("CLIENT: cancela al escuchar otra retransmisión", r.nodos[2].cancelo && !r.nodos[2].retransmitio && r.nodos[1].retransmitio);
  probar("CLIENT: el origen recibe el ACK implícito", r.resumen.ack !== null);
  // El mismo caso con un ROUTER en el lugar de 2: retransmite igual.
  red.nodos[2].rol = "ROUTER_LATE";
  const r2 = simularInundacion(red, { origen: 0, saltos: 3, semilla: 5 });
  probar("ROUTER_LATE: retransmite aunque otro lo haya hecho", r2.nodos[2].retransmitio && !r2.nodos[2].cancelo);
}

// 4b. Límite conocido de la inundación gestionada: el CLIENT 2 cancela porque
//     escuchó al ROUTER 1, pero el ROUTER solo llega al CLIENT_MUTE 3. El lado
//     de 4 a 8 se queda sin el mensaje aunque el límite alcanzaba.
{
  const { resumen } = simularInundacion(malla(), { origen: 0, saltos: 7, semilla: 11 });
  probar("inundación gestionada: una cancelación puede dejar una zona sin el mensaje",
    resumen.noLlego.sinRetransmision.join() === "4,5,6,7,8" && resumen.noLlego.limite.length === 0,
    JSON.stringify(resumen.noLlego));
}

// 5. Determinismo: misma semilla, mismo resultado.
{
  const a = simularInundacion(malla(), { origen: 0, saltos: 3, semilla: 42 });
  const b = simularInundacion(malla(), { origen: 0, saltos: 3, semilla: 42 });
  probar("determinista con la misma semilla", JSON.stringify(a) === JSON.stringify(b));
}

// 6. Los eventos están ordenados y cada nodo recibe una sola vez.
{
  const { eventos } = simularInundacion(malla(), { origen: 4, saltos: 3, semilla: 9 });
  const ordenados = eventos.every((e, i) => i === 0 || eventos[i - 1].t <= e.t);
  const rx = eventos.filter((e) => e.tipo === "rx").map((e) => e.nodo);
  probar("eventos en orden de tiempo", ordenados);
  probar("cada nodo recibe una sola vez", new Set(rx).size === rx.length);
}

// 7. El ROUTER retransmite antes que un CLIENT con la misma señal.
{
  const red = {
    nodos: [{ rol: "CLIENT" }, { rol: "ROUTER" }, { rol: "CLIENT" }, { rol: "CLIENT" }, { rol: "CLIENT" }],
    enlaces: [{ a: 0, b: 1, snr: 0 }, { a: 0, b: 2, snr: 0 }, { a: 1, b: 3, snr: 0 }, { a: 2, b: 4, snr: 0 }],
  };
  const { eventos } = simularInundacion(red, { origen: 0, saltos: 3, semilla: 2 });
  const tx = eventos.filter((e) => e.tipo === "tx" && !e.original).map((e) => e.nodo);
  probar("ROUTER retransmite primero (prioridad)", tx[0] === 1, tx.join());
  probar("los roles conocidos son 4", Object.keys(ROLES).length === 4);
}

console.log(`\n${total} pruebas; ${fallas} con problemas.`);
process.exit(fallas ? 1 : 0);
