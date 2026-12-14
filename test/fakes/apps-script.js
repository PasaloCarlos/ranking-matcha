// Un Google de mentira, en memoria, con solo lo que usa apps-script/Code.gs.
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Sheets no guarda el apóstrofo del principio: lo usa para tratar el valor como texto.
const comoSheets = (v) => (typeof v === "string" && v.startsWith("'") ? v.slice(1) : v);
const iterador = (lista) => { let i = 0; return { hasNext: () => i < lista.length, next: () => lista[i++] }; };

export function creaEntorno({ clave = "k1" } = {}) {
  const hojas = new Map();
  const llamadas = { setTrashed: 0, removeFile: 0 };

  class Hoja {
    constructor(nombre) { this.nombre = nombre; this.filas = []; }
    getName() { return this.nombre; }
    appendRow(fila) { this.filas.push(fila.map(comoSheets)); }
    getDataRange() { return { getValues: () => this.filas.map((f) => [...f]) }; }
    getLastRow() { return this.filas.length; }
    setFrozenRows() {}
    getRange(fila, col, nf = 1, nc = 1) {
      const hoja = this;
      return {
        getSheet: () => hoja, getRow: () => fila, getColumn: () => col,
        getLastRow: () => fila + nf - 1, getLastColumn: () => col + nc - 1,
        setValues(valores) { valores.forEach((f, i) => f.forEach((v, j) => { hoja.filas[fila - 1 + i][col - 1 + j] = comoSheets(v); })); },
        setValue(v) { hoja.filas[fila - 1][col - 1] = comoSheets(v); },
      };
    }
  }
  const libro = {
    getSheetByName: (n) => hojas.get(n) ?? null,
    insertSheet: (n) => { const h = new Hoja(n); hojas.set(n, h); return h; },
  };

  let siguiente = 1;
  const archivos = new Map();
  const carpetas = [];
  const nuevaCarpeta = (nombre, padre) => {
    const c = {
      id: "carpeta" + siguiente++, nombre, padre,
      getId() { return this.id; }, getName() { return this.nombre; },
      createFolder: (n) => nuevaCarpeta(n, c),
      getFoldersByName: (n) => iterador(carpetas.filter((x) => x.padre === c && x.nombre === n)),
      createFile(blob) {
        const a = {
          id: "archivo" + siguiente++, nombre: blob.nombre, bytes: blob.bytes, carpeta: c,
          getId() { return this.id; }, getName() { return this.nombre; },
          getBlob() { return { getBytes: () => a.bytes }; },
          getParents: () => iterador([a.carpeta]),
          moveTo(destino) { a.carpeta = destino; return a; },
          setTrashed() { llamadas.setTrashed++; },
        };
        archivos.set(a.id, a);
        return a;
      },
    };
    carpetas.push(c);
    return c;
  };
  const raiz = nuevaCarpeta("Mi unidad", null);

  const entorno = {
    SpreadsheetApp: { getActiveSpreadsheet: () => libro },
    DriveApp: {
      getFoldersByName: (n) => iterador(carpetas.filter((x) => x.padre === raiz && x.nombre === n)),
      createFolder: (n) => nuevaCarpeta(n, raiz),
      getFileById: (id) => { const a = archivos.get(id); if (!a) throw new Error("No existe el archivo " + id); return a; },
      removeFile: () => { llamadas.removeFile++; },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === "CLAVE" ? clave : null) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: "JSON" },
      createTextOutput: (texto) => ({ texto, setMimeType() { return this; } }),
    },
    Utilities: {
      base64Decode: (s) => [...Buffer.from(s, "base64")],
      base64Encode: (bytes) => Buffer.from(bytes).toString("base64"),
      newBlob: (bytes, tipo, nombre) => ({ bytes, tipo, nombre }),
    },
    JSON, Date, Math, String, Number, Array, Object, Error,
  };

  const codigo = readFileSync(new URL("../../apps-script/Code.gs", import.meta.url), "utf8");
  const { doPost, onEdit } = vm.runInNewContext(codigo + "\n;({ doPost, onEdit })", entorno);
  const post = (cuerpo) => JSON.parse(doPost({ postData: { contents: JSON.stringify(cuerpo) } }).texto);

  return { post, onEdit, hojas, archivos, carpetas, llamadas, raiz };
}
