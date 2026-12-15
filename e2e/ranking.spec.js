import { test, expect } from "@playwright/test";
import { montaNube, siembra, lugaresDePrueba, CONEXION_FALSA, URL_FALSA } from "./nube-falsa.js";
import { enlaceDeConexion } from "../js/conexion.js";

const CINCO = ["Matcha Uno", "Café Ejemplo", "Té Verde", "Vaso Cuatro", "Vaso Cinco"];
const SEIS = [...CINCO, "Vaso Seis"];
const estado = (page) => page.locator("#estado");

async function ordenDelPodio(page) {
  const items = await page.locator("#podio .p").evaluateAll((els) =>
    els.map((e) => ({ n: e.querySelector(".n").textContent.trim(), x: e.getBoundingClientRect().x })));
  return items.sort((a, b) => a.x - b.x).map((e) => e.n);
}

test("podio 2-1-3 con el gato en el #1, lista desde el 4 y el último en el sótano", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  await expect(page.locator("#podio .p")).toHaveCount(3);
  expect(await ordenDelPodio(page)).toEqual(["2", "1", "3"]);
  await expect(page.locator("#podio .p.oro")).toContainText("Matcha Uno");
  await expect(page.locator("#podio .p.oro .gato")).toHaveCount(1);
  await expect(page.locator("#podio .p .vaso")).toHaveCount(3);
  await expect(page.locator("#lista .fila .n")).toHaveText(["4", "5"]);
  await expect(page.locator("#sotano")).toBeVisible();
  await expect(page.locator("#sotano")).toContainText("6 · Vaso Seis");  await expect(page.locator("#resumen")).toHaveText("6 matchas probados");
});

test("con un solo lugar dice «1 matcha probado»", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(["Matcha Uno"]) });
  await expect(page.locator("#resumen")).toHaveText("1 matcha probado");
});

test("las flechitas dicen cuánto subió, cuánto bajó y qué es nuevo", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS, { "Vaso Cuatro": { antes: 6 }, "Vaso Cinco": { antes: null } });
  await siembra(page, { lugares });
  await expect(page.locator("#lista .fila").nth(0).locator(".chip")).toHaveText("▲2");
  await expect(page.locator("#lista .fila").nth(1).locator(".chip")).toHaveText("nuevo");
  const baja = lugaresDePrueba(SEIS, { "Vaso Cuatro": { antes: 2 } });
  await siembra(page, { lugares: baja });
  await expect(page.locator("#lista .fila").nth(0).locator(".chip")).toHaveText("▼2");
});

test("podio incompleto: 0, 1 o 2 lugares no dejan huecos ni sótano", async ({ page }) => {
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await siembra(page, { lugares: lugaresDePrueba(["Matcha Uno"]) });
  await expect(page.locator("#podio .p")).toHaveCount(1);
  await expect(page.locator("#podio .p.oro")).toContainText("Matcha Uno");
  await expect(page.locator("#sotano")).toBeHidden();
  await siembra(page, { lugares: lugaresDePrueba(["Matcha Uno", "Café Ejemplo"]) });
  await expect(page.locator("#podio .p")).toHaveCount(2);
  await expect(page.locator("#sotano")).toBeHidden();
  await siembra(page, { lugares: [] });
  await expect(page.locator("#podio .p")).toHaveCount(0);
  await expect(page.locator("#sotano")).toBeHidden();
  expect(errores).toEqual([]);
});

test("sin conexión lo dice", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(CINCO) });
  await expect(estado(page)).toHaveText("Sin conectar: tu ranking solo está en este teléfono");
});

test("abrir el enlace de conexión conecta, borra el # y sube lo que había", async ({ page }) => {
  const nube = await montaNube(page);
  await siembra(page, { lugares: lugaresDePrueba(CINCO) });
  await page.goto(enlaceDeConexion("./", URL_FALSA, "k1"));
  await expect(estado(page)).toHaveText("Guardado ✓");
  expect(page.url()).not.toContain("#");
  await expect(page.locator("#aviso")).toHaveText("Listo");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rm:conexion")))).toEqual(CONEXION_FALSA);
  expect(nube.lugares.size).toBe(5);
});

test("la pantalla «Conectar» acepta el enlace pegado y rechaza lo que no sirve", async ({ page }) => {
  await montaNube(page);
  await siembra(page, { lugares: lugaresDePrueba(CINCO) });
  await page.getByRole("button", { name: "Conectar" }).click();
  const campo = page.getByLabel("Enlace de conexión");
  await campo.fill("esto no es un enlace");
  await page.locator("#conectar").getByRole("button", { name: "Conectar" }).click();
  await expect(page.locator("#conectar-error")).toHaveText("Ese enlace no sirve. Revisa que lo copiaste completo.");
  await campo.fill("  " + enlaceDeConexion("https://pasalocarlos.github.io/ranking-matcha/", URL_FALSA, "k1") + "\n");
  await page.locator("#conectar").getByRole("button", { name: "Conectar" }).click();
  await expect(estado(page)).toHaveText("Guardado ✓");
  await expect(page.locator("#conectar")).toBeHidden();
});

async function arrastra(page, desde, hasta) {
  const a = await desde.boundingBox();
  const b = await hasta.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

test("arrastrar la fila 5 al lugar 2 la sube al podio y se guarda", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS);
  const nube = await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await expect(estado(page)).toHaveText("Guardado ✓");
  await arrastra(page, page.locator("#lista .fila").nth(1), page.locator("#podio .p").filter({ hasText: "Café Ejemplo" }));
  const segundo = page.locator("#podio .p").filter({ has: page.locator(".n", { hasText: /^2$/ }) });
  await expect(segundo).toContainText("Vaso Cinco");
  await expect(segundo.locator(".chip")).toHaveText("▲3");
  await expect(estado(page)).toHaveText("Guardado ✓");
  await expect.poll(() => [...nube.lugares.values()].find((l) => l.nombre === "Vaso Cinco").posicion).toBe(2);
  await page.reload();
  await expect(page.locator("#podio .p").filter({ has: page.locator(".n", { hasText: /^2$/ }) })).toContainText("Vaso Cinco");
});

test("un toque corto no arrastra", async ({ page }) => {
  await siembra(page, { lugares: lugaresDePrueba(SEIS) });
  const fila = page.locator("#lista .fila").nth(1);
  const a = await fila.boundingBox();
  const b = await page.locator("#podio .p.oro").boundingBox();
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("#lista .fila .n")).toHaveText(["4", "5"]);
  await expect(page.locator("#lista .fila").nth(1)).toContainText("Vaso Cinco");
});

test("sin señal quedan cambios sin subir y suben cuando vuelve", async ({ page }) => {
  const lugares = lugaresDePrueba(SEIS);
  const nube = await montaNube(page, { lugares, falla: "red" });
  await siembra(page, { lugares, conexion: CONEXION_FALSA, nubeProbada: true });
  await arrastra(page, page.locator("#lista .fila").nth(1), page.locator("#podio .p.oro"));
  await expect(estado(page)).toHaveText(/^\d+ cambios? sin subir$/);
  await expect(estado(page)).not.toHaveText("Guardado ✓");
  nube.falla = null;
  await page.reload();
  await expect(estado(page)).toHaveText("Guardado ✓");
  expect([...nube.lugares.values()].find((l) => l.nombre === "Vaso Cinco").posicion).toBe(1);
});

test("si la nube responde una página en vez de datos, lo dice y no finge que guardó", async ({ page }) => {
  await montaNube(page, { falla: "html" });
  await siembra(page, { lugares: lugaresDePrueba(CINCO), conexion: CONEXION_FALSA });
  await expect(estado(page)).toHaveText("No se pudo conectar con la nube");
  await page.waitForTimeout(1500);
  await expect(estado(page)).toHaveText("No se pudo conectar con la nube");
  await expect(page.getByRole("button", { name: "Conectar" })).toBeVisible();
});

test("al abrir baja lo de la nube y gana el cambio más reciente", async ({ page }) => {
  const lugares = lugaresDePrueba(CINCO);
  const enLaNube = lugares.map((l) => (l.nombre === "Té Verde" ? { ...l, nombre: "Té Verde (editado por Carlos)", modificado: "2026-12-10T10:00:00.000Z" } : l));
  await montaNube(page, { lugares: enLaNube });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await expect(page.locator("#podio")).toContainText("Té Verde (editado por Carlos)");
  await expect(estado(page)).toHaveText("Guardado ✓");
});

test("a 320 px con un nombre larguísimo no se sale de la pantalla", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const largo = "Matcha ".repeat(11).trim() + "XYZ";
  await siembra(page, { lugares: lugaresDePrueba([largo, "B", "C", largo + "2", "E", largo + "3"]) });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("no queda nada de pegar la lista de Notas ni el texto del enlace", async ({ page }) => {
  await siembra(page, { lugares: [] });
  await expect(page.locator("body")).not.toContainText("Pega tu lista");
  await expect(page.locator("body")).not.toContainText("Notas");
  await expect(page.getByRole("button", { name: /Pegar/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Más opciones" })).toHaveCount(0);
  await page.getByRole("button", { name: "Conectar" }).click();
  await expect(page.locator("#conectar")).not.toContainText("Pega aquí el enlace que te mandó Carlos");
  await expect(page.getByLabel("Enlace de conexión")).toBeVisible();
});
