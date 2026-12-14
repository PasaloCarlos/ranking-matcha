import { mezcla } from "../js/mezcla.js";
import { nuevoLugar, visibles } from "../js/lugares.js";

const T0 = new Date("2026-12-01T10:00:00Z");
const T1 = new Date("2026-12-02T10:00:00Z");
const T2 = new Date("2026-12-03T10:00:00Z");
const con = (l, cambios, cuando) => ({ ...l, ...cambios, modificado: cuando.toISOString() });

test("el remoto más nuevo gana", () => {
  const a = nuevoLugar({ nombre: "Viejo", posicion: 1 }, T0);
  const r = mezcla([a], [con(a, { nombre: "Nuevo" }, T1)], T2);
  expect(r[0].nombre).toBe("Nuevo");
});

test("el local más nuevo gana", () => {
  const a = nuevoLugar({ nombre: "Viejo", posicion: 1 }, T0);
  const r = mezcla([con(a, { nombre: "Mío" }, T1)], [a], T2);
  expect(r[0].nombre).toBe("Mío");
});

test("un lugar que está en un solo lado entra", () => {
  const a = nuevoLugar({ nombre: "A", posicion: 1 }, T0);
  const b = nuevoLugar({ nombre: "B", posicion: 2 }, T0);
  expect(visibles(mezcla([a], [b], T2)).map((l) => l.nombre)).toEqual(["A", "B"]);
});

test("un borrado más nuevo se queda borrado y uno viejo no resucita", () => {
  const a = nuevoLugar({ nombre: "A", posicion: 1 }, T0);
  expect(mezcla([a], [con(a, { borrado: true }, T1)], T2)[0].borrado).toBe(true);
  expect(mezcla([con(a, { borrado: true }, T1)], [a], T2)[0].borrado).toBe(true);
});

test("posiciones repetidas del Sheet quedan 1…N", () => {
  const rem = [1, 1, 2].map((p, i) => nuevoLugar({ nombre: "r" + i, posicion: p }, T0));
  expect(visibles(mezcla([], rem, T2)).map((l) => l.posicion)).toEqual([1, 2, 3]);
});

test("conserva el fotoLocal aunque gane el remoto con la misma foto", () => {
  const a = { ...nuevoLugar({ nombre: "A", posicion: 1, foto: "drive1" }, T0), fotoLocal: "idb1" };
  const remoto = con({ ...a, fotoLocal: undefined }, { nombre: "A2" }, T1);
  delete remoto.fotoLocal;
  const r = mezcla([a], [remoto], T2);
  expect(r[0]).toMatchObject({ nombre: "A2", foto: "drive1", fotoLocal: "idb1" });
});

test("si el remoto trae otra foto, el fotoLocal viejo no se usa", () => {
  const a = { ...nuevoLugar({ nombre: "A", posicion: 1, foto: "drive1" }, T0), fotoLocal: "idb1" };
  const r = mezcla([a], [con(a, { foto: "drive2", fotoLocal: "x" }, T1)], T2);
  expect(r[0]).toMatchObject({ foto: "drive2", fotoLocal: null });
});
