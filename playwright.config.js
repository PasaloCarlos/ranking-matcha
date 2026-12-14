import { defineConfig, devices } from "@playwright/test";

// Edge ya está instalado en la máquina: no se descarga ningún navegador.
// Los dos proyectos emulan un celular en Chromium; Safari de verdad se prueba a mano en un iPhone.
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  use: { channel: "msedge", baseURL: "http://localhost:4318/" },
  webServer: { command: "node scripts/servidor.mjs", env: { PUERTO: "4318" }, url: "http://localhost:4318/package.json", reuseExistingServer: true },
  projects: [
    { name: "celular-android", use: { ...devices["Pixel 7"], channel: "msedge" } },
    { name: "iphone", use: { ...devices["iPhone 13"], browserName: "chromium", channel: "msedge" } },
  ],
});
