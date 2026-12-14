# Ranking de matcha — diseño

**Fecha:** 2026-12-14 · **Estado:** listo para aprobación

## Qué es y por qué

Una amiga de Carlos lleva su ranking personal de matcha en una nota del iPhone. Es una lista numerada de 19 sitios, del mejor al peor, y al último le puso 🤮. Le saca foto a cada vaso con el vaso en alto.

Carlos quiere regalarle una app que sea la versión bonita de esa nota:

- la usa **ella sola** y la actualiza ella;
- es **personal**: no se comparte ni es pública;
- **lo más importante: que no la pierda nunca.** Por eso el ranking y las fotos viven en la nube (Google), no solo en el teléfono.

Le gustan Tim Burton, los gatos y el verde. El estilo va por ese ambiente gótico-gracioso, pero con dibujo propio, sin personajes de Tim Burton.

## Metas

- Ver su ranking con el top 3 en un **podio con fotos** y el resto en lista.
- Reordenar **arrastrando**; añadir y editar lugares; borrar con confirmación.
- Cada lugar tiene una **ficha**: nombre, pueblo, qué pidió, precio, nota, foto del vaso y fecha en que lo probó. Todos son opcionales menos el nombre.
- Flechitas ▲▼ que dicen cuánto subió o bajó cada lugar con el último cambio de orden.
- Que nada se pierda: cada cambio se sube a un Google Sheet, y cada foto a Google Drive.
- Que funcione sin señal y suba lo pendiente cuando vuelva.

## Fuera de esta versión

- La tarjeta «Mi top 5» para compartir. Queda para una segunda vuelta.
- Mapa, tiers, recomendaciones de otros y lista de pendientes por probar.
- Varios usuarios, cuentas o un modo para enseñarle el ranking a otra gente.

## Lo que haría que fracase aunque funcione

- **Que pierda su ranking o sus fotos:** al cambiar de teléfono, al borrar Safari, porque iOS limpió los datos, o porque un cambio se quedó sin subir sin que ella lo supiera.
- **Que otra persona pueda leer o cambiar su ranking.** El código va en un repositorio público; los datos y la clave, nunca.
- **Que tenga que entrar a Google o hacer pasos técnicos.** Ella solo abre la app desde su pantalla de inicio.
- **Que se sienta lenta o frágil:** esperar a la red para ver su lista, o perder una foto a medio subir.
- **Que copie personajes, logos o arte de Tim Burton.**

## Restricciones

- **Teléfono:** iPhone, con la app en la pantalla de inicio de Safari (WebKit). Las pruebas con Chromium no bastan; hay que probar en un iPhone real.
- **Hosting:** GitHub Pages en la cuenta personal de Carlos (`PasaloCarlos`). Página estática sin compilar, igual que Mecánica Mi Casa y Vibra Extrema. Direcciones relativas, porque vive bajo `/ranking-matcha/`.
- **Nube:** un Google Sheet y una carpeta de Drive en la cuenta **personal** de Google de Carlos, nunca la del trabajo. La conexión es un Apps Script publicado como aplicación web («Ejecutar como: Yo», «Cualquier usuario»), igual que en Vibra Extrema (`la-vibra-no-falla/apps-script/Code.gs`).
  - Ese patrón ya se sabe que responde desde cualquier origen.
  - Se le habla con POST `text/plain` para evitar la petición previa de CORS.
- **Idioma:** español de Puerto Rico. Todos los textos de la pantalla en español.
- **Repositorio:** público, así que no lleva sus datos, ni la dirección del Apps Script, ni la clave, ni sus fotos. Los commits van con el correo personal de Carlos.

## Las maneras que se consideraron

1. **Todo en el teléfono, con un archivo de copia** (como Mecánica Mi Casa). Es lo más simple. Se descartó porque depende de que ella se acuerde de guardar la copia, y en iPhone Safari puede borrar lo guardado.
2. **Google Sheet y Drive detrás, con copia en el teléfono.** ← **Elegida.** No se pierde y ella no tiene que conectar nada. El costo es montar un Apps Script y tener una conexión más frágil, que se compensa trabajando primero en el teléfono.
3. **Un servidor propio con base de datos.** Se descartó: pide cuentas, un hosting que mantener y quizás pagar, y es demasiado para una lista personal.

**En qué cuenta:** Carlos escogió **su** cuenta de Google en vez de la de ella. Así lo monta él solo; el costo es que el ranking queda en su Drive.

## Cómo se ve (aprobado)

El estilo aprobado es la «noche con podio»: la mezcla de las maquetas A y C. Está en `.superpowers/brainstorm/835-1797285138/content/mezcla-a-c-v2.html`, fuera de git porque lleva su lista y sus fotos.

- **Fondo:** noche violeta oscura (`#17121f`, cielo `#2a1f3b`), luna crema, estrellas y colinas en espiral.
- **Color de acento:** verde matcha `#9fd36a`.
- **Letras:** el título y los números en *IM Fell English* itálica; el resto en *Karla*.
- **Podio:** las fotos del #2, #1 y #3, con el #1 más grande, borde verde y **un gato negro dibujado** sentado encima, con ojos verdes. Debajo de cada foto van el número, el nombre y el pueblo.
- **Del 4 al penúltimo:** lista con número, nombre, pueblo y la flechita (verde si subió, rosada si bajó).
- **El último lugar:** va siempre en «El sótano», con su foto en gris y el 🤮.
- **Botón:** «+ Añadir» verde, abajo a la derecha.
- **Sin foto:** si un lugar del top 3 no tiene foto, sale un **vaso dibujado** en vez del hueco.

## Cómo funciona lo que decidimos

### Los datos

Cada lugar guarda:

- `id`;
- `posicion` (1 = el mejor);
- `nombre`, `pueblo`, `pidio`, `precio` (en centavos), `nota`, `fecha` (cuándo lo probó);
- `foto` (el id del archivo en Drive, si tiene);
- `antes` (su posición antes del último cambio de orden);
- `modificado` (la hora del último cambio);
- `borrado` (sí o no).

En el Sheet, una pestaña `Lugares` con una fila por lugar y esas columnas. La crea el script.

### Cómo se guarda (primero el teléfono, después la nube)

- **El teléfono tiene siempre la copia completa**, fotos incluidas, y la app abre con ella sin esperar a la red.
- **Cada cambio se guarda primero en el teléfono** y va a una cola de cambios por subir. La cola se sube en orden cuando hay señal: al abrir, al volver la conexión y después de cada cambio.
- **Al abrir con señal, la app baja el Sheet** y lo mezcla con lo suyo, lugar por lugar: gana el `modificado` más reciente.
  - Así entra lo que Carlos haya editado a mano en el Sheet.
  - Así también un teléfono nuevo recupera todo.
- **Si después de mezclar hay posiciones repetidas o con huecos**, se renumera ordenando por posición y luego por `modificado`.
- **Un lugar borrado** se marca `borrado` en vez de desaparecer, para que la mezcla no lo resucite.
- **Siempre se ve en qué estado está** (no lo esconde):
  - «Guardado ✓»;
  - «3 cambios sin subir (sin señal)»;
  - «Sin conectar: tu ranking solo está en este teléfono», si nunca se configuró la conexión.

### Las fotos

- **Al escoger o sacar una foto**, la app la achica (lado mayor de unos 1080 px, JPEG) y la guarda en el teléfono. Después la sube al Apps Script, que la guarda en una carpeta de Drive («Ranking de matcha — fotos») y devuelve su id.
- **Las fotos no se publican con enlace abierto.** Un teléfono nuevo las baja por el mismo Apps Script, con la clave.
- **Una foto que no ha subido** sigue en la cola y se reintenta. No se pierde si la app se cierra a mitad.

### La conexión y la clave (una sola vez)

1. Carlos monta el Sheet y el Apps Script siguiendo el README, igual que en Vibra Extrema. Pone una clave larga en las propiedades del script, no en el código.
2. Carlos le manda por WhatsApp **un enlace de conexión**: la dirección de la app con la URL del Apps Script y la clave después del `#`. El `#` no viaja al servidor de GitHub.
3. **Si ella lo abre en Safari**, la app guarda la conexión, borra el `#` de la barra de direcciones y le dice que ya la puede poner en la pantalla de inicio.
4. **La app instalada tiene una pantalla «Conectar»** (decisión de Carlos, 2026-12-14). Si no tiene conexión, por ejemplo porque iOS separa el almacenamiento de Safari y el de la app instalada, le pide que pegue el enlace que le mandó Carlos. Ese es el único paso técnico permitido: pegar un enlace, una vez.
5. **Si un día se borra todo** (otro teléfono, o iOS limpió los datos), la recuperación es la misma: pega otra vez el enlace (está en su chat con Carlos, o él se lo reenvía) y la app baja todo del Sheet y de Drive.
6. El Apps Script rechaza cualquier petición sin la clave correcta.

### Probarlo en un iPhone

- No hay un iPhone de prueba confirmado, y el de Carlos es Android. **La primera prueba real puede ser en el teléfono de ella.**
- Por eso el plan pone **temprano** una prueba mínima en iPhone, antes de construir toda la pantalla: conectar con el enlace, instalar en la pantalla de inicio, cerrar y volver a abrir, y arrastrar una fila. Así, si algo de iOS no funciona como se espera, se sabe antes.

### Su lista de hoy

El código no trae su lista, porque el repositorio es público. La primera vez, la app ofrece **«Pegar mi lista de Notas»**:

- ella copia la nota y la pega;
- la app entiende líneas como `1. Café Ejemplo, Caguas`: número, nombre y, después de la última coma, el pueblo;
- una línea sin coma queda sin pueblo;
- los emojis al final se quitan;
- antes de guardar le enseña cómo quedó, para confirmar.

Sus 19 de hoy son el caso de prueba (en una prueba con datos inventados del mismo formato, no con los suyos).

### Moverlos

- **Mantener apretado y arrastrar** una fila (o una foto del podio). Al soltar se guarda el nuevo orden. Cada lugar que cambió de sitio guarda en `antes` dónde estaba, y eso es lo que pintan las flechitas.
- **En la ficha** también se puede cambiar la posición escribiendo el número, para quien no quiera arrastrar.
- **Al añadir un lugar**, ella escoge en qué posición va; por defecto, justo arriba de «El sótano».

### Las flechitas

- Cuentan solo los cambios de orden que hace ella: arrastrar un lugar o escribirle una posición nueva.
- En cada cambio así, **todos** los lugares guardan en `antes` la posición que tenían justo antes. Las flechitas enseñan siempre el efecto del último cambio de orden; las anteriores se borran.
- Añadir o borrar un lugar no toca las flechitas: un lugar nuevo sale con «nuevo» en vez de flecha.

### Ediciones de Carlos en el Sheet

- Editar a mano el Sheet es posible, pero no es lo normal.
- El script, con un activador `onEdit`, le pone la hora a `modificado` en cualquier fila que Carlos cambie a mano, para que su cambio no lo pise el teléfono.
- Si con eso quedan posiciones repetidas, la app las renumera como está dicho arriba.

### Nunca destruir nada

- El script **nunca borra** archivos de Drive. Una foto reemplazada o la de un lugar borrado se mueve a una subcarpeta «anteriores».
- Cada petición que cambia algo se anota también en una pestaña `Historial` que solo crece: hora, qué lugar y cómo quedó.
- Con eso, una mezcla mala se puede deshacer a mano.

## Lo que decidió el diseño sin preguntarle a Carlos (llamadas mías)

- Las flechitas enseñan el último cambio de orden que hizo ella; añadir o borrar no cuenta.
- `onEdit` le pone la hora a las ediciones a mano en el Sheet.
- Nada se borra en Drive, y hay una pestaña `Historial` como red de seguridad.

- El enlace con la clave después del `#`, que se abre en Safari o se pega en la pantalla «Conectar» (Carlos escogió la pantalla «Conectar» en vez de configurarlo en persona).
- «Pegar mi lista de Notas» para cargar sus 19 sin ponerlos en el código.
- Las fotos se ven a través del Apps Script, sin enlace público en Drive.
- Lo borrado se marca en vez de borrarse.
- En los choques gana el cambio más reciente, por lugar.

## Lo que queda al que lo construya

- Cómo achicar las fotos: tamaño exacto, calidad y si se rota según los datos EXIF del iPhone.
- Dónde se guarda en el teléfono (IndexedDB para las fotos, lo que convenga para la lista) y cómo pedir almacenamiento persistente.
- Cada cuánto se reintenta la cola, y el formato exacto de las peticiones al Apps Script.
- Cómo se arrastra con el dedo en iPhone sin pelear con el scroll.
- El dibujo del gato, del vaso sin foto y de las colinas, siguiendo la maqueta aprobada.
- Las pruebas, siguiendo lo de Mecánica Mi Casa: Vitest para la lógica (mezcla, cola, la lectura de la nota, la renumeración), Playwright para la pantalla y un Apps Script de mentira para las pruebas.
- El ícono de la pantalla de inicio y el manifest.
