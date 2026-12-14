// Captura de la pantalla con datos inventados, para revisar el look: node scripts/captura.mjs salida.png [ancho]. Necesita el servidor en 4318.
import { chromium, devices } from "@playwright/test";
import { lugaresDePrueba } from "../e2e/nube-falsa.js";
const [salida, ancho] = process.argv.slice(2);
const nombres = ["Matcha Uno", "Café Ejemplo", "Té Verde", "Vaso Cuatro", "Matcha de la Esquina", "Panadería Ejemplo", "Café Siete", "Vaso Ocho", "Vaso Feo"];
const lugares = lugaresDePrueba(nombres, { "Vaso Cuatro": { antes: 7 }, "Matcha de la Esquina": { antes: 4 }, "Café Siete": { antes: null } }).map((l, i) => ({ ...l, pueblo: ["Caguas", "Caguas", "", "Guaynabo", "Orlando", "Bayamón", "Plaza", "", ""][i] }));
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ ...devices["iPhone 13"], viewport: { width: Number(ancho || 390), height: 844 } });
await p.goto("http://localhost:4318/");
await p.evaluate((l) => { localStorage.clear(); localStorage.setItem("rm:lugares", JSON.stringify(l)); }, lugares);
await p.reload(); await p.waitForTimeout(1200);
await p.screenshot({ path: salida, fullPage: true });
await b.close();
