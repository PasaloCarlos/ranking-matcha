// Arma el enlace de conexión que Carlos le manda por WhatsApp.
// Uso: node scripts/enlace.mjs <dirección de la app> <URL del Apps Script> <clave>
// Guarda ese enlace: es la llave para recuperar todo si un día se borra la app.
import { pathToFileURL } from "node:url";
import { enlaceDeConexion } from "../js/conexion.js";

export function armaEnlace(urlApp, urlScript, clave) {
  if (!String(urlScript).startsWith("https://script.google.com/")) throw new Error("La URL del script tiene que empezar con https://script.google.com/");
  if (String(clave ?? "").length < 20) throw new Error("La clave tiene que tener 20 caracteres o más");
  const base = String(urlApp).endsWith("/") ? urlApp : urlApp + "/";
  return enlaceDeConexion(base, urlScript, clave);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [urlApp, urlScript, clave] = process.argv.slice(2);
  if (!clave) {
    console.error("Uso: node scripts/enlace.mjs <dirección de la app> <URL del Apps Script> <clave>");
    process.exit(1);
  }
  console.log(armaEnlace(urlApp, urlScript, clave));
}
