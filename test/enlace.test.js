import { armaEnlace } from "../scripts/enlace.mjs";
import { leeConexion } from "../js/conexion.js";

const SCRIPT = "https://script.google.com/macros/s/ABC123/exec";
const CLAVE = "una-clave-larga-de-prueba-0123456789";

test("arma un enlace que la app entiende", () => {
  const e = armaEnlace("https://pasalocarlos.github.io/ranking-matcha/", SCRIPT, CLAVE);
  expect(e.startsWith("https://pasalocarlos.github.io/ranking-matcha/#conectar=")).toBe(true);
  expect(leeConexion(e)).toEqual({ url: SCRIPT, clave: CLAVE });
});

test("le añade la barra final a la dirección de la app", () => {
  expect(armaEnlace("https://x.github.io/ranking-matcha", SCRIPT, CLAVE).startsWith("https://x.github.io/ranking-matcha/#")).toBe(true);
});

test("rechaza un script que no es de Google o una clave corta", () => {
  expect(() => armaEnlace("https://x/", "https://otro.com/exec", CLAVE)).toThrow(/script.google.com/);
  expect(() => armaEnlace("https://x/", SCRIPT, "corta")).toThrow(/clave/);
});
