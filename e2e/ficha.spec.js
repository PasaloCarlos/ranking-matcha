import { test, expect } from "@playwright/test";
import { montaNube, siembra, lugaresDePrueba, CONEXION_FALSA } from "./nube-falsa.js";

const SEIS = ["Matcha Uno", "Café Ejemplo", "Té Verde", "Vaso Cuatro", "Vaso Cinco", "Vaso Seis"];
const ficha = (page) => page.locator("#ficha");
const guardar = (page) => ficha(page).getByRole("button", { name: "Guardar" });

async function jpegDePrueba(page, ancho, alto) {
  const b64 = await page.evaluate(([w, h]) => new Promise((ok) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.fillStyle = "#6a9"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(0, 0, w / 2, h / 2);
    c.toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); }, "image/jpeg", 0.9);
  }), [ancho, alto]);
  return { name: "vaso.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") };
}

async function tamañoDeLaFoto(page, nombre) {
  return page.evaluate(async (nombre) => {
    const l = JSON.parse(localStorage.getItem("rm:lugares")).find((x) => x.nombre === nombre);
    const db = await new Promise((ok) => { const p = indexedDB.open("ranking-matcha", 1); p.onsuccess = () => ok(p.result); });
    const blob = await new Promise((ok) => { const r = db.transaction("fotos").objectStore("fotos").get(l.fotoLocal); r.onsuccess = () => ok(r.result); });
    const bmp = await createImageBitmap(blob);
    return { ancho: bmp.width, alto: bmp.height, tipo: blob.type };
  }, nombre);
}

test("tocar un lugar abre su ficha; editar y guardar cambia la lista", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS, { "Vaso Cuatro": { pueblo: "Caguas", precio: 650, pidio: "Latte", nota: "rico", fecha: "2026-11-02" } }) });
  await page.locator("#lista .fila").first().click();
  await expect(ficha(page)).toBeVisible();
  await expect(ficha(page).getByLabel("Nombre")).toHaveValue("Vaso Cuatro");
  await expect(ficha(page).getByLabel("Pueblo")).toHaveValue("Caguas");
  await expect(ficha(page).getByLabel("Qué pediste")).toHaveValue("Latte");
  await expect(ficha(page).getByLabel("Precio")).toHaveValue("6.50");
  await expect(ficha(page).getByLabel("Nota")).toHaveValue("rico");
  await expect(ficha(page).getByLabel("Cuándo lo probaste")).toHaveValue("2026-11-02");
  await expect(ficha(page).getByLabel("Posición")).toHaveValue("4");
  await expect(ficha(page).getByRole("button", { name: "Tomar foto" })).toBeVisible();
  await expect(ficha(page).getByRole("button", { name: "Escoger foto" })).toBeVisible();
  await ficha(page).getByLabel("Nombre").fill("Vaso Cuatro Nuevo");
  await ficha(page).getByLabel("Pueblo").fill("Gurabo");
  await guardar(page).click();
  await expect(ficha(page)).toBeHidden();
  await expect(page.locator("#lista .fila").first()).toContainText("Vaso Cuatro Nuevo");
  await expect(page.locator("#lista .fila").first()).toContainText("Gurabo");
  await page.reload();
  await expect(page.locator("#lista .fila").first()).toContainText("Vaso Cuatro Nuevo");
});

test("cancelar no cambia nada", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.locator("#lista .fila").first().click();
  await ficha(page).getByLabel("Nombre").fill("Otro");
  await ficha(page).getByRole("button", { name: "Cancelar" }).click();
  await expect(page.locator("#lista .fila").first()).toContainText("Vaso Cuatro");
});

test("«+ Añadir» propone la posición justo arriba del sótano y pide nombre", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.getByRole("button", { name: "+ Añadir" }).click();
  await expect(ficha(page).getByLabel("Nombre")).toHaveValue("");
  await expect(ficha(page).getByLabel("Posición")).toHaveValue("6");
  await guardar(page).click();
  await expect(ficha(page).locator(".error")).toContainText("Ponle nombre al lugar");
  await expect(ficha(page)).toBeVisible();
  await ficha(page).getByLabel("Nombre").fill("Lugar Nuevo");
  await guardar(page).click();
  await expect(page.locator("#lista .fila").nth(2)).toContainText("Lugar Nuevo");
  await expect(page.locator("#lista .fila").nth(2).locator(".chip")).toHaveText("nuevo");
  await expect(page.locator("#sotano")).toContainText("7 · Vaso Seis");
});

test("cambiar la posición escribiendo el número mueve el lugar y pone flechitas", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.locator("#lista .fila").nth(1).click();
  await ficha(page).getByLabel("Posición").fill("1");
  await guardar(page).click();
  await expect(page.locator("#podio .p.oro")).toContainText("Vaso Cinco");
  await expect(page.locator("#podio .p.oro .chip")).toHaveText("▲4");
  await expect(page.locator("#lista .fila").first().locator(".chip")).toHaveText("▼1");
});

test("un precio que no se entiende no se guarda hasta corregirlo", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.locator("#lista .fila").first().click();
  const precio = ficha(page).getByLabel("Precio");
  await precio.fill("abc");
  await guardar(page).click();
  await expect(precio).toHaveAttribute("aria-invalid", "true");
  await expect(ficha(page)).toBeVisible();
  await precio.fill("$7.25");
  await guardar(page).click();
  await expect(ficha(page)).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rm:lugares")).find((l) => l.nombre === "Vaso Cuatro").precio)).toBe(725);
});

test("borrar pide confirmar en la ficha y lo marca borrado en la nube", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS);
  const nube = await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  let dialogos = 0;
  page.on("dialog", (d) => { dialogos++; d.dismiss(); });
  await page.locator("#lista .fila").first().click();
  await ficha(page).getByRole("button", { name: "Borrar este lugar" }).click();
  await expect(ficha(page)).toContainText("¿Borrar este lugar?");
  await ficha(page).getByRole("button", { name: "No", exact: true }).click();
  await expect(ficha(page).getByRole("button", { name: "Sí, borrar" })).toBeHidden();
  await ficha(page).getByRole("button", { name: "Borrar este lugar" }).click();
  await ficha(page).getByRole("button", { name: "Sí, borrar" }).click();
  await expect(ficha(page)).toBeHidden();
  await expect(page.locator("#lista")).not.toContainText("Vaso Cuatro");
  await expect(page.locator("#sotano")).toContainText("5 · Vaso Seis");
  await expect.poll(() => [...nube.lugares.values()].find((l) => l.nombre === "Vaso Cuatro").borrado).toBe(true);
  expect(dialogos).toBe(0);
});

test("la foto se achica, se guarda en el teléfono, sale en el podio y sube a la nube", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS);
  const nube = await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await page.locator("#podio .p.oro .lugar").click();
  await ficha(page).locator("#f-foto").setInputFiles(await jpegDePrueba(page, 3000, 2000));
  await expect(ficha(page).locator(".vista-foto img")).toBeVisible();
  await guardar(page).click();
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
  const t = await tamañoDeLaFoto(page, "Matcha Uno");
  expect(t).toEqual({ ancho: 1080, alto: 720, tipo: "image/jpeg" });
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  await expect.poll(() => [...nube.lugares.values()].find((l) => l.nombre === "Matcha Uno").foto).toBe("foto1");
  expect(nube.fotos.has("foto1")).toBe(true);
});

test("una foto sin señal se ve igual y sube cuando vuelve", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS);
  const nube = await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  nube.falla = "red";
  await page.locator("#podio .p.oro .lugar").click();
  await ficha(page).locator("#f-foto").setInputFiles(await jpegDePrueba(page, 800, 600));
  await guardar(page).click();
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
  await expect(page.locator("#estado")).toHaveText(/^\d+ cambios? sin subir$/);
  nube.falla = null;
  await page.reload();
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  expect([...nube.lugares.values()].find((l) => l.nombre === "Matcha Uno").foto).toBe("foto1");
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
});

test("debajo de Posición dice del 1 al N y avisa si el número se pasa", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.locator("#lista .fila").first().click();
  const ayuda = ficha(page).locator("#f-posicion-ayuda");
  await expect(ayuda).toHaveText("Del 1 al 6");
  await expect(ficha(page).getByLabel("Posición")).toHaveAttribute("aria-describedby", "f-posicion-ayuda");
  await ficha(page).getByLabel("Posición").fill("16");
  await expect(ayuda).toHaveText("Hay 6 lugares: va a quedar de último, en el 6");
  await ficha(page).getByLabel("Posición").fill("0");
  await expect(ayuda).toHaveText("Va a quedar de primero");
  await ficha(page).getByLabel("Posición").fill("3");
  await expect(ayuda).toHaveText("Del 1 al 6");
  await ficha(page).getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "+ Añadir" }).click();
  await expect(ayuda).toHaveText("Del 1 al 7");
  await ficha(page).getByLabel("Posición").fill("16");
  await expect(ayuda).toHaveText("Hay 6 lugares: va a quedar de último, en el 7");
});

test("«Tomar foto» abre la cámara y «Escoger foto» la galería; las dos guardan la foto", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await page.locator("#podio .p.oro .lugar").click();
  await expect(ficha(page).locator("#f-foto-camara")).toHaveAttribute("capture", "environment");
  await expect(ficha(page).locator("#f-foto-camara")).toHaveAttribute("accept", "image/*");
  expect(await ficha(page).locator("#f-foto").getAttribute("capture")).toBeNull();
  const [selector] = await Promise.all([page.waitForEvent("filechooser"), ficha(page).getByRole("button", { name: "Tomar foto" }).click()]);
  expect(await selector.element().getAttribute("id")).toBe("f-foto-camara");
  await selector.setFiles(await jpegDePrueba(page, 1200, 900));
  await expect(ficha(page).locator(".vista-foto img")).toBeVisible();
  await guardar(page).click();
  await expect(page.locator("#podio .p.oro img")).toBeVisible();
  await page.locator("#podio .p").nth(1).locator(".lugar").click();
  const [galeria] = await Promise.all([page.waitForEvent("filechooser"), ficha(page).getByRole("button", { name: "Escoger foto" }).click()]);
  expect(await galeria.element().getAttribute("id")).toBe("f-foto");
});
