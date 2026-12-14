# Ranking de matcha — plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una app personal de iPhone (página estática en GitHub Pages) donde ella ordena, edita y fotografía su ranking de matcha, con todo guardado primero en el teléfono y respaldado en un Google Sheet + Drive de Carlos vía Apps Script.

**Architecture:**
- Vanilla ES modules sin compilar.
- Lógica pura y probada en módulos chicos: lugares, nota, mezcla, cola y conexión.
- Una capa de almacenamiento local: `localStorage` para la lista y la cola, IndexedDB para las fotos.
- Un cliente del Apps Script que habla por POST `text/plain`.
- `apps-script/Code.gs`, que se pega dentro del Sheet.
- La pantalla (`js/app.js`) solo conecta las piezas.

**Tech Stack:** HTML/CSS/JS sin build · Vitest 3.2.7 · @playwright/test 1.65.1 (Edge instalado, `channel: "msedge"`) · Google Apps Script (V8).

**Spec:** `docs/superpowers/specs/2026-12-14-ranking-matcha-design.md`

## Global Constraints

- **Textos:** todo el texto de la pantalla en español de Puerto Rico.
- **Repositorio público:** no lleva su lista, ni sus fotos, ni la URL del Apps Script, ni la clave. Las pruebas usan datos inventados (`Café Ejemplo`, `Matcha Uno`…), nunca los nombres de su nota.
- **Direcciones:** solo relativas, porque vive bajo `/ranking-matcha/` en `PasaloCarlos.github.io`.
- **Commits:** con `cfigueroa0695@gmail.com` (ya configurado en el repo) y el trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Dependencias exactas:** `"vitest": "3.2.7"`, `"@playwright/test": "1.65.1"`, sin `^`. No se instalan otras.
- **Puerto de pruebas `4318`** (variable `PUERTO`). No usar el 4317: con `reuseExistingServer`, Playwright se pegaría al servidor de Mecánica Mi Casa.
- **Look aprobado:** el de `.superpowers/brainstorm/835-1797285138/content/mezcla-a-c-v2.html`.
  - Fondo `#17121f`, cielo `#2a1f3b`, verde `#9fd36a`, texto `#ece6f5`, secundario `#a99bbf`, bordes `#3a2d4d`, flecha de bajada `#f0a3bc` sobre `#3d2030`.
  - Letras *IM Fell English* itálica (título y números) y *Karla* (el resto), de Google Fonts.
- **Arte propio:** gato, vaso y colinas dibujados por nosotros en SVG. Nada de personajes ni arte de Tim Burton.
- **Estados de guardado, con estos textos exactos:**
  - «Guardado ✓»;
  - «N cambios sin subir» (con «1 cambio sin subir» en singular);
  - «Sin conectar: tu ranking solo está en este teléfono»;
  - «No se pudo conectar con la nube» (errores que no son falta de señal).
- **Nunca se borra nada:**
  - borrar un lugar es `borrado: true`;
  - el script nunca borra archivos de Drive; las fotos reemplazadas van a la subcarpeta `anteriores`;
  - cada cambio se anota en la pestaña `Historial`.
- **Choques:** gana el `modificado` más reciente, lugar por lugar. Después de mezclar se renumera.
- **Flechitas:** solo las crea un cambio de orden explícito (arrastrar o escribir posición). En ese cambio **todos** los lugares guardan en `antes` su posición previa. Añadir o borrar no toca `antes`; un lugar con `antes: null` sale «nuevo».

## Review Focus

1. **La app se cierra con cambios o una foto sin subir, o pasa días sin señal:** al volver, la cola sigue ahí, se sube en orden y no duplica filas ni fotos. *(Tarea 3, prueba «la cola sobrevive a recargar y no duplica».)*
2. **Teléfono nuevo o datos borrados por iOS:** pegar el enlace en «Conectar» baja la lista completa y las fotos. *(Tarea 8, prueba «recuperar todo pegando el enlace».)*
3. **Sheet con posiciones repetidas, huecos o filas `borrado`:** la lista sale 1…N sin huecos y lo borrado no resucita. *(Tarea 3, prueba de mezcla con duplicados.)*
4. **Clave equivocada, script mal publicado** (Google devuelve una página HTML de login en vez de JSON) **o sin señal:** el estado dice «No se pudo conectar con la nube» o «N cambios sin subir», nunca «Guardado ✓». *(Tarea 4 y Tarea 6.)*
5. **Listas raras:** 0, 1 o 2 lugares (podio incompleto), nombres larguísimos, sin pueblo y un 320 px de ancho no rompen la pantalla. *(Tarea 6, pruebas de podio incompleto y de 320 px.)*

---

## Estructura de archivos

| Archivo | Qué hace |
|---|---|
| `package.json`, `vitest.config.js`, `playwright.config.js`, `scripts/servidor.mjs` | Andamiaje, como en Mecánica Mi Casa (puerto 4318). |
| `js/lugares.js` | El modelo: orden, renumerar, mover, añadir, borrar, flechita. |
| `js/dinero.js` | `parsePrecio` / `formatoDinero` (centavos). |
| `js/nota.js` | Lee el texto pegado de Notas. |
| `js/mezcla.js` | Mezcla local y remoto (gana el más reciente). |
| `js/cola.js` | La cola de cambios por subir y la sincronización. |
| `js/conexion.js` | Arma y lee el enlace de conexión. |
| `js/api.js` | Cliente del Apps Script. |
| `js/local.js` | Lista, cola y conexión en `localStorage`; fotos en IndexedDB. |
| `js/foto.js` | Achica una foto a JPEG. |
| `apps-script/Code.gs` | Lo que se pega en el Sheet. |
| `index.html`, `css/app.css`, `js/app.js`, `js/dibujos.js` | La pantalla y los SVG (gato, vaso, colinas). |
| `manifest.webmanifest`, `iconos/`, `scripts/iconos.mjs`, `scripts/enlace.mjs`, `README.md`, `.nojekyll` | Instalación y guía. |
| `test/*.test.js`, `test/fakes/apps-script.js` | Pruebas Vitest y el Sheet/Drive de mentira para `Code.gs`. |
| `e2e/*.spec.js`, `e2e/nube-falsa.js` | Playwright; `nube-falsa.js` intercepta con `page.route` la URL del script. |

**Forma de un lugar (en todo el plan):**

```js
/** @typedef {{ id: string, posicion: number, nombre: string, pueblo: string, pidio: string,
 *   precio: number|null, nota: string, fecha: string|null, foto: string|null, fotoLocal: string|null,
 *   antes: number|null, modificado: string, borrado: boolean }} Lugar */
```

- `precio` va en centavos.
- `fecha` es `YYYY-MM-DD`.
- `foto` es el id del archivo en Drive.
- `fotoLocal` es la clave de la foto en IndexedDB. Es solo del teléfono y no se sube.
- `modificado` es una fecha ISO.

---

### Task 1: Andamiaje y el modelo de lugares

**Files:**
- Create: `package.json`, `vitest.config.js`, `playwright.config.js`, `scripts/servidor.mjs`, `js/lugares.js`, `js/dinero.js`
- Test: `test/lugares.test.js`, `test/dinero.test.js`

**Interfaces:**
- **Produces (`js/lugares.js`):**
  - `nuevoLugar(datos, ahora=new Date()) -> Lugar`: `id` con `crypto.randomUUID()`, `antes: null`, `borrado: false`, texto vacío por defecto, `precio`/`fecha`/`foto`/`fotoLocal` en `null`.
  - `visibles(lugares) -> Lugar[]`: sin borrados, ordenados por `posicion` y luego por `modificado` descendente.
  - `renumera(lugares, ahora) -> Lugar[]`: deja los visibles en 1…N.
    - Solo toca `posicion` y `modificado` de los que cambian.
    - Devuelve **todos**, los borrados incluidos, sin tocar a estos.
  - `mueve(lugares, id, nuevaPosicion, ahora) -> Lugar[]`:
    - pone en `antes` la posición previa de **todos** los visibles;
    - recorta `nuevaPosicion` a 1…N;
    - renumera.
  - `anade(lugares, datos, posicion, ahora) -> Lugar[]`: inserta en `posicion` (por defecto N, justo arriba del último) sin tocar `antes`.
  - `borra(lugares, id, ahora) -> Lugar[]`: `borrado: true` y renumera.
  - `flecha(lugar) -> { tipo: "sube"|"baja"|"nuevo"|null, cuanto: number }`.
- **Produces (`js/dinero.js`):** `parsePrecio(texto) -> number|null|NaN` y `formatoDinero(cents) -> string`, idénticos a `mecanica-mi-casa/js/dinero.js`.

- [ ] **Step 1: Andamiaje.**
  - Copia `package.json`, `vitest.config.js`, `playwright.config.js` y `scripts/servidor.mjs` de `C:\Users\carlosfigueroa\source\repos\mecanica-mi-casa`. Cambia el nombre a `ranking-matcha` y el puerto por defecto a 4318 en los tres sitios.
  - Corre `npm install`.
  - Añade `node_modules/`, `test-results/` y `playwright-report/` a `.gitignore`.

- [ ] **Step 2: Escribir las pruebas que fallan**
  - `test/dinero.test.js`: copia las de Mecánica Mi Casa.
  - `test/lugares.test.js` (con `L = (pos, nombre) => nuevoLugar({ nombre, posicion: pos })` y cinco lugares A…E):
    - `mueve(lista, idDeD, 1)` da el orden `D A B C E`; los `antes` quedan `A:1 B:2 C:3 D:4 E:5`; `flecha(D)` es `{tipo:"sube", cuanto:3}` y `flecha(A)` es `{tipo:"baja", cuanto:1}`.
    - `mueve` con posición 0 o 99 recorta a 1 o N.
    - `anade(lista, {nombre:"F"})` deja F en la posición 5 y E en la 6. `F.antes` es `null`, `flecha(F)` es `{tipo:"nuevo"}`, y los `antes` de los demás no cambian.
    - `borra(lista, idDeB)`: B sigue en el arreglo con `borrado:true`, los visibles van 1…4 y `visibles()` no lo incluye.
    - `renumera` con posiciones `[1,1,3,7]`: queda 1…4, y el empate lo gana el `modificado` más reciente.
    - Un lugar que no se movió tiene `flecha` `{tipo:null, cuanto:0}`.
- [ ] **Step 3: Correr** `npx vitest run`. Esperado: FALLA (los módulos no existen).
- [ ] **Step 4: Implementar** `js/lugares.js` y `js/dinero.js`. Las funciones son puras: devuelven copias y no mutan lo que reciben.
- [ ] **Step 5: Correr** `npx vitest run`. Esperado: PASA.
- [ ] **Step 6: Commit** «Andamiaje y modelo de lugares».

---

### Task 2: Leer la nota pegada

**Files:**
- Create: `js/nota.js`
- Test: `test/nota.test.js`

**Interfaces:**
- **Produces:** `leeNota(texto) -> { nombre: string, pueblo: string }[]`.
  - Va en el orden de la nota.
  - Ignora el título, las líneas vacías y las que no empiezan con `número.` o `número)`.
  - El pueblo es lo que va después de la **última** coma.
  - Quita los emojis y los espacios de las orillas.

- [ ] **Step 1: Escribir las pruebas que fallan** (`test/nota.test.js`, todo con datos inventados):
  - `"Ranking Matcha:\n1. Café Ejemplo, Caguas\n2. Matcha Uno\n10. Té, Leche y Más, San Juan\n11. Vaso Feo 🤮"` da `[{nombre:"Café Ejemplo",pueblo:"Caguas"},{nombre:"Matcha Uno",pueblo:""},{nombre:"Té, Leche y Más",pueblo:"San Juan"},{nombre:"Vaso Feo",pueblo:""}]`.
  - Funciona con saltos `\r\n` y con `1)`.
  - Las viñetas del iPhone: `"1.\tCafé Ejemplo, Caguas"` (con tabulador) también se entienden.
  - Si se pega texto sin ninguna línea numerada, devuelve `[]`.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar** `leeNota`. Los emojis se quitan con `/\p{Extended_Pictographic}/gu` y `\uFE0F`.
- [ ] **Step 4: Correr.** Esperado: PASA.
- [ ] **Step 5: Commit** «Leer la lista de Notas».

---

### Task 3: Mezcla y cola de cambios

**Files:**
- Create: `js/mezcla.js`, `js/cola.js`
- Test: `test/mezcla.test.js`, `test/cola.test.js`

**Interfaces:**
- **Consumes:** `renumera` (Tarea 1).
- **Produces (`js/mezcla.js`):** `mezcla(locales, remotos, ahora) -> Lugar[]`.
  - Por `id`, gana el `modificado` mayor.
  - Conserva el `fotoLocal` del local aunque gane el remoto, si los dos tienen la misma `foto`.
  - Al final llama a `renumera`.
- **Produces (`js/cola.js`):**
  - `creaCola(storage)` con `pon(cambio)`, `todos()`, `quita(idCambio)` y `cuantos()`. Persiste en `storage` bajo `rm:cola`.
  - Cada cambio es `{ id, tipo: "lugar", lugar }` o `{ id, tipo: "foto", lugarId, fotoLocal }`.
  - Si ya hay un cambio `lugar` del mismo `lugar.id`, `pon` lo **reemplaza** en su sitio, para no subir versiones viejas.
  - `sincroniza({ cola, api, leeFoto, alSubirFoto }) -> Promise<{ estado: "guardado"|"pendiente"|"error", quedan: number }>`:
    - sube en orden y **quita cada cambio solo después de que el servidor confirme**;
    - con un error de red se detiene y devuelve `pendiente`;
    - con una respuesta mala (`ok:false`, o que no es JSON) se detiene y devuelve `error`;
    - un cambio `foto` llama a `api.subeFoto` y después a `alSubirFoto(lugarId, fotoId)`, que es quien pone el cambio `lugar` con la `foto` nueva.

- [ ] **Step 1: Escribir las pruebas que fallan**
  - **Mezcla:**
    - el remoto más nuevo gana;
    - el local más nuevo gana;
    - un lugar que solo está en un lado entra;
    - un `borrado:true` remoto más nuevo deja el lugar borrado, y uno viejo no lo resucita;
    - con posiciones remotas `[1,1,2]`, el resultado va 1…3;
    - el `fotoLocal` se conserva.
  - **Cola:**
    - `pon` dos veces el mismo lugar deja un solo cambio, con la última versión;
    - **«la cola sobrevive a recargar y no duplica»:** con dos `creaCola` sobre el mismo storage falso, lo que pone una lo ve la otra;
    - con una api falsa que falla con `TypeError` (sin red) en el segundo cambio: `{estado:"pendiente", quedan:2}`, y el primero quitado;
    - con una api que devuelve `{ok:false}`: `estado:"error"`;
    - un cambio `foto` llama a `subeFoto` una vez y después a `alSubirFoto` con el id devuelto.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Esperado: PASA.
- [ ] **Step 5: Commit** «Mezcla y cola de cambios».

---

### Task 4: Conexión y cliente del Apps Script

**Files:**
- Create: `js/conexion.js`, `js/api.js`
- Test: `test/conexion.test.js`, `test/api.test.js`

**Interfaces:**
- **Produces (`js/conexion.js`):**
  - `enlaceDeConexion(baseApp, url, clave) -> string`: la forma es `baseApp + "#conectar=" + base64url(JSON.stringify({u:url,c:clave}))`.
  - `leeConexion(textoOHash) -> { url, clave } | null`:
    - acepta el hash solo, el enlace completo pegado o el enlace con espacios alrededor;
    - exige que `url` empiece con `https://script.google.com/`.
- **Produces (`js/api.js`):** `creaApi({ url, clave }, fetchFn = fetch)` con:
  - `lista() -> Promise<Lugar[]>`;
  - `guardaLugar(lugar) -> Promise<void>` (sin `fotoLocal`);
  - `subeFoto(lugarId, base64Jpeg) -> Promise<string>` (el fotoId);
  - `bajaFoto(fotoId) -> Promise<string>` (base64).
  - Todas hacen POST con `Content-Type: text/plain;charset=utf-8` y el cuerpo `{ clave, accion, ... }`, con `accion` ∈ `lista|guardar|subirFoto|bajarFoto`.
  - Los errores:
    - una respuesta que no se puede leer como JSON lanza `ErrorNube("respuesta-rara")`; es el caso de la página de login de Google;
    - `{ok:false, error:"clave"}` lanza `ErrorNube("clave")`;
    - un fallo de red deja pasar el `TypeError`.

- [ ] **Step 1: Escribir las pruebas que fallan**
  - `leeConexion(enlaceDeConexion("https://x/ranking-matcha/", "https://script.google.com/macros/s/AB/exec", "k1"))` da `{url:…, clave:"k1"}`, también con espacios y `\n` alrededor.
  - Una url que no es de `script.google.com` da `null`, y basura también da `null`.
  - **api:** con un `fetchFn` falso:
    - verifica el método, el content-type y que el cuerpo lleva la clave;
    - un HTML (`<!DOCTYPE html>…`) lanza `ErrorNube` con código `respuesta-rara`;
    - `{ok:false,error:"clave"}` lanza con código `clave`;
    - `guardaLugar` no manda `fotoLocal`.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Esperado: PASA.
- [ ] **Step 5: Commit** «Conexión y cliente de la nube».

---

### Task 5: El Apps Script

**Files:**
- Create: `apps-script/Code.gs`, `test/fakes/apps-script.js`
- Test: `test/code-gs.test.js`

**Interfaces:**
- **Consumes:** el contrato de la Tarea 4: acciones `lista|guardar|subirFoto|bajarFoto`, `{ok:true,...}` / `{ok:false,error}`.
- **Produces:** `Code.gs` con `doPost(e)`, `onEdit(e)` y la constante `HOJA = "Lugares"`, `HISTORIAL = "Historial"` y `CARPETA = "Ranking de matcha — fotos"`.

- [ ] **Step 1: Fakes.** `test/fakes/apps-script.js` exporta `creaEntorno()` con `SpreadsheetApp`, `DriveApp`, `PropertiesService`, `LockService`, `ContentService` y `Utilities` de mentira, en memoria. Solo los métodos que use `Code.gs`. La prueba carga `Code.gs` con `vm.runInNewContext(codigo, entorno)`.
- [ ] **Step 2: Escribir las pruebas que fallan**
  - Sin `clave`, o con una clave distinta de la propiedad `CLAVE`, responde `{ok:false,error:"clave"}` y no escribe nada.
  - `guardar` dos veces el mismo `id` deja **una** fila (actualiza, no duplica) y **dos** filas en `Historial` (hora, id, JSON del lugar).
  - `lista` devuelve los lugares, los `borrado` incluidos, con `precio` numérico o `null` y `posicion` numérica.
  - `subirFoto`:
    - crea el archivo en la carpeta `CARPETA` (la crea si no existe) y devuelve su id;
    - si el lugar ya tenía otra foto, la mueve a la subcarpeta `anteriores`. **Ninguna llamada a `setTrashed` ni a `removeFile`.**
  - `bajarFoto` devuelve el base64 del archivo.
  - `onEdit` en una fila de `Lugares` (que no sea el encabezado ni la columna `modificado`) pone la hora en `modificado`.
  - Las hojas `Lugares` y `Historial` se crean solas con su encabezado.
- [ ] **Step 3: Correr.** Esperado: FALLA.
- [ ] **Step 4: Implementar `Code.gs`.**
  - Sigue el estilo de `la-vibra-no-falla/apps-script/Code.gs`: `LockService` y `ContentService` JSON.
  - Lleva un comentario de cabecera con la instalación.
  - Columnas de `Lugares`, en este orden: `id | posicion | nombre | pueblo | pidio | precio | nota | fecha | foto | antes | modificado | borrado`.
- [ ] **Step 5: Correr.** Esperado: PASA.
- [ ] **Step 6: Commit** «Apps Script del Sheet».

---

### Task 6: La pantalla del ranking y la prueba temprana en iPhone

**Files:**
- Create: `index.html`, `css/app.css`, `js/app.js`, `js/dibujos.js`, `js/local.js`, `e2e/nube-falsa.js`
- Test: `e2e/ranking.spec.js`

**Interfaces:**
- **Consumes:** todo lo anterior.
- **Produces:**
  - **`js/local.js`:**
    - `creaLocal(storage)` con `lugares()`, `guardaLugares(lista)`, `conexion()` y `fijaConexion(c)`; las claves son `rm:lugares` y `rm:conexion`;
    - `creaFotos()` sobre IndexedDB (base `ranking-matcha`, almacén `fotos`), con `pon(blob) -> clave`, `lee(clave) -> Blob|null` y `ponConClave(clave, blob)`;
    - al arrancar llama a `navigator.storage.persist?.()`.
  - **`js/dibujos.js`:** `gatoSVG()`, `vasoSVG()` y `colinasSVG()` (cadenas SVG sacadas de la maqueta).
  - **`e2e/nube-falsa.js`:** `montaNube(page, { clave, lugares, falla })` intercepta `https://script.google.com/macros/s/FALSA/exec`. Guarda el estado en memoria y lo devuelve.

- [ ] **Step 1: Escribir las pruebas que fallan** (`e2e/ranking.spec.js`). Con lugares sembrados en `localStorage` (5 inventados, uno con `antes` distinto):
  - Hay 3 fotos o vasos en el podio en el orden 2-1-3. El #1 tiene el gato. Las filas 4 y siguientes llevan su número, y el último está dentro de `#sotano`.
  - Un lugar subió y sale con «▲2»; un `antes:null` sale «nuevo».
  - **Podio incompleto:** con 1 lugar no hay huecos ni errores; con 2, igual. Con 0 se ve «Pega tu lista de Notas para empezar» (lo llena la Tarea 9) y no hay sótano.
  - Sin conexión, el estado dice «Sin conectar: tu ranking solo está en este teléfono».
  - **Conectar:** abrir `./#conectar=…` (hecho con `enlaceDeConexion`, la url FALSA) guarda la conexión, quita el hash de la barra y, con la nube falsa, el estado pasa a «Guardado ✓».
  - **Pantalla «Conectar»:** pegar el enlace en el campo «Pega aquí el enlace que te mandó Carlos» hace lo mismo. Un texto que no sirve dice «Ese enlace no sirve. Pídele a Carlos que te lo mande otra vez.».
  - **Arrastrar:** con `page.mouse` (bajar, esperar 400 ms, mover, soltar) la fila 5 pasa a la 2. Después de recargar el orden se mantiene, y en la nube falsa el lugar movido tiene `posicion:2`.
  - **Sin señal:** con la nube falsa en `falla:"red"`, arrastrar deja «N cambios sin subir». Después de quitar la falla y recargar, queda «Guardado ✓» y la nube tiene el orden.
  - **Clave mala:** con `falla:"html"` (responde una página HTML), el estado dice «No se pudo conectar con la nube», nunca «Guardado ✓».
  - **Al abrir con conexión**, baja la nube y mezcla: un lugar editado en la nube con `modificado` más nuevo se ve con el nombre nuevo.
  - **A 320 px de ancho**, con un nombre de 80 caracteres, `scrollWidth` es 320.
- [ ] **Step 2: Correr** `npx playwright test e2e/ranking.spec.js`. Esperado: FALLA.
- [ ] **Step 3: Implementar la pantalla:**
  - El look sale de la maqueta aprobada.
  - **Arrastrar:** con Pointer Events y una mantenida de 350 ms. Mientras se arrastra se cancela el scroll (`touch-action: none` en el asa o durante el arrastre), para que no pelee con el desplazamiento de iPhone.
  - **Sincronizar:** al abrir, al evento `online` y 1 s después de cada cambio. Se usan `mezcla` y `sincroniza`.
  - **El foco:** visible con un anillo `#9fd36a`.
- [ ] **Step 4: Correr** `npx playwright test` y `npx vitest run`. Esperado: PASA.
- [ ] **Step 5: Commit** «Pantalla del ranking».
- [ ] **Step 6: Puerta: prueba temprana en un iPhone (manual, la hace Carlos).**
  - Para esta prueba hace falta publicar y montar el Apps Script. **No se empuja ni se publica nada sin que Carlos lo pida explícitamente.**
  - Se le explica qué probar:
    1. abrir el enlace en Safari;
    2. «Añadir a pantalla de inicio»;
    3. abrir desde el ícono y ver si dice «Guardado ✓» o pide «Conectar»;
    4. arrastrar una fila;
    5. cerrar la app del todo y volver a abrir.
  - Se sigue con las Tareas 7 a 10 mientras tanto, y lo que salga de la prueba se arregla con su propia prueba.

---

### Task 7: La ficha: ver, editar, añadir, borrar y fotos

**Files:**
- Create: `js/foto.js`
- Modify: `index.html`, `css/app.css`, `js/app.js`
- Test: `e2e/ficha.spec.js`

**Interfaces:**
- **Consumes:** `anade`, `borra`, `mueve`, `parsePrecio`, `creaFotos`, la cola.
- **Produces:** `achicaFoto(file, ladoMax = 1080, calidad = 0.82) -> Promise<Blob>` (JPEG). Usa `createImageBitmap(file, { imageOrientation: "from-image" })`, para que las fotos del iPhone no salgan de lado.

- [ ] **Step 1: Escribir las pruebas que fallan**
  - **Tocar un lugar** abre su ficha con nombre, pueblo, «Qué pediste», precio, nota, «Cuándo lo probaste», posición y foto. Al editar y salir, se guarda y la lista lo refleja.
  - **«+ Añadir»** abre una ficha vacía con la posición sugerida en N, justo arriba del sótano. Sin nombre, «Guardar» dice «Ponle nombre al lugar». Al guardar, el lugar sale con «nuevo».
  - **Cambiar la posición** escribiendo un número equivale a `mueve`: las flechitas se recalculan.
  - **Un precio que no se entiende** (`abc`) queda marcado con `aria-invalid="true"` y no se guarda hasta corregirlo.
  - **Borrar** pide confirmar en la misma ficha: «¿Borrar este lugar?» con «Sí, borrar» o «No». Sin `confirm()`. En la nube falsa queda con `borrado:true`.
  - **Foto:**
    - con `setInputFiles` de un JPEG de prueba de 3000×2000, la foto queda en IndexedDB a un máximo de 1080 de lado;
    - se ve en la ficha y en el podio si el lugar está en el top 3;
    - la nube falsa recibe `subirFoto` y el lugar queda con `foto` igual al id devuelto.
  - **Foto sin señal:** con la nube en `falla:"red"`, la foto se ve igual y el estado dice «1 cambio sin subir». Al recargar sin falla, sube.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar.** La ficha es un `<dialog>` a pantalla completa. El campo de foto es `<input type="file" accept="image/*">` (en iPhone ofrece cámara o carrete) detrás de un botón propio «Foto del vaso».
- [ ] **Step 4: Correr** todo. Esperado: PASA.
- [ ] **Step 5: Commit** «La ficha de cada lugar».

---

### Task 8: Recuperar todo en un teléfono nuevo

**Files:**
- Modify: `js/app.js`
- Test: `e2e/recuperar.spec.js`

- [ ] **Step 1: Escribir la prueba que falla: «recuperar todo pegando el enlace».**
  - Contexto nuevo, sin nada guardado. La nube falsa tiene 4 lugares (uno `borrado`) y 2 fotos.
  - Se pega el enlace en «Conectar».
  - Resultado: salen 3 lugares, en orden, con sus 2 fotos visibles en el podio. Las fotos quedan en IndexedDB y al recargar **sin red** todo sigue visible.
- [ ] **Step 2: Correr.** Esperado: FALLA (las fotos no se bajan).
- [ ] **Step 3: Implementar.**
  - Después de mezclar, cada lugar con `foto` y sin `fotoLocal` (o con un `fotoLocal` que no está en IndexedDB) se baja con `bajaFoto` y se guarda.
  - Se baja una foto a la vez. Si falla, se reintenta en la próxima sincronización.
- [ ] **Step 4: Correr** todo. Esperado: PASA.
- [ ] **Step 5: Commit** «Recuperar en un teléfono nuevo».

---

### Task 9: «Pegar mi lista de Notas»

**Files:**
- Modify: `index.html`, `js/app.js`
- Test: `e2e/pegar-nota.spec.js`

- [ ] **Step 1: Escribir las pruebas que fallan**
  - Con 0 lugares se ve «Pega tu lista de Notas para empezar» y un botón «Pegar mi lista de Notas».
  - Pegar el texto inventado de la Tarea 2 en el campo enseña una vista previa numerada («1. Café Ejemplo · Caguas»…) con «Así queda» y los botones «Guardar mi ranking» o «Volver a pegar».
  - Al guardar salen 4 lugares en orden. El último (de la línea con 🤮) cae en `#sotano`. Ningún lugar tiene flechita, todos salen con «nuevo». Con conexión, la nube falsa recibe 4 `guardar`.
  - Un texto sin líneas numeradas dice «No encontré una lista numerada. Copia la nota completa y pégala otra vez.».
  - Con lugares ya guardados, la opción sigue en el menú «⋯» como «Pegar una lista», y **avisa que reemplaza**: «Esto pone tu ranking como en la nota. Lo que tienes ahora se marca como borrado.». Nada se destruye.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar** con `leeNota` y `anade`.
- [ ] **Step 4: Correr** todo. Esperado: PASA.
- [ ] **Step 5: Commit** «Pegar la lista de Notas».

---

### Task 10: Instalable, enlace y guía

**Files:**
- Create: `manifest.webmanifest`, `scripts/iconos.mjs`, `iconos/icono-192.png`, `iconos/icono-512.png`, `iconos/apple-touch-icon.png`, `scripts/enlace.mjs`, `README.md`, `.nojekyll`
- Modify: `index.html`
- Test: `e2e/instalable.spec.js`, `test/enlace.test.js`

- [ ] **Step 1: Escribir las pruebas que fallan**
  - **El manifest:** `name: "Ranking de matcha"`, `start_url: "./"`, `display: "standalone"` y `theme_color: "#17121f"`. Los íconos de 192 y 512 existen con su tamaño, y el `apple-touch-icon` mide 180.
  - **`index.html`:** ninguna URL empieza con `/`.
  - **Peticiones:** durante el flujo de la Tarea 7 no sale ninguna petición fuera de `localhost`, `fonts.googleapis.com`, `fonts.gstatic.com` y la URL falsa del script.
  - **`scripts/enlace.mjs`:** `node scripts/enlace.mjs <urlApp> <urlScript> <clave>` imprime un enlace que `leeConexion` entiende. La prueba importa su función `armaEnlace`.
- [ ] **Step 2: Correr.** Esperado: FALLA.
- [ ] **Step 3: Implementar.**
  - **Íconos:** el gato negro de ojos verdes sobre `#17121f`, generados con Playwright igual que en Mecánica Mi Casa. El dibujo cabe en el 66 % central.
  - **`README.md`**, en español, con tres partes:
    - **Para Carlos, montar la nube:**
      1. crear el Sheet en su Gmail personal;
      2. Extensiones → Apps Script, pegar `Code.gs`;
      3. Propiedades del script → `CLAVE` larga (por ejemplo, la salida de `node -e "console.log(crypto.randomUUID()+crypto.randomUUID())"`);
      4. implementar como aplicación web («Ejecutar como: Yo», «Cualquier usuario»);
      5. autorizar Drive;
      6. `node scripts/enlace.mjs` para armar el enlace y mandárselo por WhatsApp;
      7. guardar ese enlace, porque es la llave para recuperar.
    - **Para ella:** abrir el enlace en Safari, Compartir → «Añadir a pantalla de inicio», usarla siempre desde el ícono, y si un día pide «Conectar», pegar el mismo enlace.
    - **Si algo se dañó:** la pestaña `Historial` y la carpeta `anteriores`.
- [ ] **Step 4: Correr** `npx vitest run` y `npx playwright test`. Esperado: PASA.
- [ ] **Step 5: Commit** «Instalable y guía».
- [ ] **Step 6:** No se publica. Publicar (crear el repositorio público y activar Pages) lo decide Carlos aparte.
