import { nuevoLugar, visibles, renumera, mueve, anade, borra, flecha } from "../js/lugares.js";

const T0 = new Date("2026-12-01T10:00:00Z");
const T1 = new Date("2026-12-02T10:00:00Z");

const L = (posicion, nombre) => nuevoLugar({ nombre, posicion }, T0);
const cinco = () => ["A", "B", "C", "D", "E"].map((n, i) => L(i + 1, n));
const porNombre = (lista) => Object.fromEntries(lista.map((l) => [l.nombre, l]));
const orden = (lista) => visibles(lista).map((l) => l.nombre).join(" ");

test("nuevoLugar llena lo que falta", () => {
  const l = nuevoLugar({ nombre: "Café Ejemplo" }, T0);
  expect(l.id).toMatch(/[0-9a-f-]{36}/);
  expect(l).toMatchObject({
    nombre: "Café Ejemplo", pueblo: "", pidio: "", nota: "",
    precio: null, fecha: null, foto: null, fotoLocal: null,
    antes: null, borrado: false, modificado: T0.toISOString(),
  });
});

test("mover D al 1 reordena y todos guardan su posición de antes", () => {
  const lista = cinco();
  const d = lista[3];
  const r = mueve(lista, d.id, 1, T1);
  expect(orden(r)).toBe("D A B C E");
  const p = porNombre(r);
  expect([p.A.antes, p.B.antes, p.C.antes, p.D.antes, p.E.antes]).toEqual([1, 2, 3, 4, 5]);
  expect(flecha(p.D)).toEqual({ tipo: "sube", cuanto: 3 });
  expect(flecha(p.A)).toEqual({ tipo: "baja", cuanto: 1 });
  expect(flecha(p.E)).toEqual({ tipo: null, cuanto: 0 });
});

test("mover recorta la posición a 1…N", () => {
  const lista = cinco();
  expect(orden(mueve(lista, lista[2].id, 0, T1))).toBe("C A B D E");
  expect(orden(mueve(lista, lista[2].id, 99, T1))).toBe("A B D E C");
});

test("mover no muta la lista que recibe", () => {
  const lista = cinco();
  mueve(lista, lista[4].id, 1, T1);
  expect(orden(lista)).toBe("A B C D E");
  expect(lista[0].antes).toBeNull();
});

test("añadir va por defecto justo arriba del último y no toca las flechitas", () => {
  const base = cinco();
  const lista = mueve(base, base[4].id, 1, T0); // pone antes en todos
  expect(lista.every((l) => l.antes !== null)).toBe(true);
  const antesDeAnadir = Object.fromEntries(lista.map((l) => [l.nombre, l.antes]));
  const r = anade(lista, { nombre: "F" }, undefined, T1);
  expect(orden(r)).toBe("E A B C F D");
  const p = porNombre(r);
  expect(p.F.antes).toBeNull();
  expect(flecha(p.F)).toEqual({ tipo: "nuevo", cuanto: 0 });
  for (const n of ["A", "B", "C", "D", "E"]) expect(p[n].antes).toBe(antesDeAnadir[n]);
});

test("añadir en una posición escogida", () => {
  expect(orden(anade(cinco(), { nombre: "F" }, 2, T1))).toBe("A F B C D E");
});

test("añadir a una lista vacía lo pone en el 1", () => {
  const r = anade([], { nombre: "Primero" }, undefined, T1);
  expect(r[0].posicion).toBe(1);
});

test("borrar lo marca y renumera los visibles", () => {
  const lista = cinco();
  const r = borra(lista, lista[1].id, T1);
  expect(r).toHaveLength(5);
  const b = r.find((l) => l.nombre === "B");
  expect(b.borrado).toBe(true);
  expect(b.modificado).toBe(T1.toISOString());
  expect(visibles(r).map((l) => l.posicion)).toEqual([1, 2, 3, 4]);
  expect(orden(r)).toBe("A C D E");
});

test("renumerar arregla repetidos y huecos; el empate lo gana el más reciente", () => {
  const viejo = nuevoLugar({ nombre: "viejo", posicion: 1 }, T0);
  const nuevo = nuevoLugar({ nombre: "nuevo", posicion: 1 }, T1);
  const c = nuevoLugar({ nombre: "c", posicion: 3 }, T0);
  const d = nuevoLugar({ nombre: "d", posicion: 7 }, T0);
  const r = renumera([viejo, nuevo, c, d], T1);
  expect(orden(r)).toBe("nuevo viejo c d");
  expect(visibles(r).map((l) => l.posicion)).toEqual([1, 2, 3, 4]);
});

test("renumerar no toca a los borrados ni la hora de los que no cambian", () => {
  const a = nuevoLugar({ nombre: "a", posicion: 1 }, T0);
  const x = { ...nuevoLugar({ nombre: "x", posicion: 2 }, T0), borrado: true };
  const b = nuevoLugar({ nombre: "b", posicion: 3 }, T0);
  const r = renumera([a, x, b], T1);
  expect(r).toHaveLength(3);
  expect(r.find((l) => l.nombre === "x")).toEqual(x);
  expect(r.find((l) => l.nombre === "a").modificado).toBe(T0.toISOString());
  const rb = r.find((l) => l.nombre === "b");
  expect(rb.posicion).toBe(2);
  expect(rb.modificado).toBe(T1.toISOString());
});
