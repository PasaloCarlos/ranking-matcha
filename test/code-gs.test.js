import { creaEntorno } from "./fakes/apps-script.js";

const COLUMNAS = ["id", "posicion", "nombre", "pueblo", "pidio", "precio", "nota", "fecha", "foto", "antes", "modificado", "borrado"];
const lugar = (cambios = {}) => ({
  id: "a1", posicion: 1, nombre: "Café Ejemplo", pueblo: "Caguas", pidio: "", precio: 650, nota: "",
  fecha: "2026-12-01", foto: null, antes: null, modificado: "2026-12-01T10:00:00.000Z", borrado: false, ...cambios,
});

test("sin la clave correcta no hace nada", () => {
  const g = creaEntorno();
  expect(g.post({ accion: "guardar", lugar: lugar() })).toEqual({ ok: false, error: "clave" });
  expect(g.post({ clave: "otra", accion: "lista" })).toEqual({ ok: false, error: "clave" });
  expect(g.hojas.size).toBe(0);
});

test("sin CLAVE configurada rechaza todo", () => {
  const g = creaEntorno({ clave: null });
  expect(g.post({ clave: "", accion: "lista" })).toEqual({ ok: false, error: "clave" });
  expect(g.post({ accion: "lista" })).toEqual({ ok: false, error: "clave" });
});

test("crea las hojas con su encabezado", () => {
  const g = creaEntorno();
  expect(g.post({ clave: "k1", accion: "lista" })).toEqual({ ok: true, lugares: [] });
  expect(g.hojas.get("Lugares").filas[0]).toEqual(COLUMNAS);
  expect(g.hojas.get("Historial").filas[0]).toEqual(["hora", "id", "cambio"]);
});

test("guardar el mismo id dos veces actualiza una fila y anota dos en el historial", () => {
  const g = creaEntorno();
  expect(g.post({ clave: "k1", accion: "guardar", lugar: lugar() })).toEqual({ ok: true });
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ nombre: "Otro nombre", modificado: "2026-12-02T10:00:00.000Z" }) });
  expect(g.hojas.get("Lugares").filas).toHaveLength(2);
  const historial = g.hojas.get("Historial").filas.slice(1);
  expect(historial).toHaveLength(2);
  expect(historial[1][1]).toBe("a1");
  expect(JSON.parse(historial[1][2]).nombre).toBe("Otro nombre");
});

test("lista devuelve los lugares con sus tipos, borrados incluidos", () => {
  const g = creaEntorno();
  g.post({ clave: "k1", accion: "guardar", lugar: lugar() });
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ id: "b2", posicion: 2, precio: null, borrado: true, antes: 3, nombre: "=SUM(1)" }) });
  const { lugares } = g.post({ clave: "k1", accion: "lista" });
  expect(lugares).toEqual([lugar(), lugar({ id: "b2", posicion: 2, precio: null, borrado: true, antes: 3, nombre: "=SUM(1)" })]);
});

test("lee bien lo que Sheets convirtió a número, fecha o booleano", () => {
  const g = creaEntorno();
  g.post({ clave: "k1", accion: "lista" });
  g.hojas.get("Lugares").filas.push(["c3", "4", "Raro", "", "", "", "", new Date("2026-11-30T12:00:00Z"), "", "", new Date("2026-12-01T10:00:00.000Z"), "TRUE"]);
  const [l] = g.post({ clave: "k1", accion: "lista" }).lugares;
  expect(l).toMatchObject({ posicion: 4, precio: null, fecha: "2026-11-30", foto: null, antes: null, modificado: "2026-12-01T10:00:00.000Z", borrado: true });
});

test("subirFoto la guarda en la carpeta y devuelve su id; bajarFoto la devuelve", () => {
  const g = creaEntorno();
  const { ok, fotoId } = g.post({ clave: "k1", accion: "subirFoto", lugarId: "a1", base64: "QUJD" });
  expect(ok).toBe(true);
  const archivo = g.archivos.get(fotoId);
  expect(archivo.carpeta.nombre).toBe("Ranking de matcha — fotos");
  expect(g.post({ clave: "k1", accion: "bajarFoto", fotoId })).toEqual({ ok: true, base64: "QUJD" });
  g.post({ clave: "k1", accion: "subirFoto", lugarId: "b2", base64: "REVG" });
  expect(g.carpetas.filter((c) => c.nombre === "Ranking de matcha — fotos")).toHaveLength(1);
});

test("al cambiar la foto de un lugar, la vieja se mueve a «anteriores» y nada se bota", () => {
  const g = creaEntorno();
  const vieja = g.post({ clave: "k1", accion: "subirFoto", lugarId: "a1", base64: "QUJD" }).fotoId;
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ foto: vieja }) });
  const nueva = g.post({ clave: "k1", accion: "subirFoto", lugarId: "a1", base64: "REVG" }).fotoId;
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ foto: nueva, modificado: "2026-12-02T10:00:00.000Z" }) });
  expect(g.archivos.get(vieja).carpeta.nombre).toBe("anteriores");
  expect(g.archivos.get(vieja).carpeta.padre.nombre).toBe("Ranking de matcha — fotos");
  expect(g.archivos.get(nueva).carpeta.nombre).toBe("Ranking de matcha — fotos");
  expect(g.llamadas).toEqual({ setTrashed: 0, removeFile: 0 });
});

test("la foto de un lugar borrado se mueve a «anteriores»", () => {
  const g = creaEntorno();
  const foto = g.post({ clave: "k1", accion: "subirFoto", lugarId: "a1", base64: "QUJD" }).fotoId;
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ foto }) });
  g.post({ clave: "k1", accion: "guardar", lugar: lugar({ foto, borrado: true, modificado: "2026-12-02T10:00:00.000Z" }) });
  expect(g.archivos.get(foto).carpeta.nombre).toBe("anteriores");
  expect(g.post({ clave: "k1", accion: "bajarFoto", fotoId: foto }).ok).toBe(true);
});

test("bajarFoto no entrega archivos de fuera de la carpeta del ranking", () => {
  const g = creaEntorno();
  const ajeno = g.raiz.createFile({ bytes: [1, 2, 3], nombre: "privado.pdf" });
  expect(g.post({ clave: "k1", accion: "bajarFoto", fotoId: ajeno.getId() }).ok).toBe(false);
});

test("onEdit le pone la hora a la fila que Carlos editó a mano", () => {
  const g = creaEntorno();
  g.post({ clave: "k1", accion: "guardar", lugar: lugar() });
  const hoja = g.hojas.get("Lugares");
  g.onEdit({ range: hoja.getRange(2, 3) });
  expect(hoja.filas[1][10] > "2026-12-01T10:00:00.000Z").toBe(true);
  expect(hoja.filas[1][10]).toMatch(/^\d{4}-\d\d-\d\dT/);
});

test("onEdit no toca el encabezado, la columna modificado ni otras hojas", () => {
  const g = creaEntorno();
  g.post({ clave: "k1", accion: "guardar", lugar: lugar() });
  const hoja = g.hojas.get("Lugares");
  g.onEdit({ range: hoja.getRange(1, 3) });
  g.onEdit({ range: hoja.getRange(2, 11) });
  g.onEdit({ range: g.hojas.get("Historial").getRange(2, 1) });
  expect(hoja.filas[0][10]).toBe("modificado");
  expect(hoja.filas[1][10]).toBe("2026-12-01T10:00:00.000Z");
});

test("una acción desconocida o un lugar sin id se rechaza", () => {
  const g = creaEntorno();
  expect(g.post({ clave: "k1", accion: "borrarTodo" }).ok).toBe(false);
  expect(g.post({ clave: "k1", accion: "guardar", lugar: { nombre: "sin id" } }).ok).toBe(false);
});
