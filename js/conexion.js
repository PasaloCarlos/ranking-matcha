// El enlace que Carlos le manda: la dirección de la app + «#conectar=» + la URL del script y la clave.
// Todo va después del «#», que el navegador nunca le manda a GitHub.

const PREFIJO = "#conectar=";
const SCRIPT = "https://script.google.com/";

const aBase64url = (texto) => {
  let binario = "";
  for (const b of new TextEncoder().encode(texto)) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const deBase64url = (b64) => {
  const binario = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
};

export function enlaceDeConexion(baseApp, url, clave) {
  return baseApp + PREFIJO + aBase64url(JSON.stringify({ u: url, c: clave }));
}

/** Acepta el enlace completo, solo el hash o el enlace con espacios alrededor. @returns {{url:string, clave:string}|null} */
export function leeConexion(textoOHash) {
  const texto = String(textoOHash ?? "").trim();
  const i = texto.indexOf(PREFIJO);
  if (i === -1) return null;
  try {
    const { u, c } = JSON.parse(deBase64url(texto.slice(i + PREFIJO.length).trim()));
    if (typeof u !== "string" || !u.startsWith(SCRIPT) || typeof c !== "string" || !c) return null;
    return { url: u, clave: c };
  } catch {
    return null;
  }
}
