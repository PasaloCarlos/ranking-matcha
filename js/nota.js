// Lee la lista que ella copia de Notas: «1. Nombre, Pueblo» por línea.

const LINEA = /^\s*\d+\s*[.)]\s*(.+)$/;
const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;

/** @returns {{ nombre: string, pueblo: string }[]} */
export function leeNota(texto) {
  const lugares = [];
  for (const linea of String(texto ?? "").split(/\r?\n/)) {
    const m = LINEA.exec(linea);
    if (!m) continue;
    const limpio = m[1].replace(EMOJI, "").replace(/\s+/g, " ").trim();
    if (!limpio) continue;
    const coma = limpio.lastIndexOf(",");
    const nombre = (coma === -1 ? limpio : limpio.slice(0, coma)).trim();
    const pueblo = coma === -1 ? "" : limpio.slice(coma + 1).trim();
    if (nombre) lugares.push({ nombre, pueblo });
  }
  return lugares;
}
