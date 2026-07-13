# Especificación de workflows de n8n

Esto describe exactamente qué debe hacer cada workflow: disparador, pasos y forma
del JSON de entrada/salida. Como tu jefe ya conoce n8n, probablemente le sea más
rápido construir esto directo en la UI que importar un JSON — por eso esta
especificación es la fuente de verdad. También dejamos un ejemplo de JSON
importable en `workflow-ejemplo-rutero.json` como punto de partida.

**Antes que nada:** conecta una hoja de Google Sheets (usa las plantillas en
`/sheets-template`) como una sola hoja de cálculo con 5 pestañas: `Equipos`,
`BOM`, `Historial`, `RuteroRespuestas`, `ReporteRespuestas`.

**Importante — CORS:** como el navegador del celular va a llamar a n8n directo
desde `https://usuario.github.io`, en cada nodo Webhook hay que abrir
"Options" → **Allowed Origins (CORS)** y poner `*` (o el dominio exacto de
GitHub Pages). Si no se hace esto, el celular va a mostrar error de red al
enviar los formularios aunque el workflow esté bien.

---

## 1. Workflow "Consultar equipo" (GET /webhook/equipo)

**Disparador:** Nodo *Webhook*, método `GET`, path `equipo`.

**Entrada esperada:** query string `?id=BOMBA-01` (llega en `$json.query.id`).

**Pasos:**
1. **Webhook** (GET, path `equipo`, Respond: "Using Respond to Webhook Node")
2. **Google Sheets — Read** hoja `Equipos`, filtrar filas donde `id_equipo` = `{{$json.query.id}}`
3. **Google Sheets — Read** hoja `BOM`, filtrar filas donde `id_equipo` = `{{$json.query.id}}`
4. **Google Sheets — Read** hoja `Historial`, filtrar filas donde `id_equipo` = `{{$json.query.id}}`
5. **Code** (JavaScript) — combina los 3 resultados anteriores en un solo objeto:
   ```js
   const equipo = $('Google Sheets - Equipos').first().json;
   const bom = $('Google Sheets - BOM').all().map(i => i.json);
   const historial = $('Google Sheets - Historial').all().map(i => i.json);
   return [{ json: { ...equipo, bom, historial } }];
   ```
6. **Respond to Webhook** — devuelve el JSON del paso anterior.

**Salida esperada (debe verse EXACTAMENTE así para que la app la entienda):**
```json
{
  "id_equipo": "BOMBA-01",
  "nombre": "Bomba de enfriamiento principal",
  "ubicacion": "Casa de máquinas - Nivel 1",
  "tipo": "Bomba centrífuga",
  "datasheet_url": "https://drive.google.com/...",
  "otros_info": "Instalada en 2019...",
  "bom": [ { "item": "Sello mecánico", "descripcion": "...", "cantidad": 1, "unidad": "pza" } ],
  "historial": [ { "fecha": "2026-03-12", "tipo": "Mantenimiento preventivo", "descripcion": "...", "material_utilizado": "...", "tecnico": "..." } ]
}
```

---

## 2. Workflow "Guardar Rutero" (POST /webhook/rutero)

**Disparador:** Nodo *Webhook*, método `POST`, path `rutero`.

**Entrada esperada (body JSON que manda la app):**
```json
{
  "timestamp": "2026-07-13T15:22:00.000Z",
  "id_equipo": "BOMBA-01",
  "tecnico": "J. Ramírez",
  "estado_general": "Bueno",
  "ruido_anormal": "No",
  "fugas": "No",
  "vibracion_normal": "Sí",
  "observaciones": "Todo en orden."
}
```

**Pasos:**
1. **Webhook** (POST, path `rutero`)
2. **Google Sheets — Append Row** en hoja `RuteroRespuestas`, mapeando cada campo del body a su columna (mismos nombres de columna que el CSV de la plantilla).
3. **Respond to Webhook** — responde `{ "ok": true }` con status 200.

---

## 3. Workflow "Guardar Reporte" (POST /webhook/reporte)

**Disparador:** Nodo *Webhook*, método `POST`, path `reporte`.

**Entrada esperada:**
```json
{
  "timestamp": "2026-07-13T15:22:00.000Z",
  "id_equipo": "BOMBA-01",
  "tecnico": "J. Ramírez",
  "tipo_reporte": "Falla",
  "prioridad": "Alta",
  "descripcion": "Ruido anormal en el rodamiento.",
  "accion_tomada": "Se reportó a supervisor."
}
```

**Pasos:**
1. **Webhook** (POST, path `reporte`)
2. **Google Sheets — Append Row** en hoja `ReporteRespuestas`.
3. *(Opcional pero recomendado)* Después del Append, agregar un nodo de notificación (Email / Slack / Telegram) si `prioridad` es `"Alta"` o `"Urgente"`, para que un supervisor se entere al instante. Esto es justo el tipo de cosa en la que n8n brilla.
4. **Respond to Webhook** — responde `{ "ok": true }`.

---

## Conectar la app con estos workflows

Una vez que los 3 workflows estén activos, copia la URL base de tus webhooks
(algo como `https://tuempresa.app.n8n.cloud/webhook`) y pégala en
`js/config.js`:

```js
const CONFIG = {
  N8N_BASE_URL: "https://tuempresa.app.n8n.cloud/webhook",
  USE_DEMO_DATA: false,
  APP_NAME: "Inventario NFC",
};
```

Con `USE_DEMO_DATA: false`, la app empieza a consultar y guardar datos reales
en vez de usar `data/equipos-demo.json`.
