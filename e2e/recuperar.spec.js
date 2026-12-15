import { test, expect } from "@playwright/test";
import { montaNube, lugaresDePrueba, URL_FALSA } from "./nube-falsa.js";
import { enlaceDeConexion } from "../js/conexion.js";

async function jpegBase64(page, color) {
  return page.evaluate((color) => new Promise((ok) => {
    const c = document.createElement("canvas"); c.width = 300; c.height = 200;
    const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 300, 200);
    c.toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); }, "image/jpeg", 0.8);
  }), color);
}

test("recuperar todo pegando el enlace en un teléfono nuevo", async ({ page }) => {
  await page.goto("./");
  const fotos = { fotoA: await jpegBase64(page, "#6a9"), fotoB: await jpegBase64(page, "#c69") };
  const lugares = lugaresDePrueba(["Matcha Uno", "Borrado", "Café Ejemplo", "Té Verde"], {
    "Matcha Uno": { foto: "fotoA" }, "Borrado": { borrado: true, foto: null }, "Café Ejemplo": { foto: "fotoB" },
  });
  const nube = await montaNube(page, { lugares, fotos });

  await page.getByRole("button", { name: "Conectar" }).click();
  await page.getByLabel("Enlace de conexión").fill(enlaceDeConexion("https://pasalocarlos.github.io/ranking-matcha/", URL_FALSA, "k1"));
  await page.locator("#conectar").getByRole("button", { name: "Conectar" }).click();

  await expect(page.locator("#podio .p")).toHaveCount(3);
  await expect(page.locator("#podio .p .nom")).toHaveText(["Matcha Uno", "Café Ejemplo", "Té Verde"]);
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
  await expect(page.locator("#podio .p").nth(1).locator("img")).toBeVisible();
  await expect(page.locator("#podio .p").nth(2).locator(".vaso")).toBeVisible();
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  expect(nube.pedidos.filter((p) => p === "bajarFoto")).toHaveLength(2);

  nube.falla = "red";
  await page.reload();
  await expect(page.locator("#podio .p .nom")).toHaveText(["Matcha Uno", "Café Ejemplo", "Té Verde"]);
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
  await expect(page.locator("#podio .p").nth(1).locator("img")).toBeVisible();
});

test("si bajar una foto falla, se reintenta en la próxima vuelta", async ({ page }) => {
  await page.goto("./");
  const fotos = { fotoA: await jpegBase64(page, "#6a9") };
  const lugares = lugaresDePrueba(["Matcha Uno"], { "Matcha Uno": { foto: "fotoA" } });
  const nube = await montaNube(page, { lugares, fotos: {} });
  await page.evaluate((c) => localStorage.setItem("rm:conexion", JSON.stringify(c)), { url: URL_FALSA, clave: "k1" });
  await page.reload();
  await expect(page.locator("#podio .p .nom")).toHaveText(["Matcha Uno"]);
  await expect(page.locator("#podio .p.oro .vaso")).toBeVisible();
  nube.fotos.set("fotoA", fotos.fotoA);
  await page.reload();
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
});
