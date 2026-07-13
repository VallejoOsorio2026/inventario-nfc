# Inventario NFC — guía de despliegue (beta)

Este proyecto es la app web que se abre cuando un mecánico acerca el celular
a un tag NFC pegado en un equipo. No requiere servidor propio ni IT: se aloja
gratis en GitHub Pages, usa n8n como backend y Google Sheets como base de datos.

## Cómo funciona (en una frase)

Cada tag NFC solo guarda una **URL corta**, por ejemplo:
`https://TU-USUARIO.github.io/inventario-nfc/?id=BOMBA-01`

Al tocar el tag, el celular abre esa URL en el navegador. Esta app lee el
`?id=BOMBA-01` y muestra el menú de ese equipo. El tag no contiene el menú,
el BOM ni los formularios — todo eso vive aquí, en esta app.

## 1. Probar ahora mismo, sin configurar nada

El proyecto ya viene con datos de ejemplo (`data/equipos-demo.json`) y
`USE_DEMO_DATA: true` en `js/config.js`. Puedes abrir `index.html` en tu
navegador ahora mismo agregando `?id=BOMBA-01` o `?id=VALV-14` al final de
la ruta, y todo el menú funciona (BOM, DataSheet, historial, formularios).
Los formularios se "envían" a una cola local para que veas el flujo completo
aunque n8n no exista todavía.

## 2. Subir a GitHub Pages (sin Visual Studio)

No necesitas instalar nada. Dos formas, elige la que te sea más cómoda:

**Opción A — solo con el navegador (más simple):**
1. En github.com, crea un repositorio nuevo, por ejemplo `inventario-nfc`.
2. Usa el botón "Add file → Upload files" y arrastra toda esta carpeta.
3. Ve a `Settings → Pages`, en "Source" selecciona la rama `main` y carpeta `/root`. Guarda.
4. En un par de minutos tu sitio estará en `https://TU-USUARIO.github.io/inventario-nfc/`.

**Opción B — con GitHub Codespaces (editor tipo VS Code, en el navegador, sin instalar nada):**
1. En tu repositorio, botón verde "Code → Codespaces → Create codespace on main".
2. Esto abre un editor completo en el navegador para hacer cambios, hacer commit y push, todo sin tocar tu PC de trabajo.

## 3. Configurar Google Sheets

1. Crea una hoja de cálculo nueva en Google Sheets.
2. Crea 5 pestañas con estos nombres exactos: `Equipos`, `BOM`, `Historial`, `RuteroRespuestas`, `ReporteRespuestas`.
3. Importa cada archivo de `/sheets-template` en su pestaña correspondiente (`Archivo → Importar → Subir`, opción "Reemplazar hoja actual").
4. Guarda el ID de la hoja (es el código largo en la URL, entre `/d/` y `/edit`) — lo vas a necesitar en n8n.

## 4. Configurar n8n

Sigue `n8n/especificacion-workflows.md` — describe los 3 workflows que hay
que crear (consultar equipo, guardar rutero, guardar reporte) con el detalle
exacto de qué debe hacer cada nodo. Como tu jefe ya usa n8n, esto debería
tomarle poco tiempo. Hay también un ejemplo de workflow importable en
`n8n/workflow-ejemplo-rutero.json` como punto de partida.

**No olvides el paso de CORS** (está explicado en la especificación) — sin
eso, la app va a fallar silenciosamente al enviar formularios.

## 5. Conectar todo

Edita `js/config.js`:
```js
const CONFIG = {
  N8N_BASE_URL: "https://tuempresa.app.n8n.cloud/webhook",
  USE_DEMO_DATA: false,
  APP_NAME: "Inventario NFC",
};
```
Sube el cambio a GitHub (o edítalo directo en la web de GitHub) y listo:
la app ya lee y escribe datos reales.

## 6. Probar el flujo completo ANTES de que lleguen los tags

Abre `admin/generar-qr.html` en tu sitio publicado (por ejemplo
`https://TU-USUARIO.github.io/inventario-nfc/admin/generar-qr.html`),
genera un QR con el ID de un equipo, y escanéalo con la cámara del celular.
Es exactamente el mismo flujo que tendrá el tag NFC — te permite probar todo
(Android y iPhone) sin esperar a que lleguen los tags físicos.

## 7. Cuando lleguen los tags NFC

1. Instala una app gratuita para escribir tags, por ejemplo **"NFC Tools"**
   (disponible para Android y iPhone).
2. Por cada equipo, crea un registro tipo **"URL/URI"** (formato NDEF) con la
   URL exacta: `https://TU-USUARIO.github.io/inventario-nfc/?id=ID-DEL-EQUIPO`.
3. Graba esa URL en el tag y pégalo en el equipo correspondiente.
4. Prueba tocando el tag con ambos tipos de celular (Android/iPhone) antes
   de instalarlo definitivamente.

Los tags NTAG213/215/216 (los más comunes) tienen espacio de sobra para una
URL corta como esta, así que no hay problema de capacidad.

## Notas para la presentación a la junta

- La app funciona **offline-parcial**: si un equipo ya se consultó antes,
  queda guardado en el celular; si no hay señal al enviar un formulario, se
  guarda localmente y se sincroniza solo cuando vuelve la señal. Vale la pena
  mencionar esto explícitamente si en la presa hay zonas sin cobertura móvil.
- Todo el stack es gratuito o de muy bajo costo para esta fase beta
  (GitHub Pages gratis, Google Sheets gratis, n8n con capa gratuita/trial).
  Si el proyecto avanza a producción con más equipos y usuarios, esto es
  el momento de evaluar una base de datos real y, posiblemente, sí involucrar
  a TI para una versión más robusta.

## Ideas para después del beta (no incluidas todavía)

- Adjuntar fotos desde el Formulario de Reporte.
- Autenticación simple del técnico (hoy el nombre se escribe a mano).
- Panel para que supervisores vean reportes de alta prioridad en tiempo real.
- Generar automáticamente las etiquetas/QR de impresión para cada equipo.
