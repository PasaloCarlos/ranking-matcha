// Genera los íconos de la pantalla de inicio: el gato negro de ojos verdes sobre la noche.
// Uso: node scripts/iconos.mjs   (usa el Edge instalado, no baja navegadores)
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gatoSVG } from "../js/dibujos.js";

const carpeta = fileURLToPath(new URL("../iconos/", import.meta.url));
await mkdir(carpeta, { recursive: true });
const navegador = await chromium.launch({ channel: "msedge" });
const pagina = await navegador.newPage();
for (const [nombre, lado] of [["icono-192.png", 192], ["icono-512.png", 512], ["apple-touch-icon.png", 180]]) {
  await pagina.setViewportSize({ width: lado, height: lado });
  // El gato ocupa el 66 % del centro: así cabe en el círculo seguro de Android.
  await pagina.setContent(`<style>
    html,body{margin:0;width:${lado}px;height:${lado}px;overflow:hidden}
    body{display:grid;place-items:center;background:radial-gradient(circle at 50% 38%, #2a1f3b, #17121f 70%)}
    svg{width:${Math.round(lado * 0.66)}px;height:auto}
    .gato path{stroke:#3a2d4d}
  </style>${gatoSVG().replace('class="gato"', 'class="gato" ')}`);
  await pagina.screenshot({ path: carpeta + nombre });
  console.log(`iconos/${nombre} ${lado}x${lado}`);
}
await navegador.close();
