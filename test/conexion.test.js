import { enlaceDeConexion, leeConexion } from "../js/conexion.js";

const URL_SCRIPT = "https://script.google.com/macros/s/AB/exec";

test("el enlace de conexión se lee de vuelta", () => {
  const e = enlaceDeConexion("https://x/ranking-matcha/", URL_SCRIPT, "k1");
  expect(e.startsWith("https://x/ranking-matcha/#conectar=")).toBe(true);
  expect(leeConexion(e)).toEqual({ url: URL_SCRIPT, clave: "k1" });
  expect(leeConexion("  \n" + e + " \n")).toEqual({ url: URL_SCRIPT, clave: "k1" });
  expect(leeConexion("#" + e.split("#")[1])).toEqual({ url: URL_SCRIPT, clave: "k1" });
});

test("aguanta claves con caracteres raros", () => {
  const e = enlaceDeConexion("https://x/", URL_SCRIPT, "ñ+/=?&#");
  expect(leeConexion(e).clave).toBe("ñ+/=?&#");
});

test("solo acepta scripts de Google", () => {
  expect(leeConexion(enlaceDeConexion("https://x/", "https://malo.com/exec", "k"))).toBeNull();
  expect(leeConexion("basura")).toBeNull();
  expect(leeConexion("https://x/#conectar=%%%")).toBeNull();
  expect(leeConexion("")).toBeNull();
});
