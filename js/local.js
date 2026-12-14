// Lo que vive en el teléfono: la lista y la conexión en localStorage, las fotos en IndexedDB.

const LUGARES = "rm:lugares";
const CONEXION = "rm:conexion";

const leeJSON = (storage, clave, porDefecto) => {
  try { return JSON.parse(storage.getItem(clave)) ?? porDefecto; } catch { return porDefecto; }
};

export function creaLocal(storage) {
  return {
    lugares: () => leeJSON(storage, LUGARES, []),
    guardaLugares: (lista) => storage.setItem(LUGARES, JSON.stringify(lista)),
    conexion: () => leeJSON(storage, CONEXION, null),
    fijaConexion: (c) => storage.setItem(CONEXION, JSON.stringify(c)),
  };
}

/** Pide que el navegador no borre lo guardado cuando falte espacio. */
export function pidePersistencia() {
  try { navigator.storage?.persist?.(); } catch { /* no todos los navegadores lo tienen */ }
}

export function creaFotos() {
  let base;
  const abre = () => (base ??= new Promise((ok, falla) => {
    const pedido = indexedDB.open("ranking-matcha", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("fotos");
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falla(pedido.error);
  }));
  const tx = async (modo, haz) => {
    const db = await abre();
    return new Promise((ok, falla) => {
      const t = db.transaction("fotos", modo);
      const r = haz(t.objectStore("fotos"));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => falla(t.error);
      t.onabort = () => falla(t.error);
    });
  };
  return {
    async pon(blob) { const clave = crypto.randomUUID(); await tx("readwrite", (s) => s.put(blob, clave)); return clave; },
    async ponConClave(clave, blob) { await tx("readwrite", (s) => s.put(blob, clave)); },
    async lee(clave) { return clave ? (await tx("readonly", (s) => s.get(clave))) ?? null : null; },
  };
}
