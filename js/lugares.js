// El modelo del ranking. Todas las funciones son puras: devuelven copias nuevas.

/** @typedef {{ id: string, posicion: number, nombre: string, pueblo: string, pidio: string,
 *   precio: number|null, nota: string, fecha: string|null, foto: string|null, fotoLocal: string|null,
 *   antes: number|null, modificado: string, borrado: boolean }} Lugar */

/** @returns {Lugar} */
export function nuevoLugar(datos = {}, ahora = new Date()) {
  return {
    id: crypto.randomUUID(),
    posicion: 1,
    nombre: "", pueblo: "", pidio: "", nota: "",
    precio: null, fecha: null, foto: null, fotoLocal: null,
    antes: null, borrado: false,
    ...datos,
    modificado: ahora.toISOString(),
  };
}

const porOrden = (a, b) => a.posicion - b.posicion || (b.modificado < a.modificado ? -1 : b.modificado > a.modificado ? 1 : 0);

/** Los que no están borrados, en orden. Empate de posición: el cambio más reciente va primero. */
export function visibles(lugares) {
  return lugares.filter((l) => !l.borrado).sort(porOrden);
}

/** Deja los visibles en 1…N. Solo cambia la hora de los que cambian de número. */
export function renumera(lugares, ahora = new Date()) {
  const nuevaPos = new Map(visibles(lugares).map((l, i) => [l.id, i + 1]));
  return lugares.map((l) => {
    const pos = nuevaPos.get(l.id);
    if (pos === undefined || pos === l.posicion) return l;
    return { ...l, posicion: pos, modificado: ahora.toISOString() };
  });
}

/** Pone una lista en orden explícito (arreglo de ids visibles) y numera 1…N. */
function ordena(lugares, ids, ahora, cambiaAntes) {
  const pos = new Map(ids.map((id, i) => [id, i + 1]));
  const iso = ahora.toISOString();
  return lugares.map((l) => {
    if (!pos.has(l.id)) return l;
    const p = pos.get(l.id);
    const antes = cambiaAntes ? l.posicion : l.antes;
    if (p === l.posicion && antes === l.antes) return l;
    return { ...l, posicion: p, antes, modificado: iso };
  });
}

/** Cambio de orden explícito: todos guardan su posición previa en `antes`. */
export function mueve(lugares, id, nuevaPosicion, ahora = new Date()) {
  const base = renumera(lugares, ahora);
  const ids = visibles(base).map((l) => l.id);
  const desde = ids.indexOf(id);
  if (desde === -1) return base;
  const hasta = Math.min(Math.max(Math.round(Number(nuevaPosicion) || 1), 1), ids.length) - 1;
  ids.splice(desde, 1);
  ids.splice(hasta, 0, id);
  return ordena(base, ids, ahora, true);
}

/** Añade un lugar en `posicion` (por defecto justo arriba del último). No toca `antes`. */
export function anade(lugares, datos, posicion, ahora = new Date()) {
  const base = renumera(lugares, ahora);
  const ids = visibles(base).map((l) => l.id);
  const n = ids.length;
  const porDefecto = Math.max(n, 1);
  const p = Math.min(Math.max(Math.round(Number(posicion ?? porDefecto) || porDefecto), 1), n + 1);
  const nuevo = nuevoLugar({ ...datos, posicion: p, antes: null, borrado: false }, ahora);
  ids.splice(p - 1, 0, nuevo.id);
  return ordena([...base, nuevo], ids, ahora, false);
}

/** Marca borrado (nunca se quita) y renumera. */
export function borra(lugares, id, ahora = new Date()) {
  const marcados = lugares.map((l) => (l.id === id ? { ...l, borrado: true, modificado: ahora.toISOString() } : l));
  return renumera(marcados, ahora);
}

/** @returns {{ tipo: "sube"|"baja"|"nuevo"|null, cuanto: number }} */
export function flecha(lugar) {
  if (lugar.antes == null) return { tipo: "nuevo", cuanto: 0 };
  const d = lugar.antes - lugar.posicion;
  if (d > 0) return { tipo: "sube", cuanto: d };
  if (d < 0) return { tipo: "baja", cuanto: -d };
  return { tipo: null, cuanto: 0 };
}
