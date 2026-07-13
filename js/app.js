/**
 * INVENTARIO NFC — lógica de la app
 * ----------------------------------
 * Todo el menú es una sola página (SPA) que se pinta con JS.
 * El tag NFC solo abre una URL como:
 *   https://usuario.github.io/inventario-nfc/?id=BOMBA-01
 * y esta app lee el parámetro "id" para saber qué equipo mostrar.
 */

// ---------- Utilidades ----------
const $app = document.getElementById("app");
const $statusBar = document.getElementById("status-bar");
const $nameplate = document.getElementById("nameplate");

function getEquipoIdFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

function nowISO() {
  return new Date().toISOString();
}

// ---------- Estado de navegación ----------
// Pila simple de pantallas. Cada pantalla es { screen, data }.
let navStack = [{ screen: "menu-principal" }];
let currentEquipo = null;

function goTo(screen, data = {}) {
  navStack.push({ screen, data });
  render();
}
function goBack() {
  if (navStack.length > 1) navStack.pop();
  render();
}

// ---------- Carga de datos del equipo ----------
async function cargarEquipo(id) {
  const cacheKey = `equipo_cache_${id}`;

  // 1) Modo demo: leer del JSON local del proyecto
  if (CONFIG.USE_DEMO_DATA) {
    try {
      const res = await fetch("data/equipos-demo.json");
      const all = await res.json();
      const equipo = all[id];
      if (equipo) {
        localStorage.setItem(cacheKey, JSON.stringify(equipo));
        return { equipo, offline: false };
      }
      return { equipo: null, offline: false };
    } catch (e) {
      return leerCache(cacheKey);
    }
  }

  // 2) Modo real: pedir a n8n
  if (!CONFIG.N8N_BASE_URL) {
    console.warn("N8N_BASE_URL no configurado. Revisa js/config.js");
    return leerCache(cacheKey);
  }

  try {
    const res = await fetch(`${CONFIG.N8N_BASE_URL}/equipo?id=${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error("respuesta no OK");
    const equipo = await res.json();
    localStorage.setItem(cacheKey, JSON.stringify(equipo));
    return { equipo, offline: false };
  } catch (e) {
    // Sin conexión o n8n no disponible: usar la última copia guardada
    return leerCache(cacheKey);
  }
}

function leerCache(cacheKey) {
  const cached = localStorage.getItem(cacheKey);
  if (cached) return { equipo: JSON.parse(cached), offline: true };
  return { equipo: null, offline: true, sinCache: true };
}

// ---------- Cola de envíos pendientes (offline) ----------
function getPending() {
  return JSON.parse(localStorage.getItem("pendingSubmissions") || "[]");
}
function savePending(list) {
  localStorage.setItem("pendingSubmissions", JSON.stringify(list));
}
function queueSubmission(tipo, payload) {
  const list = getPending();
  list.push({ tipo, payload, creado: nowISO() });
  savePending(list);
  renderStatusBar();
}

async function enviar(tipo, payload) {
  // tipo: "rutero" | "reporte"
  if (CONFIG.USE_DEMO_DATA || !CONFIG.N8N_BASE_URL) {
    // En modo demo no hay backend real: simplemente encolamos para mostrar el flujo.
    queueSubmission(tipo, payload);
    return { ok: true, offline: true };
  }
  try {
    const res = await fetch(`${CONFIG.N8N_BASE_URL}/${tipo}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("respuesta no OK");
    return { ok: true, offline: false };
  } catch (e) {
    queueSubmission(tipo, payload);
    return { ok: true, offline: true };
  }
}

async function sincronizarPendientes() {
  if (CONFIG.USE_DEMO_DATA || !CONFIG.N8N_BASE_URL) return;
  const list = getPending();
  if (!list.length) return;
  const restantes = [];
  for (const item of list) {
    try {
      const res = await fetch(`${CONFIG.N8N_BASE_URL}/${item.tipo}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (!res.ok) throw new Error("no OK");
    } catch (e) {
      restantes.push(item);
    }
  }
  savePending(restantes);
  renderStatusBar();
}

// ---------- Barra de estado (online / offline / pendientes) ----------
function renderStatusBar() {
  const pendientes = getPending().length;
  const online = navigator.onLine;
  $statusBar.className = "status-bar" + (online ? "" : " offline");
  $statusBar.innerHTML = `
    <span class="status-dot"></span>
    <span>${online ? "En línea" : "Sin conexión — se guarda localmente"}</span>
    ${pendientes ? `<span class="pending-badge">${pendientes} pendiente(s)</span>` : ""}
  `;
}

window.addEventListener("online", () => { renderStatusBar(); sincronizarPendientes(); });
window.addEventListener("offline", renderStatusBar);

// ---------- Nameplate (placa del equipo) ----------
function renderNameplate() {
  if (!currentEquipo) { $nameplate.style.display = "none"; return; }
  $nameplate.style.display = "block";
  $nameplate.innerHTML = `
    <p class="eyebrow">Equipo</p>
    <p class="equipo-id">${currentEquipo.id_equipo || "—"}</p>
    <p class="equipo-nombre">${currentEquipo.nombre || ""}</p>
    <p class="equipo-ubicacion">📍 ${currentEquipo.ubicacion || "Ubicación no registrada"}</p>
  `;
}

// ---------- Render principal ----------
function render() {
  const top = navStack[navStack.length - 1];
  renderStatusBar();
  renderNameplate();

  switch (top.screen) {
    case "menu-principal": return renderMenuPrincipal();
    case "info-equipo": return renderInfoEquipo();
    case "bom": return renderBOM();
    case "datasheet": return renderDatasheet();
    case "otros-info": return renderOtros(currentEquipo?.otros_info);
    case "repuestos": return renderRepuestos();
    case "historial": return renderHistorial();
    case "otros-repuestos": return renderOtros(null, "No hay información adicional de repuestos registrada.");
    case "reporte-ruta": return renderReporteRuta();
    case "form-rutero": return renderFormRutero();
    case "reporte": return renderReporte();
    case "form-reporte": return renderFormReporte();
    case "sin-equipo": return renderSinEquipo();
    default: return renderMenuPrincipal();
  }
}

function backButton() {
  return `<button class="back-btn" onclick="goBack()">← Volver</button>`;
}

// ---------- Pantalla: sin equipo detectado ----------
function renderSinEquipo() {
  $app.innerHTML = `
    <p class="screen-title">Sin equipo detectado</p>
    <div class="empty-state">
      Este enlace no trae un ID de equipo válido (falta <code>?id=...</code>).<br><br>
      Escanea el tag NFC del equipo o abre un enlace de prueba, por ejemplo:<br>
      <code>?id=BOMBA-01</code>
    </div>
  `;
}

// ---------- 0. Menú Principal ----------
function renderMenuPrincipal() {
  $app.innerHTML = `
    <p class="screen-title">Menú principal</p>
    <ul class="menu-list">
      <li class="menu-item" onclick="goTo('info-equipo')">
        <span class="menu-num">1</span> Información del Equipo <span class="menu-arrow">›</span>
      </li>
      <li class="menu-item" onclick="goTo('repuestos')">
        <span class="menu-num">2</span> Repuestos <span class="menu-arrow">›</span>
      </li>
      <li class="menu-item variant-route" onclick="goTo('reporte-ruta')">
        <span class="menu-num">3</span> Reporte de Ruta <span class="menu-arrow">›</span>
      </li>
      <li class="menu-item variant-report" onclick="goTo('reporte')">
        <span class="menu-num">4</span> Reporte <span class="menu-arrow">›</span>
      </li>
    </ul>
  `;
}

// ---------- 1. Información del Equipo ----------
function renderInfoEquipo() {
  $app.innerHTML = `
    <p class="screen-title">1. Información del equipo</p>
    <ul class="menu-list">
      <li class="menu-item" onclick="goTo('bom')"><span class="menu-num">1.1</span> BOM (Bill of Materials) <span class="menu-arrow">›</span></li>
      <li class="menu-item" onclick="goTo('datasheet')"><span class="menu-num">1.2</span> DataSheet <span class="menu-arrow">›</span></li>
      <li class="menu-item" onclick="goTo('otros-info')"><span class="menu-num">1.3</span> Otros <span class="menu-arrow">›</span></li>
    </ul>
    ${backButton()}
  `;
}

function renderBOM() {
  const bom = currentEquipo?.bom || [];
  $app.innerHTML = `
    <p class="screen-title">1.1 BOM — ${currentEquipo?.id_equipo || ""}</p>
    ${bom.length ? bom.map(i => `
      <div class="info-card">
        <h4>${i.item}</h4>
        <p>${i.descripcion || ""}</p>
        <span class="qty">${i.cantidad ?? ""} ${i.unidad || ""}</span>
      </div>
    `).join("") : `<div class="empty-state">No hay BOM registrado para este equipo.</div>`}
    ${backButton()}
  `;
}

function renderDatasheet() {
  const url = currentEquipo?.datasheet_url;
  $app.innerHTML = `
    <p class="screen-title">1.2 DataSheet — ${currentEquipo?.id_equipo || ""}</p>
    ${url
      ? `<div class="info-card"><p>Ficha técnica del equipo (PDF).</p><a class="link-btn" href="${url}" target="_blank" rel="noopener">📄 Abrir DataSheet</a></div>`
      : `<div class="empty-state">No hay DataSheet cargado para este equipo.</div>`}
    ${backButton()}
  `;
}

// ---------- 2. Repuestos ----------
function renderRepuestos() {
  $app.innerHTML = `
    <p class="screen-title">2. Repuestos</p>
    <ul class="menu-list">
      <li class="menu-item" onclick="goTo('historial')"><span class="menu-num">2.1</span> Historial de procedimientos/Materiales <span class="menu-arrow">›</span></li>
      <li class="menu-item" onclick="goTo('otros-repuestos')"><span class="menu-num">2.2</span> Otros <span class="menu-arrow">›</span></li>
    </ul>
    ${backButton()}
  `;
}

function renderHistorial() {
  const historial = currentEquipo?.historial || [];
  $app.innerHTML = `
    <p class="screen-title">2.1 Historial — ${currentEquipo?.id_equipo || ""}</p>
    ${historial.length ? historial.slice().reverse().map(h => `
      <div class="info-card">
        <h4>${h.fecha} · ${h.tipo}</h4>
        <p>${h.descripcion || ""}</p>
        ${h.material_utilizado && h.material_utilizado !== "N/A" ? `<p>Material: ${h.material_utilizado}</p>` : ""}
        ${h.tecnico ? `<p>Técnico: ${h.tecnico}</p>` : ""}
      </div>
    `).join("") : `<div class="empty-state">Sin historial registrado todavía.</div>`}
    ${backButton()}
  `;
}

function renderOtros(texto, mensajeVacio = "No hay información adicional registrada.") {
  $app.innerHTML = `
    <p class="screen-title">Otros</p>
    <div class="info-card"><p style="color:var(--text)">${texto || mensajeVacio}</p></div>
    ${backButton()}
  `;
}

// ---------- 3. Reporte de Ruta ----------
function renderReporteRuta() {
  $app.innerHTML = `
    <p class="screen-title">3. Reporte de Ruta</p>
    <ul class="menu-list">
      <li class="menu-item variant-route" onclick="goTo('form-rutero')"><span class="menu-num">3.1</span> Formulario de seguimiento <span class="menu-arrow">›</span></li>
    </ul>
    ${backButton()}
  `;
}

function renderFormRutero() {
  $app.innerHTML = `
    <p class="screen-title">3.1 Formulario de seguimiento (Rutero)</p>
    <form id="form-rutero-el">
      <div class="form-field">
        <label>Nombre del técnico</label>
        <input type="text" name="tecnico" required placeholder="Tu nombre">
      </div>

      <div class="form-field">
        <label>Estado general del equipo</label>
        <div class="seg-toggle" data-field="estado_general">
          <button type="button" class="active" data-value="Bueno">Bueno</button>
          <button type="button" data-value="Regular">Regular</button>
          <button type="button" data-value="Malo">Malo</button>
        </div>
      </div>

      <div class="check-row"><span>¿Ruido anormal?</span>
        <div class="seg-toggle" data-field="ruido_anormal">
          <button type="button" data-value="No" class="active">No</button>
          <button type="button" data-value="Sí">Sí</button>
        </div>
      </div>
      <div class="check-row"><span>¿Fugas visibles?</span>
        <div class="seg-toggle" data-field="fugas">
          <button type="button" data-value="No" class="active">No</button>
          <button type="button" data-value="Sí">Sí</button>
        </div>
      </div>
      <div class="check-row"><span>¿Vibración normal?</span>
        <div class="seg-toggle" data-field="vibracion_normal">
          <button type="button" data-value="Sí" class="active">Sí</button>
          <button type="button" data-value="No">No</button>
        </div>
      </div>

      <div class="form-field">
        <label>Observaciones</label>
        <textarea name="observaciones" placeholder="Detalles adicionales de la ronda..."></textarea>
      </div>

      <button type="submit" class="submit-btn">Enviar seguimiento</button>
    </form>
    ${backButton()}
  `;
  wireSegToggles();
  document.getElementById("form-rutero-el").addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleFormSubmit(e.target, "rutero");
  });
}

// ---------- 4. Reporte ----------
function renderReporte() {
  $app.innerHTML = `
    <p class="screen-title">4. Reporte</p>
    <ul class="menu-list">
      <li class="menu-item variant-report" onclick="goTo('form-reporte')"><span class="menu-num">4.1</span> Formulario de Reporte <span class="menu-arrow">›</span></li>
    </ul>
    ${backButton()}
  `;
}

function renderFormReporte() {
  $app.innerHTML = `
    <p class="screen-title">4.1 Formulario de Reporte</p>
    <form id="form-reporte-el">
      <div class="form-field">
        <label>Nombre del técnico</label>
        <input type="text" name="tecnico" required placeholder="Tu nombre">
      </div>

      <div class="form-field">
        <label>Tipo de reporte</label>
        <select name="tipo_reporte">
          <option>Falla</option>
          <option>Anomalía</option>
          <option>Sugerencia</option>
          <option>Otro</option>
        </select>
      </div>

      <div class="form-field">
        <label>Prioridad</label>
        <div class="seg-toggle" data-field="prioridad">
          <button type="button" data-value="Baja" class="active">Baja</button>
          <button type="button" data-value="Media">Media</button>
          <button type="button" data-value="Alta">Alta</button>
          <button type="button" data-value="Urgente">Urgente</button>
        </div>
      </div>

      <div class="form-field">
        <label>Descripción</label>
        <textarea name="descripcion" required placeholder="¿Qué pasó? Sé específico..."></textarea>
      </div>

      <div class="form-field">
        <label>Acción tomada (opcional)</label>
        <textarea name="accion_tomada" placeholder="¿Hiciste algo al respecto?"></textarea>
      </div>

      <button type="submit" class="submit-btn">Enviar reporte</button>
    </form>
    ${backButton()}
  `;
  wireSegToggles();
  document.getElementById("form-reporte-el").addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleFormSubmit(e.target, "reporte");
  });
}

// ---------- Helpers de formularios ----------
function wireSegToggles() {
  document.querySelectorAll(".seg-toggle").forEach((group) => {
    group.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        group.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });
  });
}

function readSegValue(form, field) {
  const group = form.querySelector(`.seg-toggle[data-field="${field}"]`);
  if (!group) return null;
  const active = group.querySelector("button.active");
  return active ? active.dataset.value : null;
}

async function handleFormSubmit(form, tipo) {
  const fd = new FormData(form);
  const payload = {
    timestamp: nowISO(),
    id_equipo: currentEquipo?.id_equipo || getEquipoIdFromURL(),
    tecnico: fd.get("tecnico") || "",
  };

  if (tipo === "rutero") {
    payload.estado_general = readSegValue(form, "estado_general");
    payload.ruido_anormal = readSegValue(form, "ruido_anormal");
    payload.fugas = readSegValue(form, "fugas");
    payload.vibracion_normal = readSegValue(form, "vibracion_normal");
    payload.observaciones = fd.get("observaciones") || "";
  } else {
    payload.tipo_reporte = fd.get("tipo_reporte");
    payload.prioridad = readSegValue(form, "prioridad");
    payload.descripcion = fd.get("descripcion") || "";
    payload.accion_tomada = fd.get("accion_tomada") || "";
  }

  const result = await enviar(tipo, payload);
  mostrarToast(
    result.offline
      ? "Guardado localmente. Se enviará automáticamente cuando haya señal."
      : "Enviado correctamente.",
    result.offline ? "" : "success"
  );
  form.reset();
  setTimeout(() => goBack(), 900);
}

function mostrarToast(msg, variant = "") {
  const el = document.createElement("div");
  el.className = `toast ${variant}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// ---------- Arranque ----------
async function init() {
  document.title = CONFIG.APP_NAME;
  const id = getEquipoIdFromURL();
  if (!id) {
    navStack = [{ screen: "sin-equipo" }];
    render();
    return;
  }
  const { equipo, offline, sinCache } = await cargarEquipo(id);
  currentEquipo = equipo;
  render();
  if (offline) {
    mostrarToast(
      sinCache
        ? "Sin conexión y sin datos guardados de este equipo todavía."
        : "Sin conexión — mostrando la última copia guardada."
    );
  }
  sincronizarPendientes();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
}

init();
