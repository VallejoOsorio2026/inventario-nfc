/**
 * CONFIGURACIÓN
 * -------------
 * Este es el único archivo que necesitas tocar para conectar la app
 * a n8n cuando esté lista. Mientras tanto, USE_DEMO_DATA=true hace que
 * la app funcione con datos de ejemplo locales (data/equipos-demo.json),
 * así puedes probar TODO el flujo de menús sin depender de nada externo.
 */
const CONFIG = {
  // Cuando tengas tu instancia de n8n, pega aquí la URL base de tus webhooks.
  // Ejemplo: "https://tuempresa.app.n8n.cloud/webhook"
  N8N_BASE_URL: null,

  // true  -> usa data/equipos-demo.json (funciona sin internet, ideal para probar ya)
  // false -> consulta a n8n (requiere N8N_BASE_URL configurado)
  USE_DEMO_DATA: true,

  // Nombre de la app (se usa en el manifest / título)
  APP_NAME: "Inventario NFC",
};
