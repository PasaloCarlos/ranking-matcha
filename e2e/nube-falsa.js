// Un Apps Script de mentira para las pruebas: intercepta la URL del script y guarda todo en memoria.
import { nuevoLugar } from "../js/lugares.js";

export const URL_FALSA = "https://script.google.com/macros/s/FALSA/exec";
export const CONEXION_FALSA = { url: URL_FALSA, clave: "k1" };
const CORS = { "Access-Control-Allow-Origin": "*" };
const VIEJO = new Date("2026-12-01T10:00:00.000Z");

/** Lugares inventados en orden; por defecto sin flechitas (antes = posición). */
export function lugaresDePrueba(nombres, cambios = {}) {
  return nombres.map((nombre, i) => ({ ...nuevoLugar({ nombre, posicion: i + 1, antes: i + 1 }, VIEJO), ...(cambios[nombre] ?? {}) }));
}

/** @param {import("@playwright/test").Page} page */
export async function montaNube(page, { clave = "k1", lugares = [], fotos = {}, falla = null } = {}) {
  const nube = { lugares: new Map(lugares.map((l) => [l.id, { ...l }])), fotos: new Map(Object.entries(fotos)), falla, pedidos: [] };
  let siguiente = 1;
  await page.route(URL_FALSA, async (route) => {
    if (nube.falla === "red") return route.abort("internetdisconnected");
    if (nube.falla === "sin-cors") {
      // Google de verdad responde a un script mal publicado con una página de login sin CORS:
      // el navegador lo trata igual que sin señal (TypeError). Playwright no aplica CORS a un fulfill, así que se aborta.
      return route.abort("accessdenied");
    }
    if (nube.falla === "html") {
      return route.fulfill({ status: 200, contentType: "text/html", headers: CORS, body: "<!DOCTYPE html><html><body>Inicia sesión</body></html>" });
    }
    const cuerpo = JSON.parse(route.request().postData() || "{}");
    nube.pedidos.push(cuerpo.accion);
    let r;
    if (cuerpo.clave !== clave) r = { ok: false, error: "clave" };
    else if (cuerpo.accion === "lista") r = { ok: true, lugares: [...nube.lugares.values()] };
    else if (cuerpo.accion === "guardar") { nube.lugares.set(cuerpo.lugar.id, cuerpo.lugar); r = { ok: true }; }
    else if (cuerpo.accion === "subirFoto") { const id = "foto" + siguiente++; nube.fotos.set(id, cuerpo.base64); r = { ok: true, fotoId: id }; }
    else if (cuerpo.accion === "bajarFoto") {
      const b = nube.fotos.get(cuerpo.fotoId);
      r = b ? { ok: true, base64: b } : { ok: false, error: "no existe" };
    } else r = { ok: false, error: "acción desconocida" };
    return route.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(r) });
  });
  return nube;
}

/** Abre la app con esto ya guardado en el teléfono. */
export async function siembra(page, { lugares = [], conexion = null, cola = null, nubeProbada = false } = {}) {
  await page.goto("./");
  await page.evaluate(({ lugares, conexion, cola, nubeProbada }) => {
    localStorage.clear();
    localStorage.setItem("rm:lugares", JSON.stringify(lugares));
    if (conexion) localStorage.setItem("rm:conexion", JSON.stringify(conexion));
    if (conexion && nubeProbada) localStorage.setItem("rm:nube-ok", conexion.url);
    if (cola) localStorage.setItem("rm:cola", JSON.stringify(cola));
  }, { lugares, conexion, cola, nubeProbada });
  await page.reload();
}
