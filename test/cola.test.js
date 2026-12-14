import { creaCola, sincroniza } from "../js/cola.js";

const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const lugar = (id, nombre) => ({ id, nombre, fotoLocal: null });

test("poner el mismo lugar dos veces deja un solo cambio con la última versión", () => {
  const cola = creaCola(storage());
  cola.pon({ tipo: "lugar", lugar: lugar("a", "uno") });
  cola.pon({ tipo: "lugar", lugar: lugar("b", "b") });
  cola.pon({ tipo: "lugar", lugar: lugar("a", "dos") });
  expect(cola.cuantos()).toBe(2);
  expect(cola.todos()[0].lugar.nombre).toBe("dos");
});

test("la cola sobrevive a recargar y no duplica", () => {
  const s = storage();
  creaCola(s).pon({ tipo: "lugar", lugar: lugar("a", "uno") });
  const otra = creaCola(s);
  expect(otra.cuantos()).toBe(1);
  otra.pon({ tipo: "lugar", lugar: lugar("a", "dos") });
  expect(creaCola(s).todos().map((c) => c.lugar.nombre)).toEqual(["dos"]);
});

test("sin señal se detiene, quita solo lo confirmado y queda pendiente", async () => {
  const cola = creaCola(storage());
  for (const id of ["a", "b", "c"]) cola.pon({ tipo: "lugar", lugar: lugar(id, id) });
  let llamadas = 0;
  const api = { guardaLugar: async () => { if (++llamadas === 2) throw new TypeError("Failed to fetch"); } };
  const r = await sincroniza({ cola, api, leeFoto: async () => null, alSubirFoto: async () => {} });
  expect(r).toEqual({ estado: "pendiente", quedan: 2 });
  expect(cola.todos().map((c) => c.lugar.id)).toEqual(["b", "c"]);
});

test("una respuesta mala de la nube es error, no pendiente", async () => {
  const cola = creaCola(storage());
  cola.pon({ tipo: "lugar", lugar: lugar("a", "a") });
  const api = { guardaLugar: async () => { throw Object.assign(new Error("clave"), { name: "ErrorNube", codigo: "clave" }); } };
  const r = await sincroniza({ cola, api, leeFoto: async () => null, alSubirFoto: async () => {} });
  expect(r).toEqual({ estado: "error", quedan: 1 });
});

test("todo subido es guardado", async () => {
  const cola = creaCola(storage());
  cola.pon({ tipo: "lugar", lugar: lugar("a", "a") });
  const r = await sincroniza({ cola, api: { guardaLugar: async () => {} }, leeFoto: async () => null, alSubirFoto: async () => {} });
  expect(r).toEqual({ estado: "guardado", quedan: 0 });
});

test("una foto se sube una vez y después se avisa con su id; el lugar que pone el aviso también sube", async () => {
  const cola = creaCola(storage());
  cola.pon({ tipo: "foto", lugarId: "a", fotoLocal: "idb1" });
  const subidas = [];
  const guardados = [];
  const api = {
    subeFoto: async (lugarId, b64) => { subidas.push([lugarId, b64]); return "drive9"; },
    guardaLugar: async (l) => { guardados.push(l); },
  };
  const avisos = [];
  const alSubirFoto = async (lugarId, fotoId) => { avisos.push([lugarId, fotoId]); cola.pon({ tipo: "lugar", lugar: { id: lugarId, foto: fotoId } }); };
  const r = await sincroniza({ cola, api, leeFoto: async (k) => "B64:" + k, alSubirFoto });
  expect(subidas).toEqual([["a", "B64:idb1"]]);
  expect(avisos).toEqual([["a", "drive9"]]);
  expect(guardados).toEqual([{ id: "a", foto: "drive9" }]);
  expect(r.estado).toBe("guardado");
});

test("una foto que ya no está en el teléfono se salta", async () => {
  const cola = creaCola(storage());
  cola.pon({ tipo: "foto", lugarId: "a", fotoLocal: "nada" });
  const api = { subeFoto: async () => { throw new Error("no debía subir"); } };
  const r = await sincroniza({ cola, api, leeFoto: async () => null, alSubirFoto: async () => {} });
  expect(r).toEqual({ estado: "guardado", quedan: 0 });
});
