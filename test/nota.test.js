import { leeNota } from "../js/nota.js";

const NOTA = "Ranking Matcha:\n1. Café Ejemplo, Caguas\n2. Matcha Uno\n10. Té, Leche y Más, San Juan\n11. Vaso Feo 🤮";

test("lee nombre y pueblo en el orden de la nota", () => {
  expect(leeNota(NOTA)).toEqual([
    { nombre: "Café Ejemplo", pueblo: "Caguas" },
    { nombre: "Matcha Uno", pueblo: "" },
    { nombre: "Té, Leche y Más", pueblo: "San Juan" },
    { nombre: "Vaso Feo", pueblo: "" },
  ]);
});

test("entiende \\r\\n y 1)", () => {
  expect(leeNota("1) Café Ejemplo, Caguas\r\n2) Matcha Uno\r\n")).toEqual([
    { nombre: "Café Ejemplo", pueblo: "Caguas" },
    { nombre: "Matcha Uno", pueblo: "" },
  ]);
});

test("entiende la lista numerada del iPhone con tabulador", () => {
  expect(leeNota("1.\tCafé Ejemplo, Caguas")).toEqual([{ nombre: "Café Ejemplo", pueblo: "Caguas" }]);
});

test("quita emojis con selector de variación", () => {
  expect(leeNota("1. Corazón ❤️, Ponce")).toEqual([{ nombre: "Corazón", pueblo: "Ponce" }]);
});

test("sin líneas numeradas devuelve vacío", () => {
  expect(leeNota("Hola\nno es una lista")).toEqual([]);
  expect(leeNota("")).toEqual([]);
});
