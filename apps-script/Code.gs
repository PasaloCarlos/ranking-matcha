/**
 * Ranking de matcha: la nube detrás de la app.
 *
 * Este archivo vive DENTRO de un Google Sheet de Carlos (Extensiones → Apps Script),
 * no en GitHub. La app le habla para guardar cada lugar y cada foto.
 *
 * Instalación completa en el README del repo. En corto:
 *   1. Pega este archivo en el editor de Apps Script del Sheet.
 *   2. Configuración del proyecto → Propiedades del script → añade CLAVE con una clave larga.
 *   3. Implementar → Nueva implementación → Aplicación web.
 *      Ejecutar como: Yo.   Quién tiene acceso: Cualquier usuario.
 *   4. Autoriza el acceso a Sheets y a Drive cuando lo pida.
 *   5. Copia la URL (termina en /exec) y arma el enlace con scripts/enlace.mjs.
 *
 * Pestaña Lugares: una fila por lugar. Si la editas a mano, onEdit le pone la hora en
 * «modificado» para que el teléfono no te pise el cambio.
 * Pestaña Historial: cada cambio que llega, con la hora. Solo crece; sirve para deshacer a mano.
 * Fotos: carpeta «Ranking de matcha — fotos» en tu Drive. Nunca se bota nada: una foto
 * reemplazada, o la de un lugar borrado, se mueve a la subcarpeta «anteriores».
 */

var HOJA = 'Lugares';
var HISTORIAL = 'Historial';
var CARPETA = 'Ranking de matcha — fotos';
var ANTERIORES = 'anteriores';
var COLUMNAS = ['id', 'posicion', 'nombre', 'pueblo', 'pidio', 'precio', 'nota', 'fecha', 'foto', 'antes', 'modificado', 'borrado'];
var ENCABEZADO_HISTORIAL = ['hora', 'id', 'cambio'];
var COL_MODIFICADO = COLUMNAS.indexOf('modificado') + 1;   // base 1, como Sheets
var MAX_TEXTO = 500;

function doPost(e) {
  var cuerpo;
  try {
    cuerpo = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return responder({ ok: false, error: 'pedido ilegible' });
  }

  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
  if (!clave || cuerpo.clave !== clave) return responder({ ok: false, error: 'clave' });

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return responder({ ok: false, error: 'ocupado' });
  }
  try {
    obtenerHoja(HOJA, COLUMNAS);
    obtenerHoja(HISTORIAL, ENCABEZADO_HISTORIAL);
    if (cuerpo.accion === 'lista') return responder({ ok: true, lugares: leerLugares() });
    if (cuerpo.accion === 'guardar') return responder(guardar(cuerpo.lugar));
    if (cuerpo.accion === 'subirFoto') return responder(subirFoto(cuerpo));
    if (cuerpo.accion === 'bajarFoto') return responder(bajarFoto(cuerpo.fotoId));
    return responder({ ok: false, error: 'acción desconocida' });
  } catch (err) {
    return responder({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

/** Carlos editó la hoja a mano: esa fila es ahora el cambio más reciente. */
function onEdit(e) {
  var rango = e && e.range;
  if (!rango || rango.getSheet().getName() !== HOJA) return;
  var soloModificado = rango.getColumn() === COL_MODIFICADO && rango.getLastColumn() === COL_MODIFICADO;
  if (soloModificado) return;
  var hoja = rango.getSheet();
  var ahora = new Date().toISOString();
  for (var fila = Math.max(2, rango.getRow()); fila <= rango.getLastRow(); fila++) {
    hoja.getRange(fila, COL_MODIFICADO).setValue("'" + ahora);
  }
}

// --- lugares ------------------------------------------------------------------

function guardar(lugar) {
  if (!lugar || typeof lugar.id !== 'string' || !lugar.id) return { ok: false, error: 'falta el id' };
  var hoja = obtenerHoja(HOJA, COLUMNAS);
  var filas = hoja.getDataRange().getValues();
  var fila = -1;
  for (var i = 1; i < filas.length; i++) {
    if (String(filas[i][0]) === lugar.id) { fila = i; break; }
  }

  if (fila > 0) {
    var anterior = filaALugar(filas[fila]);
    var fotoVieja = anterior.foto;
    if (fotoVieja && (fotoVieja !== (lugar.foto || null) || (lugar.borrado === true && !anterior.borrado))) {
      moverAAnteriores(fotoVieja);
    }
    hoja.getRange(fila + 1, 1, 1, COLUMNAS.length).setValues([lugarAFila(lugar)]);
  } else {
    hoja.appendRow(lugarAFila(lugar));
  }

  obtenerHoja(HISTORIAL, ENCABEZADO_HISTORIAL).appendRow([new Date(), lugar.id, JSON.stringify(lugar)]);
  return { ok: true };
}

function leerLugares() {
  var filas = obtenerHoja(HOJA, COLUMNAS).getDataRange().getValues();
  var out = [];
  for (var i = 1; i < filas.length; i++) {
    if (String(filas[i][0] || '').trim()) out.push(filaALugar(filas[i]));
  }
  return out;
}

function lugarAFila(l) {
  return [
    texto(l.id, 80),
    numero(l.posicion) || 1,
    texto(l.nombre, MAX_TEXTO),
    texto(l.pueblo, MAX_TEXTO),
    texto(l.pidio, MAX_TEXTO),
    numero(l.precio) === null ? '' : numero(l.precio),
    texto(l.nota, 2000),
    texto(l.fecha, 10),
    texto(l.foto, 200),
    numero(l.antes) === null ? '' : numero(l.antes),
    texto(l.modificado, 40),
    l.borrado === true
  ];
}

function filaALugar(f) {
  return {
    id: String(f[0]),
    posicion: numero(f[1]) || 1,
    nombre: String(f[2] || ''),
    pueblo: String(f[3] || ''),
    pidio: String(f[4] || ''),
    precio: numero(f[5]),
    nota: String(f[6] || ''),
    fecha: f[7] instanceof Date ? f[7].toISOString().slice(0, 10) : (String(f[7] || '') || null),
    foto: String(f[8] || '') || null,
    antes: numero(f[9]),
    modificado: f[10] instanceof Date ? f[10].toISOString() : String(f[10] || ''),
    borrado: f[11] === true || String(f[11]).toUpperCase() === 'TRUE'
  };
}

// --- fotos --------------------------------------------------------------------

function subirFoto(cuerpo) {
  if (!cuerpo.base64) return { ok: false, error: 'falta la foto' };
  var bytes = Utilities.base64Decode(String(cuerpo.base64));
  var nombre = texto(cuerpo.lugarId, 80) + '-' + new Date().getTime() + '.jpg';
  var archivo = carpetaFotos().createFile(Utilities.newBlob(bytes, 'image/jpeg', nombre));
  return { ok: true, fotoId: archivo.getId() };
}

/** Solo entrega fotos del ranking, nunca otro archivo del Drive de Carlos. */
function bajarFoto(fotoId) {
  var archivo;
  try {
    archivo = DriveApp.getFileById(String(fotoId || ''));
  } catch (err) {
    return { ok: false, error: 'no existe' };
  }
  var principal = carpetaFotos();
  var permitidas = [principal.getId(), subcarpeta(principal, ANTERIORES).getId()];
  var padres = archivo.getParents();
  var dentro = false;
  while (padres.hasNext()) {
    if (permitidas.indexOf(padres.next().getId()) !== -1) dentro = true;
  }
  if (!dentro) return { ok: false, error: 'no existe' };
  return { ok: true, base64: Utilities.base64Encode(archivo.getBlob().getBytes()) };
}

function moverAAnteriores(fotoId) {
  try {
    DriveApp.getFileById(fotoId).moveTo(subcarpeta(carpetaFotos(), ANTERIORES));
  } catch (err) {
    // Si la foto ya no está, no hay nada que mover; el lugar se guarda igual.
  }
}

function carpetaFotos() {
  var existentes = DriveApp.getFoldersByName(CARPETA);
  return existentes.hasNext() ? existentes.next() : DriveApp.createFolder(CARPETA);
}

function subcarpeta(padre, nombre) {
  var existentes = padre.getFoldersByName(nombre);
  return existentes.hasNext() ? existentes.next() : padre.createFolder(nombre);
}

// --- utilidades -----------------------------------------------------------------

function obtenerHoja(nombre, encabezado) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = libro.getSheetByName(nombre);
  if (!hoja) {
    hoja = libro.insertSheet(nombre);
    hoja.appendRow(encabezado);
    hoja.setFrozenRows(1);
  }
  return hoja;
}

/** El apóstrofo hace que Sheets lo guarde como texto: ni fórmulas, ni fechas convertidas. */
function texto(v, max) {
  var s = String(v === null || v === undefined ? '' : v).slice(0, max);
  return s === '' ? '' : "'" + s;
}

function numero(v) {
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
