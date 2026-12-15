# Ranking de matcha

Su ranking de matcha, la versión bonita de la nota del iPhone. Tiene podio con fotos, flechitas y el sótano para el peor.

- Todo se guarda primero en el teléfono, así que funciona sin señal.
- Cada cambio se sube a un Google Sheet, y las fotos a una carpeta de Google Drive. Así no se pierde nada.
- Este repositorio es público, pero no trae su lista, ni sus fotos, ni la dirección de la nube, ni la clave. Todo eso vive solo en su teléfono y en el Google de Carlos.

## Para Carlos: montar la nube (una sola vez)

Hazlo en tu **Gmail personal**, nunca en la cuenta del trabajo.

1. Crea un Google Sheet nuevo, por ejemplo «Ranking de matcha». Las pestañas `Lugares` e `Historial` se crean solas.
2. En el Sheet: **Extensiones → Apps Script**. Borra lo que haya y pega todo [`apps-script/Code.gs`](apps-script/Code.gs). Guarda.
3. **Configuración del proyecto** (el engranaje) → **Propiedades del script** → **Añadir propiedad**:
   - Propiedad: `CLAVE`
   - Valor: una clave larga. Para inventarla, corre esto y copia lo que salga:
     ```
     node -e "console.log(crypto.randomUUID() + crypto.randomUUID())"
     ```
4. **Implementar → Nueva implementación → Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Google te pide **autorizar** el acceso a tus hojas y a tu Drive. Acéptalo: es tu propio script.
6. Copia la **URL de la aplicación web** (termina en `/exec`) y arma el enlace de conexión:
   ```
   node scripts/enlace.mjs https://pasalocarlos.github.io/ranking-matcha/ <URL que termina en /exec> <la CLAVE>
   ```
7. Mándale ese enlace por WhatsApp. **Guárdalo tú también:** es la llave para recuperar todo si un día ella cambia de teléfono.

Si algún día cambias `Code.gs`, entra a **Implementar → Administrar implementaciones → editar (el lápiz) → Versión: nueva**. Así la URL no cambia y el enlace sigue sirviendo.

Si editas el Sheet a mano, el script le pone la hora a esa fila (columna `modificado`) para que el teléfono no te pise el cambio. Para borrar un lugar a mano, pon `TRUE` en `borrado`; no borres la fila.

## Para ella

1. Abre en **Safari** el enlace que te mandó Carlos. Arriba debe decir «Listo: tu ranking ya se guarda en la nube».
2. Toca **Compartir → Añadir a pantalla de inicio**. Desde ahí úsala siempre, con el ícono del gato.
3. Si al abrirla desde el ícono dice «Sin conectar», toca **Conectar** y pega el mismo enlace. Solo hace falta una vez.
4. Para añadir tus lugares, toca **+ Añadir**. Ponle el nombre, el pueblo y en qué posición va.

Lo que puedes hacer:

- **Tocar un lugar:** abre su ficha (qué pediste, precio, nota, cuándo lo probaste y la foto del vaso).
- **Mantener apretado y arrastrar:** cambia el orden. Las flechitas ▲▼ enseñan cuánto subió o bajó cada uno con ese cambio.
- **Debajo del título siempre sale cómo va lo guardado:**
  - «Guardado ✓»: todo está en la nube.
  - «3 cambios sin subir»: no hay señal. Se suben solos cuando vuelva.
  - «No se pudo conectar con la nube»: avísale a Carlos.

**Si cambias de teléfono o se borra la app:** instálala otra vez, toca **Conectar** y pega el enlace. Baja todo, fotos incluidas.

## Si algo se dañó

Nada se bota nunca:

- **Historial:** la pestaña `Historial` del Sheet anota cada cambio que llega, con la hora y cómo quedó el lugar. Copia de ahí la versión buena a la fila en `Lugares`.
- **Fotos:** una foto reemplazada, o la de un lugar borrado, está en la carpeta **Ranking de matcha — fotos → anteriores** de tu Drive.

## Para programar

Es una página estática sin compilar. Para probarla:

```
npm install
npm test              # lógica (Vitest)
npx playwright test   # la pantalla, con el Edge instalado (no baja navegadores)
npm run servir        # http://localhost:4318/
```

Las pruebas usan un Apps Script y un Google de mentira (`e2e/nube-falsa.js`, `test/fakes/apps-script.js`) y nombres inventados.

Pendiente: Safari de verdad se prueba a mano en un iPhone.
