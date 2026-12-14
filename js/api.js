// Habla con el Apps Script. POST text/plain para que el navegador no haga la petición previa de CORS.

export class ErrorNube extends Error {
  constructor(codigo) {
    super(`La nube respondió mal: ${codigo}`);
    this.name = "ErrorNube";
    this.codigo = codigo;
  }
}

export function creaApi({ url, clave }, fetchFn = (...a) => fetch(...a)) {
  async function pide(accion, datos = {}) {
    const respuesta = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ clave, accion, ...datos }),
    });
    let cuerpo;
    try { cuerpo = JSON.parse(await respuesta.text()); } catch { throw new ErrorNube("respuesta-rara"); }
    if (!cuerpo || typeof cuerpo !== "object") throw new ErrorNube("respuesta-rara");
    if (!cuerpo.ok) throw new ErrorNube(cuerpo.error || "desconocido");
    return cuerpo;
  }
  return {
    lista: async () => (await pide("lista")).lugares ?? [],
    guardaLugar: async ({ fotoLocal, ...lugar }) => { await pide("guardar", { lugar }); },
    subeFoto: async (lugarId, base64) => (await pide("subirFoto", { lugarId, base64 })).fotoId,
    bajaFoto: async (fotoId) => (await pide("bajarFoto", { fotoId })).base64,
  };
}
