import { parsePrecio, formatoDinero } from "../js/dinero.js";

test("lee los precios como él los escribe", () => {
  expect(parsePrecio("100")).toBe(10000);
  expect(parsePrecio("45.5")).toBe(4550);
  expect(parsePrecio("45.50")).toBe(4550);
  expect(parsePrecio("$20")).toBe(2000);
  expect(parsePrecio("20$")).toBe(2000);
  expect(parsePrecio(" 1,200 ")).toBe(120000);
});

test("vacío es null y lo que no se entiende es NaN", () => {
  expect(parsePrecio("")).toBeNull();
  expect(parsePrecio("   ")).toBeNull();
  expect(parsePrecio("abc")).toBeNaN();
  expect(parsePrecio("12.345")).toBeNaN();      // más de dos decimales: no se adivina
  expect(parsePrecio("-5")).toBeNaN();
});

test("formatea el dinero con comas y dos decimales", () => {
  expect(formatoDinero(62500)).toBe("$625.00");
  expect(formatoDinero(191611)).toBe("$1,916.11");
  expect(formatoDinero(0)).toBe("$0.00");
});
