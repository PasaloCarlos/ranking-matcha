// Pruebas de lo que encontró la revisión final.
import { test, expect } from "@playwright/test";
import { montaNube, siembra, lugaresDePrueba, CONEXION_FALSA } from "./nube-falsa.js";

test("un script mal publicado (login sin CORS) dice que no se pudo conectar y deja reconectar", async ({ page }) => {
  await montaNube(page, { falla: "sin-cors" });
  await siembra(page, { lugares: lugaresDePrueba(["Matcha Uno"]), conexion: CONEXION_FALSA });
  await expect(page.locator("#estado")).toHaveText("No se pudo conectar con la nube");
  await expect(page.getByRole("button", { name: "Conectar" })).toBeVisible();
});

test("con una nube que ya funcionó, perder la señal es «sin subir», no error", async ({ page }) => {
  const lugares = lugaresDePrueba(["Matcha Uno", "Café Ejemplo"]);
  await montaNube(page, { lugares, falla: "red" });
  await siembra(page, { lugares, conexion: CONEXION_FALSA, nubeProbada: true, cola: [{ id: "c1", tipo: "lugar", lugar: lugares[0] }] });
  await expect(page.locator("#estado")).toHaveText("1 cambio sin subir");
});

test("conectada pero sin haber bajado la nube, no invita a pegar la nota (duplicaría su ranking)", async ({ page }) => {
  const enLaNube = lugaresDePrueba(["Matcha Uno", "Café Ejemplo"]);
  const nube = await montaNube(page, { lugares: enLaNube, falla: "red" });
  await siembra(page, { lugares: [], conexion: CONEXION_FALSA, nubeProbada: true });
  await page.waitForTimeout(800);
  await expect(page.locator("#vacio")).toBeHidden();
  nube.falla = null;
  await page.reload();
  await expect(page.locator("#podio .p .nom")).toHaveText(["Matcha Uno", "Café Ejemplo"]);
  await expect(page.locator("#vacio")).toBeHidden();
});

test("un cambio viejo en la cola no pisa una versión más nueva de la nube", async ({ page }) => {
  const [viejo] = lugaresDePrueba(["Nombre Viejo"]);
  const nuevo = { ...viejo, nombre: "Nombre Nuevo", modificado: "2026-12-10T10:00:00.000Z" };
  const nube = await montaNube(page, { lugares: [nuevo] });
  await siembra(page, { lugares: [viejo], conexion: CONEXION_FALSA, nubeProbada: true, cola: [{ id: "c1", tipo: "lugar", lugar: viejo }] });
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  await expect(page.locator("#podio")).toContainText("Nombre Nuevo");
  expect(nube.lugares.get(viejo.id).nombre).toBe("Nombre Nuevo");
});

test("si la foto no se puede leer, Guardar no cierra la ficha y lo dice", async ({ page }) => {
  // La foto tarda en procesarse, como en un iPhone con una foto grande: ella toca Guardar mientras tanto.
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window);
    window.createImageBitmap = (...a) => new Promise((ok) => setTimeout(ok, 600)).then(() => original(...a));
  });
  await siembra(page, { lugares: lugaresDePrueba(["Matcha Uno"]) });
  await page.locator("#podio .p.oro .lugar").click();
  await page.locator("#ficha input[type=file]").setInputFiles({ name: "vaso.jpg", mimeType: "image/jpeg", buffer: Buffer.from("esto no es una foto") });
  await expect(page.locator("#ficha")).toHaveAttribute("data-foto", "procesando");
  await page.locator("#ficha").getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("#ficha")).toBeVisible();
  await expect(page.locator("#ficha-error")).toHaveText("No se pudo leer esa foto. Prueba con otra.");
});
