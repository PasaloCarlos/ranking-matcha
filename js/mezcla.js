// Junta lo del teléfono con lo del Sheet: por lugar, gana el cambio más reciente.
import { renumera } from "./lugares.js";

export function mezcla(locales, remotos, ahora = new Date()) {
  const todos = new Map(locales.map((l) => [l.id, { ...l, fotoLocal: l.fotoLocal ?? null }]));
  for (const r of remotos) {
    const l = todos.get(r.id);
    if (l && l.modificado >= r.modificado) continue;
    const fotoLocal = l && l.foto === r.foto ? l.fotoLocal : null;
    todos.set(r.id, { ...r, fotoLocal });
  }
  return renumera([...todos.values()], ahora);
}
