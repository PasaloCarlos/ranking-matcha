// Los cambios que faltan por subir a la nube. Vive en el teléfono y sobrevive a cerrar la app.

const CLAVE = "rm:cola";

export function creaCola(storage) {
  const lee = () => { try { return JSON.parse(storage.getItem(CLAVE)) ?? []; } catch { return []; } };
  const escribe = (cambios) => storage.setItem(CLAVE, JSON.stringify(cambios));
  return {
    todos: () => lee(),
    cuantos: () => lee().length,
    pon(cambio) {
      const cambios = lee();
      const nuevo = { id: crypto.randomUUID(), ...cambio };
      const i = cambio.tipo === "lugar" ? cambios.findIndex((c) => c.tipo === "lugar" && c.lugar.id === cambio.lugar.id) : -1;
      if (i === -1) cambios.push(nuevo); else cambios[i] = nuevo;
      escribe(cambios);
    },
    quita(idCambio) { escribe(lee().filter((c) => c.id !== idCambio)); },
  };
}

/**
 * Sube la cola en orden. Cada cambio se quita solo después de que la nube lo confirma.
 * @returns {Promise<{ estado: "guardado"|"pendiente"|"error", quedan: number }>}
 */
export async function sincroniza({ cola, api, leeFoto, alSubirFoto }) {
  for (let cambio = cola.todos()[0]; cambio; cambio = cola.todos()[0]) {
    try {
      if (cambio.tipo === "lugar") {
        await api.guardaLugar(cambio.lugar);
      } else if (cambio.tipo === "foto") {
        const base64 = await leeFoto(cambio.fotoLocal);
        if (base64) {
          const fotoId = await api.subeFoto(cambio.lugarId, base64);
          await alSubirFoto(cambio.lugarId, fotoId);
        }
      }
      cola.quita(cambio.id);
    } catch (e) {
      return { estado: e instanceof TypeError ? "pendiente" : "error", quedan: cola.cuantos() };
    }
  }
  return { estado: "guardado", quedan: 0 };
}
