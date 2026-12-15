// La pantalla: une el modelo, el teléfono y la nube. La lógica vive en los otros módulos.
import { visibles, mueve, anade, borra, flecha } from "./lugares.js";
import { parsePrecio } from "./dinero.js";
import { achicaFoto } from "./foto.js";
import { leeNota } from "./nota.js";
import { mezcla } from "./mezcla.js";
import { creaCola, sincroniza } from "./cola.js";
import { leeConexion } from "./conexion.js";
import { creaApi } from "./api.js";
import { creaLocal, creaFotos, pidePersistencia } from "./local.js";
import { gatoSVG, vasoSVG, colinasSVG } from "./dibujos.js";

const $ = (s) => document.querySelector(s);
const local = creaLocal(localStorage);
const cola = creaCola(localStorage);
const fotos = creaFotos();

let lugares = local.lugares();
let estadoNube = null; // "guardado" | "error" | null (desconocido)
let listaBajada = false; // ya se bajó la nube en esta sesión
// La URL del script con la que la nube respondió bien alguna vez. Si nunca respondió, un fallo
// de red es más probable que sea un enlace o un script mal publicado que falta de señal.
const NUBE_OK = "rm:nube-ok";

// ── Pintar ─────────────────────────────────────────────────────────────────

const escapa = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function chip(lugar) {
  const f = flecha(lugar);
  if (f.tipo === "sube") return `<span class="chip">▲${f.cuanto}</span>`;
  if (f.tipo === "baja") return `<span class="chip baja">▼${f.cuanto}</span>`;
  if (f.tipo === "nuevo") return `<span class="chip nuevo">nuevo</span>`;
  return "";
}

const imagen = (l) => (l.fotoLocal ? `<img alt="" data-foto-local="${escapa(l.fotoLocal)}">` : vasoSVG());

function itemPodio(l) {
  return `<li class="p${l.posicion === 1 ? " oro" : ""}" data-id="${escapa(l.id)}" data-pos="${l.posicion}">
    ${l.posicion === 1 ? gatoSVG() : ""}
    <button type="button" class="lugar">
      <span class="foto">${imagen(l)}</span>
      <span class="n">${l.posicion}</span>
      <span class="nom">${escapa(l.nombre)}</span>
      <span class="pue">${escapa(l.pueblo) || "&nbsp;"}</span>
      ${chip(l)}
    </button>
  </li>`;
}

function filaLista(l) {
  return `<li class="fila" data-id="${escapa(l.id)}" data-pos="${l.posicion}">
    <button type="button" class="lugar">
      <span class="n">${l.posicion}</span>
      <span class="texto"><span class="nom">${escapa(l.nombre)}</span>${l.pueblo ? `<span class="pue">${escapa(l.pueblo)}</span>` : ""}</span>
      ${chip(l)}
    </button>
  </li>`;
}

function pinta() {
  const vis = visibles(lugares);
  const n = vis.length;
  const conSotano = n >= 4;
  const podio = vis.slice(0, Math.min(3, n));
  const resto = vis.slice(3, conSotano ? n - 1 : n);

  $("#resumen").textContent = n === 0 ? "" : `${n} ${n === 1 ? "matcha probado" : "matchas probados"}${conSotano ? " · el último no cuenta 😾" : ""}`;
  // Conectada pero sin haber bajado la nube, no se invita a pegar la nota: duplicaría su ranking.
  $("#vacio").hidden = n !== 0 || (Boolean(local.conexion()) && !listaBajada);
  $("#podio").innerHTML = podio.map(itemPodio).join("");
  $("#lista").innerHTML = resto.map(filaLista).join("");

  const sotano = $("#sotano");
  sotano.hidden = !conSotano;
  if (conSotano) {
    const l = vis[n - 1];
    sotano.dataset.id = l.id;
    sotano.dataset.pos = String(l.posicion);
    sotano.innerHTML = `<button type="button" class="lugar">
      <span class="mini">${imagen(l)}</span>
      <span class="texto"><b>El sótano</b>${l.posicion} · ${escapa(l.nombre)}${l.pueblo ? ` · ${escapa(l.pueblo)}` : ""}</span>
    </button>`;
  } else {
    sotano.innerHTML = "";
  }
  cargaFotos();
  pintaEstado();
}

const urls = new Map();
async function cargaFotos() {
  for (const img of document.querySelectorAll("img[data-foto-local]")) {
    const clave = img.dataset.fotoLocal;
    if (!urls.has(clave)) {
      const blob = await fotos.lee(clave).catch(() => null);
      if (!blob) { img.outerHTML = vasoSVG(); continue; }
      urls.set(clave, URL.createObjectURL(blob));
    }
    img.src = urls.get(clave);
  }
}

function pintaEstado() {
  const conexion = local.conexion();
  const pendientes = cola.cuantos();
  let texto, tipo;
  if (!conexion) { texto = "Sin conectar: tu ranking solo está en este teléfono"; tipo = "sin-conectar"; }
  else if (estadoNube === "error") { texto = "No se pudo conectar con la nube"; tipo = "error"; }
  else if (pendientes > 0) { texto = pendientes === 1 ? "1 cambio sin subir" : `${pendientes} cambios sin subir`; tipo = "pendiente"; }
  else if (estadoNube === "guardado") { texto = "Guardado ✓"; tipo = "guardado"; }
  else { texto = "Buscando la nube…"; tipo = "buscando"; }
  const estado = $("#estado");
  estado.textContent = texto;
  estado.dataset.tipo = tipo;
  $("#conectar-abrir").hidden = !(tipo === "sin-conectar" || tipo === "error" || tipo === "buscando");
}

// ── Cambios ────────────────────────────────────────────────────────────────

/** Guarda una lista nueva: lo que cambió va a la cola y se sube en un ratito. */
export function aplica(nuevos) {
  const antes = new Set(lugares);
  lugares = nuevos;
  local.guardaLugares(lugares);
  for (const l of lugares) if (!antes.has(l)) cola.pon({ tipo: "lugar", lugar: l });
  pinta();
  programaSincronizar();
}

let temporizador;
function programaSincronizar(ms = 1000) {
  clearTimeout(temporizador);
  temporizador = setTimeout(sincronizar, ms);
}

// ── Nube ───────────────────────────────────────────────────────────────────

let sincronizando = null;
let otraVez = false;

async function sincronizar() {
  if (sincronizando) { otraVez = true; return sincronizando; }
  sincronizando = (async () => {
    do {
      otraVez = false;
      await unaVuelta();
    } while (otraVez);
  })();
  try { await sincronizando; } finally { sincronizando = null; }
}

async function unaVuelta() {
  const conexion = local.conexion();
  if (!conexion) { pintaEstado(); return; }
  const api = creaApi(conexion);
  try {
    const remotos = await api.lista();
    const porId = new Map(remotos.map((r) => [r.id, r]));
    lugares = mezcla(local.lugares(), remotos);
    local.guardaLugares(lugares);
    localStorage.setItem(NUBE_OK, conexion.url);
    listaBajada = true;
    const enCola = new Map(cola.todos().filter((c) => c.tipo === "lugar").map((c) => [c.lugar.id, c.lugar]));
    for (const l of lugares) {
      const r = porId.get(l.id);
      const encolado = enCola.get(l.id);
      // También se re-encola si lo que espera en la cola es una versión vieja: no debe pisar la nube.
      if (!r || r.modificado !== l.modificado || (encolado && encolado.modificado !== l.modificado)) cola.pon({ tipo: "lugar", lugar: l });
    }
    pinta();
  } catch (e) {
    const nuncaRespondio = localStorage.getItem(NUBE_OK) !== conexion.url;
    if (!(e instanceof TypeError) || nuncaRespondio) estadoNube = "error";
    pintaEstado();
    return;
  }
  const r = await sincroniza({ cola, api, leeFoto, alSubirFoto });
  estadoNube = r.estado === "error" ? "error" : r.estado === "guardado" ? "guardado" : estadoNube === "error" ? null : estadoNube;
  pintaEstado();
  if (r.estado !== "error") await bajaFotosQueFaltan(api);
}

/** Un teléfono nuevo (o uno al que iOS le borró los datos) baja las fotos de la nube, una a la vez. */
async function bajaFotosQueFaltan(api) {
  for (const l of visibles(local.lugares())) {
    if (!l.foto) continue;
    if (l.fotoLocal && (await fotos.lee(l.fotoLocal).catch(() => null))) continue;
    let base64;
    try { base64 = await api.bajaFoto(l.foto); } catch { continue; } // se reintenta en la próxima vuelta
    if (!base64) continue;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const clave = l.fotoLocal ?? crypto.randomUUID();
    await fotos.ponConClave(clave, new Blob([bytes], { type: "image/jpeg" }));
    urls.delete(clave);
    // fotoLocal es solo del teléfono: no cambia «modificado» ni va a la cola.
    lugares = local.lugares().map((x) => (x.id === l.id && x.foto === l.foto ? { ...x, fotoLocal: clave } : x));
    local.guardaLugares(lugares);
    pinta();
  }
}

async function leeFoto(clave) {
  const blob = await fotos.lee(clave);
  if (!blob) return null;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

async function alSubirFoto(lugarId, fotoId) {
  lugares = local.lugares().map((l) => (l.id === lugarId ? { ...l, foto: fotoId, modificado: new Date().toISOString() } : l));
  local.guardaLugares(lugares);
  const l = lugares.find((x) => x.id === lugarId);
  if (l) cola.pon({ tipo: "lugar", lugar: l });
}

// ── Conectar ───────────────────────────────────────────────────────────────

function conecta(conexion) {
  local.fijaConexion(conexion);
  estadoNube = null;
  $("#conectar").hidden = true;
  pintaEstado();
  sincronizar();
}

function conectaDesdeLaDireccion() {
  const conexion = leeConexion(location.hash);
  if (!conexion) return;
  history.replaceState(null, "", location.pathname + location.search);
  conecta(conexion);
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  avisa(instalada
    ? "Listo: tu ranking ya se guarda en la nube."
    : "Listo: tu ranking ya se guarda en la nube. Ahora ponla en tu pantalla de inicio: Compartir → Añadir a pantalla de inicio.");
}

function avisa(texto) {
  const aviso = $("#aviso");
  aviso.textContent = texto;
  aviso.hidden = false;
}

$("#conectar-abrir").addEventListener("click", () => {
  $("#conectar").hidden = false;
  $("#conectar-error").textContent = "";
  $("#enlace").focus();
});
$("#conectar-cancelar").addEventListener("click", () => { $("#conectar").hidden = true; });
$("#conectar-ok").addEventListener("click", () => {
  const conexion = leeConexion($("#enlace").value);
  if (!conexion) {
    $("#conectar-error").textContent = "Ese enlace no sirve. Pídele a Carlos que te lo mande otra vez.";
    return;
  }
  $("#enlace").value = "";
  conecta(conexion);
});

// ── Arrastrar ──────────────────────────────────────────────────────────────
// Mantener apretado 350 ms y mover. Si el dedo se mueve antes, es scroll y no se arrastra.

const ESPERA = 350;
const TOLERANCIA = 8;
let arrastre = null;
let ignorarClic = false;

function itemDe(el) { return el?.closest?.("[data-id][data-pos]"); }

document.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const item = itemDe(e.target);
  if (!item || !e.target.closest(".lugar")) return;
  const inicio = { x: e.clientX, y: e.clientY };
  const pendiente = {
    item, inicio, id: e.pointerId,
    temporizador: setTimeout(() => empiezaArrastre(pendiente, e.pointerId), ESPERA),
  };
  arrastre = { pendiente };
});

function empiezaArrastre(pendiente) {
  if (!arrastre || arrastre.pendiente !== pendiente) return;
  const { item } = pendiente;
  const lugar = lugares.find((l) => l.id === item.dataset.id);
  if (!lugar) { arrastre = null; return; }
  arrastre = { activo: true, item, id: item.dataset.id, destino: null };
  item.classList.add("arrastrando");
  document.body.classList.add("en-arrastre");
  const fantasma = $("#fantasma");
  fantasma.textContent = lugar.nombre;
  fantasma.style.left = pendiente.inicio.x + "px";
  fantasma.style.top = pendiente.inicio.y + "px";
  fantasma.hidden = false;
  navigator.vibrate?.(15);
}

document.addEventListener("pointermove", (e) => {
  if (!arrastre) return;
  if (arrastre.pendiente) {
    const { inicio } = arrastre.pendiente;
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > TOLERANCIA) cancelaPendiente();
    return;
  }
  e.preventDefault();
  const fantasma = $("#fantasma");
  fantasma.style.left = e.clientX + "px";
  fantasma.style.top = e.clientY + "px";
  const debajo = itemDe(document.elementFromPoint(e.clientX, e.clientY));
  if (arrastre.destino && arrastre.destino !== debajo) arrastre.destino.classList.remove("destino");
  arrastre.destino = debajo && debajo !== arrastre.item ? debajo : null;
  arrastre.destino?.classList.add("destino");
});

// En iPhone, una vez arrastrando, el dedo no debe mover la página.
document.addEventListener("touchmove", (e) => { if (arrastre?.activo) e.preventDefault(); }, { passive: false });

function cancelaPendiente() {
  if (arrastre?.pendiente) clearTimeout(arrastre.pendiente.temporizador);
  arrastre = null;
}

function terminaArrastre(soltar) {
  if (!arrastre) return;
  if (arrastre.pendiente) { cancelaPendiente(); return; }
  const { item, id, destino } = arrastre;
  item.classList.remove("arrastrando");
  destino?.classList.remove("destino");
  document.body.classList.remove("en-arrastre");
  $("#fantasma").hidden = true;
  arrastre = null;
  ignorarClic = true;
  setTimeout(() => { ignorarClic = false; }, 0);
  if (soltar && destino) aplica(mueve(lugares, id, Number(destino.dataset.pos)));
}

document.addEventListener("pointerup", () => terminaArrastre(true));
document.addEventListener("pointercancel", () => terminaArrastre(false));
document.addEventListener("contextmenu", (e) => { if (itemDe(e.target)) e.preventDefault(); });
document.addEventListener("click", (e) => {
  if (ignorarClic) { e.preventDefault(); e.stopPropagation(); }
}, true);

// ── La ficha ───────────────────────────────────────────────────────────────

const dialogo = $("#ficha");
let enFicha = null; // { id: string|null, fotoNueva: string|null }
const campo = (n) => $("#f-" + n);
const precioEnTexto = (c) => (c == null ? "" : (c / 100).toFixed(2));

async function muestraFotoEnFicha(clave) {
  const vista = dialogo.querySelector(".vista-foto");
  const blob = clave ? await fotos.lee(clave).catch(() => null) : null;
  if (blob) {
    vista.innerHTML = `<img alt="Foto del vaso">`;
    vista.querySelector("img").src = URL.createObjectURL(blob);
  } else {
    vista.innerHTML = vasoSVG();
  }
}

function abreFicha(id) {
  const vis = visibles(lugares);
  const l = id ? lugares.find((x) => x.id === id) : null;
  enFicha = { id: l?.id ?? null, fotoNueva: null };
  $("#ficha-titulo").textContent = l ? "El lugar" : "Un lugar nuevo";
  campo("nombre").value = l?.nombre ?? "";
  campo("pueblo").value = l?.pueblo ?? "";
  campo("pidio").value = l?.pidio ?? "";
  campo("precio").value = precioEnTexto(l?.precio);
  campo("precio").removeAttribute("aria-invalid");
  campo("nota").value = l?.nota ?? "";
  campo("fecha").value = l?.fecha ?? "";
  campo("posicion").value = String(l ? l.posicion : Math.max(vis.length, 1));
  campo("posicion").max = String(l ? vis.length : vis.length + 1);
  enFicha.cuantos = vis.length;
  pintaAyudaPosicion();
  $("#ficha-error").textContent = "";
  $("#f-borrar").hidden = !l;
  $("#f-confirmar").hidden = true;
  muestraFotoEnFicha(l?.fotoLocal);
  dialogo.showModal();
  dialogo.scrollTop = 0;
}

/** Debajo de «Posición»: del 1 al N, y aviso si el número se sale de ahí (no hay huecos en el ranking). */
function pintaAyudaPosicion() {
  if (!enFicha) return;
  const max = Number(campo("posicion").max);
  const texto = campo("posicion").value.trim();
  const n = Math.round(Number(texto));
  const ayuda = $("#f-posicion-ayuda");
  let mensaje = `Del 1 al ${max}`;
  let aviso = false;
  if (texto !== "" && Number.isFinite(n) && n > max) { mensaje = `Hay ${enFicha.cuantos} lugares: va a quedar de último, en el ${max}`; aviso = true; }
  else if (texto !== "" && Number.isFinite(n) && n < 1) { mensaje = "Va a quedar de primero"; aviso = true; }
  ayuda.textContent = mensaje;
  ayuda.toggleAttribute("data-aviso", aviso);
}

function cierraFicha() {
  enFicha = null;
  dialogo.close();
}

async function guardaFicha() {
  if (enFicha?.procesando && !(await enFicha.procesando)) return; // la foto falló: el error ya está en la ficha
  if (!enFicha) return;
  const error = $("#ficha-error");
  const nombre = campo("nombre").value.trim();
  if (!nombre) { error.textContent = "Ponle nombre al lugar."; campo("nombre").focus(); return; }
  const precio = parsePrecio(campo("precio").value);
  if (Number.isNaN(precio)) {
    campo("precio").setAttribute("aria-invalid", "true");
    error.textContent = "Ese precio no se entiende. Escríbelo así: 6.50";
    campo("precio").focus();
    return;
  }
  campo("precio").removeAttribute("aria-invalid");
  const datos = {
    nombre, precio,
    pueblo: campo("pueblo").value.trim(),
    pidio: campo("pidio").value.trim(),
    nota: campo("nota").value.trim(),
    fecha: campo("fecha").value || null,
  };
  const { id, fotoNueva } = enFicha;
  if (fotoNueva) datos.fotoLocal = fotoNueva;
  const posicion = Math.round(Number(campo("posicion").value));
  let nuevos, lugarId = id;
  if (!id) {
    const antes = new Set(lugares.map((l) => l.id));
    nuevos = anade(lugares, datos, posicion || undefined);
    lugarId = nuevos.find((l) => !antes.has(l.id)).id;
  } else {
    const l = lugares.find((x) => x.id === id);
    const cambio = Object.keys(datos).some((k) => datos[k] !== l[k]);
    nuevos = cambio ? lugares.map((x) => (x.id === id ? { ...x, ...datos, modificado: new Date().toISOString() } : x)) : lugares;
    if (posicion && posicion !== l.posicion) nuevos = mueve(nuevos, id, posicion);
  }
  cierraFicha();
  if (nuevos !== lugares) aplica(nuevos);
  if (fotoNueva) { cola.pon({ tipo: "foto", lugarId, fotoLocal: fotoNueva }); pintaEstado(); programaSincronizar(); }
}

$("#f-guardar").addEventListener("click", guardaFicha);
campo("posicion").addEventListener("input", pintaAyudaPosicion);
$("#f-cancelar").addEventListener("click", cierraFicha);
dialogo.addEventListener("cancel", () => { enFicha = null; });
$("#f-foto-boton").addEventListener("click", () => campo("foto").click());
campo("foto").addEventListener("change", async () => {
  const archivo = campo("foto").files[0];
  campo("foto").value = "";
  if (!archivo || !enFicha) return;
  const ficha = enFicha;
  dialogo.dataset.foto = "procesando";
  ficha.procesando = (async () => {
    try {
      const clave = await fotos.pon(await achicaFoto(archivo));
      if (enFicha !== ficha) return true;
      ficha.fotoNueva = clave;
      await muestraFotoEnFicha(clave);
      $("#ficha-error").textContent = "";
      return true;
    } catch {
      $("#ficha-error").textContent = "No se pudo leer esa foto. Prueba con otra.";
      return false;
    } finally {
      ficha.procesando = null;
      delete dialogo.dataset.foto;
    }
  })();
});
$("#f-borrar").addEventListener("click", () => { $("#f-borrar").hidden = true; $("#f-confirmar").hidden = false; $("#f-no").focus(); });
$("#f-no").addEventListener("click", () => { $("#f-confirmar").hidden = true; $("#f-borrar").hidden = false; });
$("#f-si").addEventListener("click", () => {
  const { id } = enFicha;
  cierraFicha();
  aplica(borra(lugares, id));
});

document.addEventListener("click", (e) => {
  const boton = e.target.closest?.(".lugar");
  const item = boton && itemDe(boton);
  if (item) abreFicha(item.dataset.id);
});
$("#anadir").addEventListener("click", () => abreFicha(null));

// ── Pegar la lista de Notas ────────────────────────────────────────────────

const pegar = $("#pegar");
let leidos = [];

function abrePegar() {
  $("#menu-opciones").hidden = true;
  $("#menu-boton").setAttribute("aria-expanded", "false");
  $("#pegar-reemplaza").hidden = visibles(lugares).length === 0;
  limpiaPegar();
  pegar.hidden = false;
  $("#nota").focus();
}

function limpiaPegar() {
  leidos = [];
  $("#nota").value = "";
  pintaPrevia();
}

function pintaPrevia() {
  const texto = $("#nota").value;
  leidos = leeNota(texto);
  pegar.querySelector(".error").textContent = texto.trim() && leidos.length === 0
    ? "No encontré una lista numerada. Copia la nota completa y pégala otra vez." : "";
  pegar.querySelector(".previa").hidden = leidos.length === 0;
  pegar.querySelector(".vista").innerHTML = leidos
    .map((l, i) => `<li>${i + 1}. ${escapa(l.nombre)}${l.pueblo ? ` · ${escapa(l.pueblo)}` : ""}</li>`).join("");
  $("#pegar-guardar").hidden = leidos.length === 0;
}

function guardaLista() {
  if (leidos.length === 0) return;
  let nuevos = lugares;
  for (const l of visibles(nuevos)) nuevos = borra(nuevos, l.id);
  leidos.forEach((l, i) => { nuevos = anade(nuevos, l, i + 1); });
  pegar.hidden = true;
  limpiaPegar();
  aplica(nuevos);
}

$("#pegar-abrir").addEventListener("click", abrePegar);
$("#menu-pegar").addEventListener("click", abrePegar);
$("#nota").addEventListener("input", pintaPrevia);
$("#pegar-otra").addEventListener("click", () => { limpiaPegar(); $("#nota").focus(); });
$("#pegar-cancelar").addEventListener("click", () => { pegar.hidden = true; limpiaPegar(); });
$("#pegar-guardar").addEventListener("click", guardaLista);
$("#menu-boton").addEventListener("click", () => {
  const abierto = $("#menu-opciones").hidden;
  $("#menu-opciones").hidden = !abierto;
  $("#menu-boton").setAttribute("aria-expanded", String(abierto));
});

// ── Arranque ───────────────────────────────────────────────────────────────

$("#colinas").innerHTML = colinasSVG();
pidePersistencia();
pinta();
conectaDesdeLaDireccion();
addEventListener("hashchange", conectaDesdeLaDireccion);
addEventListener("online", () => sincronizar());
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sincronizar(); });
sincronizar();

