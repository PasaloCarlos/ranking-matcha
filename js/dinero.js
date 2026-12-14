// El dinero va siempre en centavos enteros: nada de 0.1 + 0.2.

const PRECIO = /^\d+(\.\d{1,2})?$/;

/**
 * Lee un precio escrito a mano: «100», «45.50», «$20», «20$», «1,200».
 * @param {string} texto
 * @returns {number|null} centavos; null si está vacío; NaN si no se entiende.
 */
export function parsePrecio(texto) {
  const limpio = String(texto ?? "").trim().replace(/\$/g, "").replace(/,/g, "").trim();
  if (limpio === "") return null;
  if (!PRECIO.test(limpio)) return NaN;
  const [enteros, decimales = ""] = limpio.split(".");
  return Number(enteros) * 100 + Number(decimales.padEnd(2, "0"));
}

const FORMATO = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** @param {number} cents @returns {string} «$1,234.00» */
export function formatoDinero(cents) {
  return FORMATO.format(cents / 100);
}
