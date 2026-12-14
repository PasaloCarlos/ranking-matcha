// Servidor estático para probar en local: sirve la raíz del repo tal como la serviría GitHub Pages.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PUERTO = Number(process.env.PUERTO ?? 4318);
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".jpeg": "image/jpeg", ".jpg": "image/jpeg",
};

createServer(async (pide, responde) => {
  const ruta = decodeURIComponent(new URL(pide.url, "http://x").pathname);
  if (ruta.split("/").includes("..")) { responde.writeHead(400).end(); return; }
  let archivo = normalize(join(RAIZ, ruta));
  if (!archivo.startsWith(normalize(RAIZ))) { responde.writeHead(400).end(); return; }
  if (archivo.endsWith(sep)) archivo = join(archivo, "index.html");
  try {
    const cuerpo = await readFile(archivo);
    responde.writeHead(200, { "Content-Type": TIPOS[extname(archivo)] ?? "application/octet-stream", "Cache-Control": "no-store" }).end(cuerpo);
  } catch {
    responde.writeHead(404).end("No existe");
  }
}).listen(PUERTO, () => console.log(`Sirviendo ${RAIZ} en http://localhost:${PUERTO}/`));
