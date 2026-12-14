import { test, expect } from "@playwright/test";
import { montaNube, siembra, lugaresDePrueba, CONEXION_FALSA } from "./nube-falsa.js";

test("el manifest dice cómo se instala", async ({ page, request }) => {
  await page.goto("./");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const m = await (await request.get(href)).json();
  expect(m).toMatchObject({ name: "Ranking de matcha", start_url: "./", display: "standalone", theme_color: "#17121f" });
  expect(m.icons.map((i) => i.sizes).sort()).toEqual(["192x192", "512x512"]);
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
});

test("los tres íconos existen con su tamaño", async ({ page }) => {
  await page.goto("./");
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const [ruta, lado] of [["iconos/icono-192.png", 192], ["iconos/icono-512.png", 512], [apple, 180]]) {
    const medida = await page.evaluate(async (ruta) => {
      const img = new Image(); img.src = ruta; await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, ruta);
    expect(medida, ruta).toEqual([lado, lado]);
  }
});

test("ninguna dirección de la página empieza con /, para que funcione dentro de GitHub Pages", async ({ page }) => {
  await page.goto("./");
  const urls = await page.evaluate(() =>
    [...document.querySelectorAll("[href],[src]")].map((e) => e.getAttribute("href") ?? e.getAttribute("src")));
  expect(urls.length).toBeGreaterThan(3);
  for (const u of urls) expect(u.startsWith("/") && !u.startsWith("//"), u).toBe(false);
});

test("su ranking solo va al script de la nube: nada sale a otro sitio", async ({ page }) => {
  const fuera = [];
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("blob:") || u.startsWith("data:")) return;
    const { hostname } = new URL(u);
    if (!["localhost", "fonts.googleapis.com", "fonts.gstatic.com", "script.google.com"].includes(hostname)) fuera.push(u);
  });
  const lugares = lugaresDePrueba(["Matcha Uno", "Café Ejemplo", "Té Verde", "Vaso Cuatro"]);
  await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await page.locator("#podio .p.oro .lugar").click();
  await page.locator("#ficha").getByLabel("Nota").fill("rico");
  await page.locator("#ficha").getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  expect(fuera).toEqual([]);
});
