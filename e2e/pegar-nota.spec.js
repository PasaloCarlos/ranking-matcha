import { test, expect } from "@playwright/test";
import { montaNube, siembra, lugaresDePrueba, CONEXION_FALSA } from "./nube-falsa.js";

const NOTA = "Ranking Matcha:\n1. Café Ejemplo, Caguas\n2. Matcha Uno\n10. Té, Leche y Más, San Juan\n11. Vaso Feo 🤮";
const panel = (page) => page.locator("#pegar");
const campo = (page) => page.getByLabel("Pega aquí tu lista");

test("con la lista vacía ofrece pegar la nota, enseña cómo queda y la guarda", async ({ page }) => {
  const nube = await montaNube(page);
  await siembra(page, { lugares: [], conexion: CONEXION_FALSA });
  await expect(page.locator("#vacio")).toContainText("Pega tu lista de Notas para empezar");
  await page.getByRole("button", { name: "Pegar mi lista de Notas" }).click();
  await campo(page).fill(NOTA);
  await expect(panel(page)).toContainText("Así queda");
  await expect(panel(page).locator(".vista li")).toHaveText(["1. Café Ejemplo · Caguas", "2. Matcha Uno", "3. Té, Leche y Más · San Juan", "4. Vaso Feo"]);
  await panel(page).getByRole("button", { name: "Guardar mi ranking" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("#podio .p.oro")).toContainText("Café Ejemplo");
  await expect(page.locator("#sotano")).toContainText("4 · Vaso Feo");
  await expect(page.locator("#podio .chip")).toHaveText(["nuevo", "nuevo", "nuevo"]);
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  expect(nube.lugares.size).toBe(4);
  expect(nube.pedidos.filter((p) => p === "guardar")).toHaveLength(4);
});

test("«Volver a pegar» limpia y un texto sin números lo explica", async ({ page }) => {
  await siembra(page, { lugares: [] });
  await page.getByRole("button", { name: "Pegar mi lista de Notas" }).click();
  await campo(page).fill("hola, esto no es una lista");
  await expect(panel(page).locator(".error")).toHaveText("No encontré una lista numerada. Copia la nota completa y pégala otra vez.");
  await expect(panel(page).getByRole("button", { name: "Guardar mi ranking" })).toBeHidden();
  await campo(page).fill(NOTA);
  await panel(page).getByRole("button", { name: "Volver a pegar" }).click();
  await expect(campo(page)).toHaveValue("");
  await expect(panel(page).locator(".vista li")).toHaveCount(0);
});

test("con un ranking ya hecho, «Pegar una lista» avisa que reemplaza y marca lo de antes como borrado", async ({ page }) => {
  const lugares = lugaresDePrueba(["Viejo Uno", "Viejo Dos"]);
  const nube = await montaNube(page, { lugares });
  await siembra(page, { lugares, conexion: CONEXION_FALSA });
  await expect(page.getByRole("button", { name: "Pegar mi lista de Notas" })).toBeHidden();
  await page.getByRole("button", { name: "Más opciones" }).click();
  await page.getByRole("button", { name: "Pegar una lista" }).click();
  await expect(panel(page)).toContainText("Esto pone tu ranking como en la nota. Lo que tienes ahora se marca como borrado.");
  await campo(page).fill(NOTA);
  await panel(page).getByRole("button", { name: "Guardar mi ranking" }).click();
  await expect(page.locator("#podio .p.oro")).toContainText("Café Ejemplo");
  await expect(page.locator("body")).not.toContainText("Viejo Uno");
  await expect(page.locator("#estado")).toHaveText("Guardado ✓");
  const enNube = [...nube.lugares.values()];
  expect(enNube).toHaveLength(6);
  expect(enNube.filter((l) => l.borrado).map((l) => l.nombre).sort()).toEqual(["Viejo Dos", "Viejo Uno"]);
});
