import { creaApi, ErrorNube } from "../js/api.js";

const conexion = { url: "https://script.google.com/macros/s/AB/exec", clave: "k1" };
const responde = (cuerpo) => async () => ({ ok: true, text: async () => (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)) });

test("manda POST text/plain con la clave y la acción", async () => {
  const pedidos = [];
  const fetchFn = async (url, opciones) => { pedidos.push({ url, ...opciones }); return { ok: true, text: async () => '{"ok":true,"lugares":[{"id":"a"}]}' }; };
  const lista = await creaApi(conexion, fetchFn).lista();
  expect(lista).toEqual([{ id: "a" }]);
  expect(pedidos[0].url).toBe(conexion.url);
  expect(pedidos[0].method).toBe("POST");
  expect(pedidos[0].headers["Content-Type"]).toBe("text/plain;charset=utf-8");
  expect(JSON.parse(pedidos[0].body)).toEqual({ clave: "k1", accion: "lista" });
});

test("guardaLugar no manda fotoLocal", async () => {
  let cuerpo;
  const fetchFn = async (_u, o) => { cuerpo = JSON.parse(o.body); return { ok: true, text: async () => '{"ok":true}' }; };
  await creaApi(conexion, fetchFn).guardaLugar({ id: "a", nombre: "A", fotoLocal: "idb1" });
  expect(cuerpo).toEqual({ clave: "k1", accion: "guardar", lugar: { id: "a", nombre: "A" } });
});

test("subeFoto devuelve el id y bajaFoto el base64", async () => {
  expect(await creaApi(conexion, responde({ ok: true, fotoId: "d1" })).subeFoto("a", "QUJD")).toBe("d1");
  expect(await creaApi(conexion, responde({ ok: true, base64: "QUJD" })).bajaFoto("d1")).toBe("QUJD");
});

test("una página HTML (el login de Google) es respuesta-rara", async () => {
  const p = creaApi(conexion, responde("<!DOCTYPE html><html>Iniciar sesión</html>")).lista();
  await expect(p).rejects.toBeInstanceOf(ErrorNube);
  await expect(p).rejects.toMatchObject({ codigo: "respuesta-rara" });
});

test("clave mala lanza con código clave", async () => {
  await expect(creaApi(conexion, responde({ ok: false, error: "clave" })).lista()).rejects.toMatchObject({ codigo: "clave" });
});

test("sin red deja pasar el TypeError", async () => {
  const fetchFn = async () => { throw new TypeError("Failed to fetch"); };
  await expect(creaApi(conexion, fetchFn).lista()).rejects.toBeInstanceOf(TypeError);
});
