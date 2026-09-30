/**
 * Uptime Aurora - Frontend Application Core
 */

const state = {
  token: localStorage.getItem("uptime_aurora_token") || null,
  user: null,
  monitors: [],
  selectedMonitorId: null,
  selectedMonitorData: null,
  notifications: [],
  statusPages: [],
  incidents: [],
  filterText: "",
  filterStatus: "all",
  ws: null,
  wsConnected: false,
  chartInstance: null,
  theme: localStorage.getItem("uptime_aurora_theme") || "dark",
  lang: localStorage.getItem("uptime_aurora_lang") || "es",
  timezone: null,
  appVersion: null
};

// Initialize Theme
document.documentElement.setAttribute("data-theme", state.theme);

// --- Internacionalización (es | en) ---
// The app source is English; Spanish mode swaps the visible labels.
const I18N_ES = {
  "Live": "En vivo",
  "Connecting": "Conectando",
  "Connecting...": "Conectando...",
  "Local time": "Hora local",
  "Last check": "Última verificación:",
  "ago": "atrás",
  "Add New Monitor": "Agregar Nuevo Monitor",
  "Status Pages": "Páginas de Estado",
  "Network Map": "Mapa de Red",
  "Network Map Title": "Mapa de Red — Estado Global",
  "No monitors with coordinates.": "No hay monitores con coordenadas asignadas.",
  "Notifications": "Notificaciones",
  "Settings & Backup": "Ajustes y Respaldo",
  "Sign Out": "Cerrar sesión",
  "Help": "Ayuda",
  "Search monitors...": "Buscar monitores...",
  "All": "Todos",
  "Up": "Activo",
  "Down": "Caído",
  "Pending": "Pendiente",
  "Status": "Estado",
  "Paused": "Pausado",
  "No monitors found.": "No se encontraron monitores.",
  "Sign in to manage your monitors": "Inicia sesión para gestionar tus monitores",
  "Username": "Usuario",
  "Password": "Contraseña",
  "Sign In": "Iniciar sesión",
  "Welcome to": "Bienvenido a",
  "Create your master administrator account": "Crea tu cuenta de administrador principal",
  "Admin Username": "Usuario administrador",
  "Confirm Password": "Confirmar contraseña",
  "Create Account & Get Started": "Crear cuenta y comenzar",
  "Welcome back": "Bienvenido de nuevo",
  "Invalid credentials": "Credenciales inválidas",
  "Setup failed": "Error al configurar",
  "Passwords do not match": "Las contraseñas no coinciden",
  "Admin account created successfully!": "¡Cuenta de administrador creada con éxito!",
  "No Monitor Selected": "Ningún monitor seleccionado",
  "Select a monitor from the left sidebar or create a new monitor to start tracking availability.": "Selecciona un monitor de la barra lateral o crea uno nuevo para comenzar a monitorear disponibilidad.",
  "Add Your First Monitor": "Agregar tu primer monitor",
  "Check Interval: ": "Intervalo de verificación: ",
  "Host: ": "Equipo: ",
  "Check Now": "Verificar ahora",
  "Resume": "Reanudar",
  "Pause": "Pausar",
  "Edit": "Editar",
  "Delete Monitor": "Eliminar monitor",
  "Push URL (Heartbeat Endpoint)": "URL Push (Endpoint de heartbeat)",
  "Ping this URL via cron or curl to keep service UP": "Haz ping a esta URL vía cron o curl para mantener el servicio activo",
  "Copy URL": "Copiar URL",
  "Uptime (24h)": "Disponibilidad (24h)",
  "Uptime (30d)": "Disponibilidad (30d)",
  "Avg Response (24h)": "Respuesta promedio (24h)",
  "SSL Certificate": "Certificado SSL",
  "Days": "Días",
  "Expired": "Expirado",
  "View Certificate": "Ver certificado",
  "Fetching certificate details...": "Obteniendo detalles del certificado...",
  "Close": "Cerrar",
  "Expires in": "Vence en",
  "left": "restantes",
  "Valid": "Válido",
  "Issuer": "Emisor",
  "Subject": "Sujeto",
  "Subject Alternative Names (SAN)": "Nombres alternativos del sujeto (SAN)",
  "Valid From (notBefore)": "Válido desde (notBefore)",
  "Valid To (notAfter)": "Válido hasta (notAfter)",
  "Signature Algorithm": "Algoritmo de firma",
  "Serial Number": "Número de serie",
  "Certificate unavailable": "Certificado no disponible",
  "Recent Checks (Last 60 Heartbeats)": "Verificaciones recientes (últimos 60 heartbeats)",
  "Total Checks: ": "Total de verificaciones: ",
  "Response Time History (ms)": "Historial de tiempo de respuesta (ms)",
  "Response Time (ms)": "Tiempo de respuesta (ms)",
  "Service is DOWN": "Servicio CAÍDO",
  "Response: ": "Respuesta: ",
  "Running check...": "Ejecutando verificación...",
  "Check finished: ": "Verificación finalizada: ",
  "Monitor paused": "Monitor pausado",
  "Monitor resumed": "Monitor reanudado",
  "Monitor deleted": "Monitor eliminado",
  "Are you sure you want to permanently delete this monitor and its heartbeats?": "¿Seguro que deseas eliminar permanentemente este monitor y sus heartbeats?",
  "Push URL copied to clipboard!": "¡URL Push copiada al portapapeles!",
  "Edit Monitor": "Editar monitor",
  "Monitor Type": "Tipo de monitor",
  "TCP Port": "Puerto TCP",
  "Ping (ICMP/Socket)": "Ping (ICMP/Socket)",
  "DNS Resolution": "Resolución DNS",
  "Keyword Search (HTTP)": "Búsqueda por palabra clave (HTTP)",
  "Push (Heartbeat Inverso)": "Push (Heartbeat inverso)",
  "Friendly Name": "Nombre amigable",
  "URL / Hostname": "URL / Hostname",
  "Hostname / IP": "Hostname / IP",
  "Port": "Puerto",
  "Keyword to Match": "Palabra clave a buscar",
  "Record Type": "Tipo de registro",
  "Custom DNS Server (Optional)": "Servidor DNS personalizado (opcional)",
  "Interval (Sec)": "Intervalo (seg)",
  "Retries": "Reintentos",
  "Timeout (Sec)": "Tiempo de espera (seg)",
  "Advanced Options (HTTP Method, Headers, Status Codes)": "Opciones avanzadas (método HTTP, headers, códigos de estado)",
  "HTTP Method": "Método HTTP",
  "Accepted Status Codes": "Códigos de estado aceptados",
  "Headers (JSON)": "Headers (JSON)",
  "Request Body": "Cuerpo de la petición",
  "Cancel": "Cancelar",
  "Save Changes": "Guardar cambios",
  "Create Monitor": "Crear monitor",
  "Monitor updated successfully": "Monitor actualizado con éxito",
  "Monitor created successfully": "Monitor creado con éxito",
  "Notification Channels": "Canales de notificación",
  "+ Add Channel": "+ Agregar canal",
  "No notification channels set up yet. Add Discord, Telegram, Slack, Webhook, SMTP, or MQTT.": "Aún no hay canales de notificación configurados. Agrega Discord, Telegram, Slack, Webhook, SMTP o MQTT.",
  "Applied to all monitors": "Aplicado a todos los monitores",
  "Custom": "Personalizado",
  "Test": "Probar",
  "Add Notification Channel": "Agregar canal de notificación",
"Notification Type": "Tipo de notificación",
  "Generic Webhook (HTTP POST)": "Webhook genérico (POST HTTP)",
  "MQTT Broker": "Servidor MQTT",
  "MQTT Host": "Servidor MQTT (Host)",
  "MQTT Port": "Puerto MQTT",
  "MQTT Username": "Usuario MQTT",
  "MQTT Password": "Contraseña MQTT",
  "MQTT Topic": "Topic MQTT",
  "MQTT QoS": "QoS MQTT",
  "Client ID (Optional)": "ID de cliente (opcional)",
  "Connect to secure broker (TLS)": "Conectar al broker seguro (TLS)",
  "Webhook URL": "URL del webhook",
  "Bot Token (from @BotFather)": "Token del bot (de @BotFather)",
  "Chat ID or @channel": "Chat ID o @canal",
  "Auto-detect Chat ID": "Detectar Chat ID",
  "Send a message or /start to your bot in Telegram, then click Auto-detect.": "Envía un mensaje o /start a tu bot en Telegram y luego haz clic en Detectar.",
  "Message Thread ID (Optional for Forum Topics)": "Message Thread ID (opcional para temas de foro)",
  "SMTP Host": "Servidor SMTP",
  "Username / From": "Usuario / Remitente",
  "To Email": "Correo destinatario",
  "Back": "Volver",
  "Save Channel": "Guardar canal",
  "Notification channel saved": "Canal de notificación guardado",
  "Please enter your Telegram Bot Token first": "Ingresa primero el token de tu bot de Telegram",
  "Fetching Telegram updates...": "Obteniendo actualizaciones de Telegram...",
  "No recent chats found. Send /start to your bot in Telegram first!": "No se encontraron chats recientes. ¡Envía /start a tu bot en Telegram primero!",
  "Click a chat to auto-fill ID:": "Haz clic en un chat para autocompletar el ID:",
  "Found": "Se encontraron",
  "chat(s)": "chat(s)",
  "Test notification sent successfully!": "¡Notificación de prueba enviada con éxito!",
  "Test failed: ": "Prueba fallida: ",
  "Sending test notification...": "Enviando notificación de prueba...",
  "Channel deleted": "Canal eliminado",
  "Delete this notification channel?": "¿Eliminar este canal de notificación?",
  "Selected Chat ID: ": "Chat ID seleccionado: ",
  "Public Status Pages": "Páginas de estado públicas",
  "+ New Status Page": "+ Nueva página de estado",
  "No status pages yet. Create a public status page for your users.": "Aún no hay páginas de estado. Crea una página de estado pública para tus usuarios.",
  "Public uptime status": "Estado de disponibilidad público",
  "View Page": "Ver página",
  "Create Status Page": "Crear página de estado",
  "URL Slug": "Slug de URL",
  "Page Title": "Título de la página",
  "Description (Optional)": "Descripción (opcional)",
  "Theme": "Tema",
  "Dark Theme": "Tema oscuro",
  "Light Theme": "Tema claro",
  "Create Page": "Crear página",
  "Status Page created successfully!": "¡Página de estado creada con éxito!",
  "Status page deleted": "Página de estado eliminada",
  "Delete this status page?": "¿Eliminar esta página de estado?",
  "Appearance": "Apariencia",
  "Dashboard Theme": "Tema del panel",
  "🌙 Dark Mode": "🌙 Modo oscuro",
  "☀️ Light Mode": "☀️ Modo claro",
  "Backup & Restore": "Respaldo y restauración",
  "Export or import your monitors, notifications, and status pages configuration.": "Exporta o importa la configuración de monitores, notificaciones y páginas de estado.",
  "Export JSON Backup": "Exportar respaldo JSON",
  "Import JSON Backup": "Importar respaldo JSON",
  "Version:": "Versión:",
  "Engine:": "Motor:",
  "FastAPI + Asyncio Engine": "Motor FastAPI + Asyncio",
  "Database:": "Base de datos:",
  "SQLite (WAL Mode)": "SQLite (modo WAL)",
  "Importing backup...": "Importando respaldo...",
  "Backup imported successfully!": "¡Respaldo importado con éxito!",
  "Service": "Servicio",
  "is now": "ahora está",
  "UP 🟢": "ACTIVO 🟢",
  "DOWN 🔴": "CAÍDO 🔴",
  "UP": "ACTIVO",
  "DOWN": "CAÍDO",
  "PENDING": "PENDIENTE",
  "PAUSED": "PAUSADO",
  "UNKNOWN": "DESCONOCIDO",
  "Response: ": "Respuesta: ",
  "Language": "Idioma",
  "Language:": "Idioma:",
  "Timezone": "Zona horaria",
  "Timezone:": "Zona horaria:",
  "Save": "Guardar",
  "Global Language": "Idioma global",
  "Used by public status pages and scheduler notifications.": "Se usa en las páginas de estado públicas y en las notificaciones del scheduler.",
  "Global language updated": "Idioma global actualizado",
  "Uptime (7d)": "Disponibilidad (7d)",
  "Latency p50 (24h)": "Latencia p50 (24h)",
  "Latency p95 (24h)": "Latencia p95 (24h)",
  "Latency p95 (7d)": "Latencia p95 (7d)",
  "Protocol": "Protocolo",
  "Alerts & Tags": "Alertas y Etiquetas",
  "Tags (comma separated)": "Etiquetas (separadas por coma)",
  "Slow Threshold (ms)": "Umbral de lentitud (ms)",
  "SSL Warn (days)": "Aviso SSL (días)",
  "Schedule (Only Monitor During This Window)": "Horario (solo monitorear durante esta ventana)",
  "Enable time-based monitoring schedule": "Habilitar horario de monitoreo por tiempo",
  "Start Hour (24h)": "Hora de inicio (24h)",
  "End Hour (24h)": "Hora de fin (24h)",
  "Active Days": "Días activos",
  "Network Location & Data Retention": "Ubicación de red y retención de datos",
  "Region / Location (shown on the Network Map)": "Región / ubicación (visible en el mapa de red)",
  "Latitude": "Latitud",
  "Longitude": "Longitud",
  "Hour (24h)": "Hora (24h)",
  "Heartbeat Retention (days)": "Retención de heartbeats (días)",
  "Global Heartbeat Retention (days)": "Retención global de heartbeats (días)",
  "No monitors with coordinates.": "No hay monitores con coordenadas asignadas.",
  "Notifications for ": "Notificaciones para ",
  "Close": "Cerrar",
  "Default channels are applied to all monitors automatically. Assign extra channels to this monitor only.": "Los canales predeterminados se aplican automáticamente a todos los monitores. Asigna canales adicionales solo a este monitor.",
  "No notification channels configured.": "No hay canales de notificación configurados.",
  "Default": "Predeterminado",
  "Channel assigned to monitor": "Canal asignado al monitor",
  "Channel removed from monitor": "Canal eliminado del monitor",
  "Assign notification channels to this monitor": "Asignar canales de notificación a este monitor",
  "Show SSL certificate badges": "Mostrar insignias del certificado SSL",
  "Display remaining SSL validity (green/amber/red) for HTTPS monitors.": "Muestra la validez restante del SSL (verde/ámbar/rojo) de los monitores HTTPS.",
  "Edit Status Page": "Editar página de estado",
  "Status page not found": "Página de estado no encontrada",
  "Status Page updated successfully!": "¡Página de estado actualizada con éxito!",
  "Change Password": "Cambiar contraseña",
  "Current Password": "Contraseña actual",
  "New Password": "Nueva contraseña",
  "Confirm New Password": "Confirmar nueva contraseña",
  "Update Password": "Actualizar contraseña",
  "New passwords do not match": "Las nuevas contraseñas no coinciden",
  "Password updated successfully": "Contraseña actualizada con éxito",
  "User Management": "Gestión de usuarios",
  "Create and manage user accounts, roles, and access.": "Crea y gestiona cuentas de usuario, roles y accesos.",
  "Manage Users": "Gestionar usuarios",
  "Maintenance Windows": "Ventanas de mantenimiento",
  "Suppress alerts for selected monitors during scheduled periods.": "Suprime alertas de los monitores seleccionados durante períodos programados.",
  "Manage Maintenance": "Gestionar mantenimiento",
  "Audit Log": "Registro de auditoría",
  "Review recent logins and administrative actions.": "Revisa los inicios de sesión recientes y acciones administrativas.",
  "View Audit Log": "Ver registro de auditoría",
  "Create New User": "Crear nuevo usuario",
  "Password (min 6)": "Contraseña (mín 6)",
  "Admin": "Administrador",
  "Active": "Activo",
  "Create": "Crear",
  "Disabled": "Deshabilitado",
  "You": "Tú",
  "Disable": "Deshabilitar",
  "Enable": "Habilitar",
  "Revoke Admin": "Revocar administrador",
  "Make Admin": "Hacer administrador",
  "User created successfully": "Usuario creado con éxito",
  "User updated": "Usuario actualizado",
  "Schedule Maintenance": "Programar mantenimiento",
  "-- Select monitor --": "-- Seleccionar monitor --",
  "Reason (optional)": "Motivo (opcional)",
  "No maintenance windows scheduled.": "No hay ventanas de mantenimiento programadas.",
  "Off": "Desactivado",
  "Delete": "Eliminar",
  "Maintenance window created": "Ventana de mantenimiento creada",
  "Maintenance window deleted": "Ventana de mantenimiento eliminada",
  "No audit entries yet.": "Aún no hay entradas de auditoría.",
  "Discord Webhook": "Webhook de Discord",
  "Slack Webhook": "Webhook de Slack",
  "Telegram Bot": "Bot de Telegram",
  "Email (SMTP)": "Correo (SMTP)",
  "Could not load monitor stats": "No se pudieron cargar las estadísticas del monitor"
};

const I18N_ES_ENTRIES = Object.keys(I18N_ES).sort((a, b) => b.length - a.length);

function t(str) {
  if (state.lang !== "es" || !str) return str;
  return I18N_ES[str] || str;
}

function applyI18n(html) {
  if (typeof html !== "string") return html;

  // Protect code-bearing attributes, element identifiers and the product brand
  // name (Uptime Aurora) so dictionary replacements never corrupt handlers
  // (onclick), ids, labels or the brand itself in any language.
  const protectedTokens = [];
  const protect = (match) => {
    protectedTokens.push(match);
    return `\u0000${protectedTokens.length - 1}\u0000`;
  };

  let clean = html;
  clean = clean.replace(/\s+on(?:click|change|submit|input|load|select)="[^"]*"/g, protect);
  clean = clean.replace(/\s+id="[^"]*"/g, protect);
  clean = clean.replace(/\s+for="[^"]*"/g, protect);
  clean = clean.replace(/\s+data-help-key="[^"]*"/g, protect);
  clean = clean.replace(/\bUptime Aurora\b/g, protect);

  const restore = (str) => str.replace(/\u0000(\d+)\u0000/g, (m, idx) => protectedTokens[+idx]);

  if (state.lang === "es") {
    let out = I18N_ES_ENTRIES.reduce((res, en) => res.split(en).join(I18N_ES[en]), clean);
    return restore(out);
  }
  return restore(clean);
}

// --- API Helpers ---
async function apiCall(endpoint, method = "GET", body = null, isFormData = false) {
  const headers = {};
  if (state.token) {
    headers["Authorization"] = `Bearer ${state.token}`;
  }
  if (!isFormData && body) {
    headers["Content-Type"] = "application/json";
  }

  const options = { method, headers };
  if (body) {
    options.body = isFormData ? body : JSON.stringify(body);
  }

  const res = await fetch(endpoint, options);
  if (res.status === 401) {
    state.token = null;
    localStorage.removeItem("uptime_aurora_token");
    renderApp();
    throw new Error("Unauthorized");
  }

  if (res.headers.get("content-type")?.includes("application/json")) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "API Request Failed");
    return data;
  }

  if (!res.ok) throw new Error("API Request Failed");
  return res;
}

// --- Notifications Toast ---
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const colors = {
    info: "bg-cyan-600 text-white",
    success: "bg-emerald-600 text-white",
    error: "bg-rose-600 text-white",
    warning: "bg-amber-600 text-white"
  };

  const toast = document.createElement("div");
  toast.className = `px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 transform transition-all duration-300 translate-y-2 opacity-0 ${colors[type] || colors.info}`;
  toast.innerHTML = `<span>${escapeHtml(t(message))}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.remove("translate-y-2", "opacity-0");
  }, 10);

  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-2");
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// --- WebSocket Connection ---
function initWebSocket() {
  if (state.ws) {
    state.ws.close();
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}/api/ws`;

  state.ws = new WebSocket(wsUrl);

  state.ws.onopen = () => {
    state.wsConnected = true;
    updateWsBadge();
  };

  state.ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      handleWsEvent(msg.event, msg.data);
    } catch (e) {
      console.error("WS Parse Error", e);
    }
  };

  state.ws.onclose = () => {
    state.wsConnected = false;
    updateWsBadge();
    setTimeout(initWebSocket, 4000);
  };
}

function updateWsBadge() {
  const badge = document.getElementById("ws-status-badge");
  if (badge) {
    if (state.wsConnected) {
      badge.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span> <span class="text-xs text-emerald-400 font-medium">${t('Live')}</span>`;
    } else {
      badge.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> <span class="text-xs text-rose-400 font-medium">${t('Connecting...')}</span>`;
    }
  }
}

function handleWsEvent(eventType, data) {
  if (eventType === "heartbeat") {
    // Update monitor status and last ping
    const monitor = state.monitors.find(m => m.id === data.monitor_id);
    if (monitor) {
      monitor.status = data.status;
      monitor.last_ping_ms = data.ping;
      monitor.last_check_time = data.timestamp;
      if (data.cert_expiry_days !== undefined) {
        monitor.cert_expiry_days = data.cert_expiry_days;
      }
      if (!monitor.recent_heartbeats) monitor.recent_heartbeats = [];
      monitor.recent_heartbeats.push(data);
      if (monitor.recent_heartbeats.length > 50) monitor.recent_heartbeats.shift();

      renderMonitorList();
      updateTopLastCheck();

      if (state.selectedMonitorId === monitor.id) {
        loadMonitorDetails(monitor.id, false);
      }
    }
  } else if (eventType === "status_change") {
    const isUp = data.new_status === 1;
    showToast(`${t('Service')} ${data.monitor_name} ${t('is now')} ${isUp ? t('UP 🟢') : t('DOWN 🔴')}`, isUp ? 'success' : 'error');
    loadMonitors();
  } else if (["monitor_created", "monitor_updated", "monitor_deleted", "monitor_paused", "monitor_resumed"].includes(eventType)) {
    loadMonitors();
    if (state.selectedMonitorId) loadMonitorDetails(state.selectedMonitorId, false);
  }
}

// --- Data Fetching ---
async function loadMonitors() {
  try {
    const data = await apiCall("/api/monitors");
    state.monitors = data;
    renderMonitorList();
    updateTopLastCheck();
    if (state.selectedMonitorId) {
      const exists = state.monitors.some(m => m.id === state.selectedMonitorId);
      if (exists) {
        loadMonitorDetails(state.selectedMonitorId, false);
      } else {
        state.selectedMonitorId = null;
        renderMonitorDetails(null);
      }
    } else if (state.monitors.length > 0) {
      selectMonitor(state.monitors[0].id);
    } else {
      renderMonitorDetails(null);
    }
  } catch (err) {
    console.error("Failed to load monitors", err);
  }
}

async function loadMonitorDetails(monitorId, showLoading = true) {
  const monitor = state.monitors.find(m => m.id === monitorId);
  if (!monitor) return;

  let stats = {};
  try {
    stats = await apiCall(`/api/heartbeats/${monitorId}/stats`);
  } catch (err) {
    console.error("Failed to load monitor stats", err);
    showToast("Could not load monitor stats", "warning");
  }

  state.selectedMonitorData = {
    ...monitor,
    ...(stats || {})
  };
  renderMonitorDetails(state.selectedMonitorData);
}

// --- Status Helpers ---
function getStatusInfo(status) {
  switch (status) {
    case 1:
      return { label: "UP", class: "up", textClass: "text-emerald-400", bgClass: "bg-emerald-500/10 border-emerald-500/30" };
    case 0:
      return { label: "DOWN", class: "down", textClass: "text-rose-400", bgClass: "bg-rose-500/10 border-rose-500/30" };
    case 2:
      return { label: "PENDING", class: "pending", textClass: "text-amber-400", bgClass: "bg-amber-500/10 border-amber-500/30" };
    case 3:
      return { label: "PAUSED", class: "paused", textClass: "text-gray-400", bgClass: "bg-gray-500/10 border-gray-500/30" };
    default:
      return { label: "UNKNOWN", class: "paused", textClass: "text-gray-400", bgClass: "bg-gray-500/10 border-gray-500/30" };
  }
}

function getHeartbeatClass(status) {
  switch (status) {
    case 1: return "heartbeat-up";
    case 0: return "heartbeat-down";
    case 2: return "heartbeat-pending";
    case 3: return "heartbeat-paused";
    default: return "heartbeat-paused";
  }
}

// --- Time Helpers ---
// The API returns datetimes stored as UTC. Naive strings (no timezone marker)
// come from SQLite *as UTC* — JS would otherwise parse them as browser-local,
// shifting every timestamp. Treat them as UTC before formatting.
function parseTs(dt) {
  if (dt instanceof Date) return dt;
  if (typeof dt === "string" && dt.trim() && !/Z$|[+-]\d{2}:\d{2}$/.test(dt.trim())) {
    return new Date(dt.trim() + "Z");
  }
  return new Date(dt);
}

function getUserTimezone() {
  if (state.timezone) return state.timezone;
  if (state.user && state.user.timezone) return state.user.timezone;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (e) {
    return "UTC";
  }
}

function formatInTz(dt, formatOpts) {
  const d = parseTs(dt);
  if (isNaN(d.getTime())) return "—";
  const opts = Object.assign({ timeZone: getUserTimezone() }, formatOpts);
  try {
    return new Intl.DateTimeFormat([], opts).format(d);
  } catch (e) {
    return new Intl.DateTimeFormat([], Object.assign({ timeZone: "UTC" }, formatOpts)).format(d);
  }
}

function formatTimeShort(dt) {
  if (!dt) return "—";
  return formatInTz(dt, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatTimeAgo(dt) {
  if (!dt) return "—";
  const d = parseTs(dt);
  if (isNaN(d.getTime())) return "—";
  const sec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

let clockTimer = null;
let agoTimer = null;

function startTopClock() {
  const el = document.getElementById("top-clock");
  if (!el) return;
  const update = () => {
    el.textContent = formatInTz(new Date(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };
  update();
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(update, 1000);

  // Keep the relative "ago" values fresh across the top bar and sidebar
  if (agoTimer) clearInterval(agoTimer);
  agoTimer = setInterval(() => {
    updateTopLastCheck();
    const items = document.querySelectorAll("[data-ago-ts]");
    items.forEach(el => {
      const ts = el.getAttribute("data-ago-ts");
      if (ts) el.textContent = `${formatTimeAgo(ts)} ${t("ago")}`;
    });
  }, 30000);
}

function updateTopLastCheck() {
  const el = document.getElementById("top-last-check");
  if (!el) return;
  const mon = state.monitors.find(m => m.id === state.selectedMonitorId);
  if (mon && mon.last_check_time) {
    el.innerHTML = `${t("Last check")} <span class="text-cyan-300 font-medium">${formatTimeShort(mon.last_check_time)}</span> <span class="text-gray-500">(${formatTimeAgo(mon.last_check_time)} ${t("ago")})</span>`;
  } else {
    el.innerHTML = `${t("Last check")} —`;
  }
}

// --- Render UI ---
function renderApp() {
  const appContainer = document.getElementById("app");
  if (!appContainer) return;

  if (!state.token) {
    renderAuthScreen();
    return;
  }

  if (state.user && state.user.language) {
    state.lang = state.user.language === "en" ? "en" : "es";
  }

  appContainer.innerHTML = applyI18n(`
    <!-- Top Navigation Bar -->
    <header class="glass-panel rounded-none border-t-0 border-x-0 px-6 py-3 flex items-center justify-between sticky top-0 z-30 shadow-md">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="font-bold text-lg leading-tight brand-glow">Uptime Aurora</h1>
            <span class="px-1.5 py-0.5 rounded border border-cyan-600/50 bg-cyan-500/10 text-[10px] font-semibold text-cyan-400">${state.appVersion ? `v${state.appVersion}` : ''}</span>
          </div>
          <p class="text-[11px] text-gray-400">Monitoreo De Servicios de Red</p>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <!-- Live WS Badge -->
        <div id="ws-status-badge" class="px-3 py-1 rounded-full bg-gray-800/80 border border-gray-700 flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-gray-500"></span>
          <span class="text-xs text-gray-400 font-medium">Connecting</span>
        </div>

        <!-- Live Clock -->
        <div class="hidden md:flex flex-col items-end px-3 py-1 rounded-lg bg-gray-800/70 border border-gray-700" title="${t('Local time')}">
          <span id="top-clock" class="text-sm font-mono font-semibold text-cyan-300 leading-tight">--:--:--</span>
          <span id="top-last-check" class="text-[10px] text-gray-400 leading-tight whitespace-nowrap">${t("Last check")} —</span>
        </div>

        <!-- Action Buttons -->
        <button onclick="openAddMonitorModal()" class="px-4 py-2 bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-600 hover:to-cyan-700 text-white font-medium text-sm rounded-lg shadow-lg shadow-emerald-500/20 transition flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
          Add New Monitor
        </button>

        <button onclick="openStatusPagesModal()" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-2">
          <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
          Status Pages
        </button>

        <button onclick="openNetworkMapModal()" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-2" title="${t('Network Map')}">
          <svg class="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>
          Network Map
        </button>

        <button onclick="openNotificationsModal()" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-2">
          <svg class="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
          Notifications
        </button>

        <select id="lang-select" onchange="setLanguage(this.value)" class="px-2.5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium rounded-lg border border-gray-700 transition cursor-pointer" title="${t('Language')}">
          <option value="es" ${state.lang === 'es' ? 'selected' : ''}>Español</option>
          <option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option>
        </select>

        <button onclick="openCreditsModal()" class="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition" title="Créditos">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
        </button>

        <button onclick="openHelpModal()" class="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition" title="${t('Help')}">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </button>

        <button onclick="openSettingsModal()" class="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition" title="Settings & Backup">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
        </button>

        <button onclick="logout()" class="p-2 bg-gray-800 hover:bg-rose-900/50 text-gray-400 hover:text-rose-300 rounded-lg border border-gray-700 transition" title="Sign Out">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
        </button>
      </div>
    </header>

    <!-- Main Workspace Area -->
    <div class="flex flex-1 overflow-hidden" style="height: calc(100vh - 61px);">
      <!-- Sidebar / Monitors List -->
      <aside class="w-80 md:w-96 border-r border-gray-800 flex flex-col bg-gray-900/40">
        <!-- Search and Filters -->
        <div class="p-3 border-b border-gray-800 space-y-2">
          <div class="relative">
            <input
              type="text"
              id="monitor-search"
              placeholder="Search monitors..."
              oninput="handleSearch(this.value)"
              class="w-full pl-9 pr-3 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 placeholder-gray-400 focus:outline-none focus:border-cyan-500"
            />
            <svg class="w-4 h-4 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          </div>

          <div class="flex items-center gap-1 overflow-x-auto text-xs py-0.5">
            <button onclick="setFilterStatus('all')" id="tab-filter-all" class="px-2.5 py-1 rounded-md bg-cyan-600 text-white font-medium">All</button>
            <button onclick="setFilterStatus('up')" id="tab-filter-up" class="px-2.5 py-1 rounded-md text-gray-400 hover:text-gray-200">Up</button>
            <button onclick="setFilterStatus('down')" id="tab-filter-down" class="px-2.5 py-1 rounded-md text-gray-400 hover:text-gray-200">Down</button>
            <button onclick="setFilterStatus('paused')" id="tab-filter-paused" class="px-2.5 py-1 rounded-md text-gray-400 hover:text-gray-200">Paused</button>
          </div>
        </div>

        <!-- List container -->
        <div id="monitors-list" class="flex-1 overflow-y-auto p-2 space-y-1.5">
          <!-- Monitor items populated dynamically -->
        </div>
      </aside>

      <!-- Main Monitor Details Panel -->
      <main id="monitor-details-container" class="flex-1 overflow-y-auto p-6">
        <!-- Loaded dynamically -->
      </main>
    </div>
  `);

  initWebSocket();
  startTopClock();
  updateTopLastCheck();
  loadMonitors();
}

// --- Auth & Setup Screen ---
async function renderAuthScreen() {
  const appContainer = document.getElementById("app");
  if (!appContainer) return;

  // Check if initial setup is needed
  try {
    const setupData = await apiCall("/api/auth/setup-check");
    if (setupData.need_setup) {
      renderSetupWizard();
      return;
    }
  } catch (err) {
    console.error("Setup check error", err);
  }

  // Render Login Screen
  appContainer.innerHTML = applyI18n(`
    <div class="min-h-screen flex items-center justify-center p-4">
      <div class="w-full max-w-md glass-panel p-8 shadow-2xl border border-gray-800">
        <div class="text-center mb-8">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center text-white shadow-xl shadow-cyan-500/20 mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 class="text-2xl font-bold brand-glow">Uptime Aurora</h2>
          <p class="text-sm text-gray-400 mt-1">Sign in to manage your monitors</p>
        </div>

        <form id="login-form" onsubmit="handleLogin(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">Username</label>
            <input type="text" id="login-username" required class="w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500" placeholder="admin" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">Password</label>
            <input type="password" id="login-password" required class="w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500" placeholder="••••••••" />
          </div>

          <button type="submit" class="w-full py-3 bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-700 hover:to-emerald-700 text-white font-semibold rounded-lg shadow-lg shadow-cyan-500/25 transition">
            Sign In
          </button>
        </form>
      </div>
    </div>
  `);
}

function renderSetupWizard() {
  const appContainer = document.getElementById("app");
  if (!appContainer) return;

  appContainer.innerHTML = applyI18n(`
    <div class="min-h-screen flex items-center justify-center p-4">
      <div class="w-full max-w-md glass-panel p-8 shadow-2xl border border-gray-800">
        <div class="text-center mb-6">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center text-white shadow-xl shadow-cyan-500/20 mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 class="text-2xl font-bold brand-glow">Welcome to Uptime Aurora</h2>
          <p class="text-sm text-gray-400 mt-1">Create your master administrator account</p>
        </div>

        <form id="setup-form" onsubmit="handleSetup(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">Admin Username</label>
            <input type="text" id="setup-username" required minlength="3" class="w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:border-cyan-500" placeholder="admin" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">Password</label>
            <input type="password" id="setup-password" required minlength="6" class="w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:border-cyan-500" placeholder="••••••••" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">Confirm Password</label>
            <input type="password" id="setup-password-confirm" required minlength="6" class="w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:border-cyan-500" placeholder="••••••••" />
          </div>

          <button type="submit" class="w-full py-3 bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-600 hover:to-cyan-700 text-white font-semibold rounded-lg shadow-lg shadow-emerald-500/25 transition">
            Create Account & Get Started
          </button>
        </form>
      </div>
    </div>
  `);
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById("login-username").value;
  const password = document.getElementById("login-password").value;

  try {
    const data = await apiCall("/api/auth/login", "POST", { username, password });
    state.token = data.access_token;
    state.user = data.user;
    state.appVersion = data.app_version || null;
    state.lang = data.user.language === "en" ? "en" : "es";
    state.timezone = data.user.timezone || null;
    localStorage.setItem("uptime_aurora_token", data.access_token);
    localStorage.setItem("uptime_aurora_lang", state.lang);
    showToast(`${t('Welcome back')}, ${data.user.username}!`, "success");
    renderApp();
  } catch (err) {
    showToast(err.message || "Invalid credentials", "error");
  }
}

async function handleSetup(e) {
  e.preventDefault();
  const username = document.getElementById("setup-username").value;
  const password = document.getElementById("setup-password").value;
  const confirm = document.getElementById("setup-password-confirm").value;

  if (password !== confirm) {
    showToast("Passwords do not match", "error");
    return;
  }

  try {
    const data = await apiCall("/api/auth/setup", "POST", { username, password });
    state.token = data.access_token;
    state.user = data.user;
    state.appVersion = data.app_version || null;
    state.lang = data.user.language === "en" ? "en" : "es";
    state.timezone = data.user.timezone || null;
    localStorage.setItem("uptime_aurora_token", data.access_token);
    localStorage.setItem("uptime_aurora_lang", state.lang);
    showToast("Admin account created successfully!", "success");
    renderApp();
  } catch (err) {
    showToast(err.message || "Setup failed", "error");
  }
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("uptime_aurora_token");
  if (state.ws) state.ws.close();
  renderApp();
}

// --- Search & Filters ---
function handleSearch(val) {
  state.filterText = val.toLowerCase();
  renderMonitorList();
}

function setFilterStatus(status) {
  state.filterStatus = status;
  ["all", "up", "down", "paused"].forEach(s => {
    const el = document.getElementById(`tab-filter-${s}`);
    if (el) {
      if (s === status) {
        el.className = "px-2.5 py-1 rounded-md bg-cyan-600 text-white font-medium";
      } else {
        el.className = "px-2.5 py-1 rounded-md text-gray-400 hover:text-gray-200";
      }
    }
  });
  renderMonitorList();
}

// --- Render Monitor List ---
function renderMonitorList() {
  const container = document.getElementById("monitors-list");
  if (!container) return;

  const filtered = state.monitors.filter(m => {
    const matchesText = !state.filterText || m.name.toLowerCase().includes(state.filterText) || (m.url && m.url.toLowerCase().includes(state.filterText));
    if (!matchesText) return false;

    if (state.filterStatus === "up") return m.status === 1;
    if (state.filterStatus === "down") return m.status === 0;
    if (state.filterStatus === "paused") return m.status === 3 || !m.active;
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = applyI18n(`
      <div class="text-center py-10 px-4 text-gray-500 text-sm">
        <svg class="w-10 h-10 mx-auto mb-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        No monitors found.
      </div>
    `);
    return;
  }

  container.innerHTML = applyI18n(filtered.map(m => {
    const isSelected = m.id === state.selectedMonitorId;
    const statusInfo = getStatusInfo(m.status);
    const recentHbs = m.recent_heartbeats ? m.recent_heartbeats.slice(-25) : [];

    return `
      <div
        onclick="selectMonitor(${m.id})"
        class="p-3 rounded-xl cursor-pointer border transition-all duration-150 ${isSelected ? 'bg-gray-800 border-cyan-500 shadow-md' : 'bg-gray-900/60 border-gray-800 hover:bg-gray-800/80 hover:border-gray-700'}"
      >
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-2 truncate">
            <span class="status-dot ${statusInfo.class}"></span>
            <span class="font-semibold text-sm truncate ${isSelected ? 'text-cyan-300' : 'text-gray-200'}">${escapeHtml(m.name)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-xs font-mono px-1.5 py-0.5 rounded ${statusInfo.bgClass} ${statusInfo.textClass} font-semibold">
              ${m.last_ping_ms !== null && m.last_ping_ms !== undefined ? `${Math.round(m.last_ping_ms)} ms` : t(statusInfo.label)}
            </span>
            <button
              type="button"
              title="Edit / Editar"
              onclick="event.stopPropagation(); openEditMonitorModal(${m.id});"
              class="p-1.5 rounded-lg text-gray-400 hover:text-cyan-300 hover:bg-gray-700/60 border border-gray-700 transition"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between text-[11px] text-gray-400 mb-2">
          <span class="uppercase tracking-wider font-semibold text-gray-500">${m.type}${m.tags ? ` <span class="text-cyan-400 normal-case">· ${escapeHtml(m.tags)}</span>` : ''}</span>
          <span class="flex items-center gap-2">
            ${m.region ? `<span class="text-[10px] text-emerald-400 font-medium flex items-center gap-1 normal-case"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>${escapeHtml(m.region)}</span>` : ''}
            <span>${m.uptime_24h !== undefined ? `${m.uptime_24h}%` : '100%'}</span>
          </span>
        </div>

        <div class="flex items-center justify-between text-[10px] text-gray-500 mb-1.5">
          <span class="flex items-center gap-1">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <span class="font-mono">${formatTimeShort(m.last_check_time)}</span>
          </span>
          <span data-ago-ts="${m.last_check_time || ''}">${formatTimeAgo(m.last_check_time)} ${t("ago")}</span>
        </div>

        <!-- Mini Heartbeat Bar -->
        <div class="heartbeat-bar-container">
          ${renderMiniHeartbeats(recentHbs)}
        </div>
      </div>
    `;
  }).join(""));
}

function renderMiniHeartbeats(hbs) {
  if (!hbs || hbs.length === 0) {
    return Array(20).fill(0).map(() => `<div class="heartbeat-bar heartbeat-paused opacity-20"></div>`).join("");
  }
  return hbs.map(hb => {
    const hbClass = getHeartbeatClass(hb.status);
    return `<div class="heartbeat-bar ${hbClass}" title="${hb.ping ? hb.ping + 'ms' : ''} - ${escapeHtml(hb.msg || '')}"></div>`;
  }).join("");
}

function selectMonitor(monitorId) {
  state.selectedMonitorId = monitorId;
  renderMonitorList();
  updateTopLastCheck();
  loadMonitorDetails(monitorId);
}

// --- Render Monitor Details Main Panel ---
function renderMonitorDetails(data) {
  const container = document.getElementById("monitor-details-container");
  if (!container) return;

  if (!data) {
    container.innerHTML = applyI18n(`
      <div class="h-full flex flex-col items-center justify-center text-center p-8 text-gray-500">
        <div class="w-16 h-16 rounded-2xl bg-gray-800 flex items-center justify-center text-gray-400 mb-4">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
        </div>
        <h3 class="text-xl font-bold text-gray-300 mb-2">No Monitor Selected</h3>
        <p class="max-w-md text-sm text-gray-400 mb-6">Select a monitor from the left sidebar or create a new monitor to start tracking availability.</p>
        <button onclick="openAddMonitorModal()" class="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-cyan-600 text-white font-medium rounded-lg shadow-lg">
          Add Your First Monitor
        </button>
      </div>
    `);
    return;
  }

  const statusInfo = getStatusInfo(data.status);
  const isPaused = data.status === 3 || !data.active;
  const hbs = data.heartbeats || [];

  container.innerHTML = applyI18n(`
    <!-- Top Header & Actions -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-800">
      <div>
        <div class="flex items-center gap-3 mb-1">
          <span class="status-dot ${statusInfo.class} scale-125"></span>
          <h2 class="text-2xl font-extrabold text-white">${escapeHtml(data.name)}</h2>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${statusInfo.bgClass} ${statusInfo.textClass} border">
            ${t(statusInfo.label)}
          </span>
          <span class="px-2 py-0.5 rounded bg-gray-800 text-gray-300 text-xs font-mono uppercase">
            ${data.type}
          </span>
        </div>
        <div class="text-xs text-gray-400 flex items-center gap-2">
          ${data.url ? `<a href="${escapeHtml(data.url)}" target="_blank" rel="noopener noreferrer" class="text-cyan-400 hover:underline flex items-center gap-1">${escapeHtml(data.url)} <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg></a>` : `<span>Host: ${data.url || 'N/A'}</span>`}
          <span>•</span>
          <span>Check Interval: ${data.interval}s</span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center gap-2 flex-wrap">
        <button onclick="triggerCheckNow(${data.id})" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-1.5" title="Check Now">
          <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          Check Now
        </button>

        ${isPaused ? `
          <button onclick="resumeMonitor(${data.id})" class="px-3 py-2 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 text-sm font-medium rounded-lg border border-emerald-700 transition flex items-center gap-1.5">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Resume
          </button>
        ` : `
          <button onclick="pauseMonitor(${data.id})" class="px-3 py-2 bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 text-sm font-medium rounded-lg border border-amber-700 transition flex items-center gap-1.5">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Pause
          </button>
        `}

        <button onclick="openEditMonitorModal(${data.id})" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-1.5">
          <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
          Edit
        </button>

        <button onclick="openMonitorNotificationsModal(${data.id})" class="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-medium rounded-lg border border-gray-700 transition flex items-center gap-1.5" title="Assign notification channels to this monitor">
          <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
          Notifications
        </button>

        <button onclick="deleteMonitor(${data.id})" class="p-2 bg-gray-800 hover:bg-rose-900/50 text-gray-400 hover:text-rose-400 rounded-lg border border-gray-700 transition" title="Delete Monitor">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    </div>

    <!-- Push Monitor Instructions (if type is push) -->
    ${data.type === 'push' ? `
      <div class="mt-6 p-4 rounded-xl bg-cyan-950/40 border border-cyan-800/60">
        <div class="flex items-center justify-between mb-2">
          <h4 class="font-semibold text-cyan-300 text-sm flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Push URL (Heartbeat Endpoint)
          </h4>
          <span class="text-xs text-gray-400">Ping this URL via cron or curl to keep service UP</span>
        </div>
        <div class="flex items-center gap-2">
          <input type="text" readonly value="${window.location.origin}/api/push/${data.push_token}" class="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-xs font-mono text-gray-300 select-all" id="push-url-input" />
          <button onclick="copyPushUrl()" class="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium rounded-lg">Copy URL</button>
        </div>
      </div>
    ` : ''}

    <!-- Key Metrics Cards Grid -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
      <div class="glass-panel p-4">
        <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Uptime (24h)</span>
        <div class="text-2xl font-bold mt-1 ${data.uptime_24h >= 99 ? 'text-emerald-400' : (data.uptime_24h >= 90 ? 'text-amber-400' : 'text-rose-400')}">
          ${data.uptime_24h !== undefined ? data.uptime_24h : 100}%
        </div>
      </div>

      <div class="glass-panel p-4">
        <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Uptime (30d)</span>
        <div class="text-2xl font-bold mt-1 ${data.uptime_30d >= 99 ? 'text-emerald-400' : (data.uptime_30d >= 90 ? 'text-amber-400' : 'text-rose-400')}">
          ${data.uptime_30d !== undefined ? data.uptime_30d : 100}%
        </div>
      </div>

      <div class="glass-panel p-4">
        <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Avg Response (24h)</span>
        <div class="text-2xl font-bold text-cyan-400 mt-1">
          ${data.avg_ping_24h ? `${data.avg_ping_24h} ms` : (data.last_ping_ms ? `${Math.round(data.last_ping_ms)} ms` : 'N/A')}
        </div>
      </div>

<div class="glass-panel p-4">
          <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">SSL Certificate</span>
          <div class="text-lg font-bold mt-1 ${data.cert_expiry_days !== null && data.cert_expiry_days !== undefined ? (data.cert_expiry_days < 0 ? 'text-rose-400' : (data.cert_expiry_days < 15 ? 'text-amber-400' : 'text-emerald-400')) : 'text-gray-400'}">
            ${data.cert_expiry_days !== null && data.cert_expiry_days !== undefined ? (data.cert_expiry_days < 0 ? `${Math.abs(data.cert_expiry_days)} ${'Days'} Expired` : `${data.cert_expiry_days} ${'Days'}`) : 'N/A'}
          </div>
          ${data.type === 'http' ? `<button onclick="viewSSLCert(${data.id})" class="mt-2 px-2 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-medium rounded-md border border-gray-700 transition flex items-center gap-1" title="${(data.cert_expiry_days !== null && data.cert_expiry_days !== undefined) ? 'View Certificate Details' : 'Fetch Certificate Details'}">
              <svg class="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
              View Certificate
            </button>` : ''}
        </div>
      </div>

      <!-- Extended Metrics: 7d uptime + latency percentiles -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
        <div class="glass-panel p-4">
          <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Uptime (7d)</span>
          <div class="text-2xl font-bold mt-1 ${(data.uptime_7d ?? 100) >= 99 ? 'text-emerald-400' : ((data.uptime_7d ?? 100) >= 90 ? 'text-amber-400' : 'text-rose-400')}">
            ${data.uptime_7d !== undefined ? data.uptime_7d : 100}%
          </div>
        </div>
        <div class="glass-panel p-4">
          <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Latency p50 (24h)</span>
          <div class="text-2xl font-bold text-cyan-400 mt-1">${data.p50_24h ? `${data.p50_24h} ms` : 'N/A'}</div>
        </div>
        <div class="glass-panel p-4">
          <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Latency p95 (24h)</span>
          <div class="text-2xl font-bold text-cyan-400 mt-1">${data.p95_24h ? `${data.p95_24h} ms` : 'N/A'}</div>
        </div>
        <div class="glass-panel p-4">
          <span class="text-xs text-gray-400 uppercase tracking-wider font-medium">Latency p95 (7d)</span>
          <div class="text-2xl font-bold text-cyan-400 mt-1">${data.p95_7d ? `${data.p95_7d} ms` : 'N/A'}</div>
        </div>
      </div>

      <!-- Heartbeat Bars Visualizer -->
    <div class="glass-panel p-5 mt-6">
      <div class="flex items-center justify-between mb-3">
        <h4 class="font-bold text-sm text-gray-200">Recent Checks (Last 60 Heartbeats)</h4>
        <span class="text-xs text-gray-400">Total Checks: ${data.heartbeats_count || hbs.length}</span>
      </div>
      <div class="heartbeat-bar-container" style="height: 36px;">
        ${renderInteractiveHeartbeats(hbs)}
      </div>
    </div>

    <!-- Latency History Chart -->
    <div class="glass-panel p-5 mt-6">
      <div class="flex items-center justify-between mb-4">
        <h4 class="font-bold text-sm text-gray-200">Response Time History (ms)</h4>
      </div>
      <div class="h-64 relative">
        <canvas id="pingChart"></canvas>
      </div>
    </div>
  `);

  renderChart(hbs);
}

function renderInteractiveHeartbeats(hbs) {
  if (!hbs || hbs.length === 0) {
    return Array(40).fill(0).map(() => `<div class="heartbeat-bar heartbeat-paused opacity-20"></div>`).join("");
  }

  return hbs.map(hb => {
    const hbClass = getHeartbeatClass(hb.status);
    const dateStr = hb.timestamp ? formatTimeShort(hb.timestamp) : "";
    const tooltipText = `${dateStr} | ${hb.ping ? Math.round(hb.ping) + 'ms' : '0ms'} | ${escapeHtml(hb.msg || (hb.status === 1 ? 'OK' : 'Failed'))}`;

    return `
      <div class="heartbeat-bar ${hbClass}">
        <span class="tooltip-custom">${tooltipText}</span>
      </div>
    `;
  }).join("");
}

// --- Chart.js Ping Graph ---
function renderChart(heartbeats) {
  const canvas = document.getElementById("pingChart");
  if (!canvas) return;

  if (typeof Chart === "undefined") {
    console.warn("Chart.js not loaded; skipping chart");
    return;
  }

  if (state.chartInstance) {
    state.chartInstance.destroy();
  }

  const validHbs = (heartbeats || [])
    .filter(h => h.status !== 3)
    .slice()
    .sort((a, b) => parseTs(a.timestamp) - parseTs(b.timestamp));
  const labels = validHbs.map(h => formatTimeShort(h.timestamp));
  const data = validHbs.map(h => (h.status === 0 ? null : (h.ping && h.ping > 0 ? h.ping : null)));

  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, "rgba(6, 182, 212, 0.45)");
  gradient.addColorStop(1, "rgba(6, 182, 212, 0.0)");

  const cssVars = getComputedStyle(document.documentElement);
  const chartText = (cssVars.getPropertyValue("--text-muted") || "#9ca3af").trim();
  const chartGrid = state.theme === "dark"
    ? "rgba(55, 65, 81, 0.3)"
    : "rgba(107, 114, 128, 0.2)";

  state.chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [{
        label: t("Response Time (ms)"),
        data: data,
        borderColor: "#06b6d4",
        borderWidth: 2,
        fill: true,
        backgroundColor: gradient,
        tension: 0.3,
        spanGaps: false,
        pointRadius: 2,
        pointHoverRadius: 5,
        pointBackgroundColor: "#10b981"
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#111827",
          titleColor: "#9ca3af",
          bodyColor: "#06b6d4",
          borderColor: "#374151",
          borderWidth: 1,
          padding: 10,
          displayColors: false,
          callbacks: {
            label: (context) => context.parsed.y === null ? `${t("Service is DOWN")}` : `${t("Response: ")}${context.parsed.y} ms`
          }
        }
      },
      scales: {
        x: {
          grid: { color: chartGrid },
          ticks: { color: chartText, maxTicksLimit: 8, font: { size: 10 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: chartGrid },
          ticks: { color: chartText, font: { size: 10 } }
        }
      }
    }
  });
}

// --- Monitor Actions ---
async function triggerCheckNow(id) {
  try {
showToast("Running check...", "info");
    const res = await apiCall(`/api/monitors/${state.selectedMonitorId}/check`, "POST");
    showToast(`${t("Check finished: ")}${res.result?.msg || 'OK'}`, res.result?.success ? 'success' : 'error');
    loadMonitorDetails(id, false);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function pauseMonitor(id) {
  try {
    await apiCall(`/api/monitors/${id}/pause`, "POST");
    showToast("Monitor paused", "info");
    loadMonitors();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function resumeMonitor(id) {
  try {
    await apiCall(`/api/monitors/${id}/resume`, "POST");
    showToast("Monitor resumed", "success");
    loadMonitors();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteMonitor(id) {
  if (!confirm(t("Are you sure you want to permanently delete this monitor and its heartbeats?"))) return;
  try {
    await apiCall(`/api/monitors/${id}`, "DELETE");
    showToast("Monitor deleted", "success");
    state.selectedMonitorId = null;
    loadMonitors();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function copyPushUrl() {
  const el = document.getElementById("push-url-input");
  if (el) {
    navigator.clipboard.writeText(el.value);
    showToast("Push URL copied to clipboard!", "success");
  }
}

// --- Modals Manager ---
function openModal(htmlContent, opts = {}) {
  closeModal();
  const skipI18n = !!(opts && opts.skipI18n);
  const maxWidth = (opts && opts.wide) ? "max-w-4xl" : "max-w-2xl";
  const modalContainer = document.createElement("div");
  modalContainer.id = "app-modal";
  modalContainer.className = "fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop";
  const modalHtml = `
    <div class="glass-panel w-full ${maxWidth} max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative border border-gray-700">
      <button onclick="closeModal()" class="absolute top-4 right-4 text-gray-400 hover:text-white">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
      ${htmlContent}
    </div>
  `;
  modalContainer.innerHTML = skipI18n ? modalHtml : applyI18n(modalHtml);
  document.body.appendChild(modalContainer);
}

function closeModal() {
  const modal = document.getElementById("app-modal");
  if (modal) modal.remove();
}

// --- Add / Edit Monitor Modal ---
const FIELD_HELP = {
  es: {
    type: "Define cómo se verifica el monitor. HTTP(s) prueba un sitio web por HTTP/HTTPS; TCP Port abre una conexión a un puerto; Ping envía una comprobación ICMP/Socket; DNS consulta un registro DNS; Keyword busca texto en una página HTTP; Push recibe heartbeats enviados desde fuera.",
    name: "Nombre visible del monitor que aparece en la lista, tarjetas y notificaciones. Usa un nombre descriptivo, p. ej. 'Producción Web'.",
    url: "Dirección del servicio a verificar. En HTTP(s) y Keyword usa un URL completo (https://ejemplo.com). En TCP/Ping/DNS usa hostname o IP (ejemplo.com o 1.2.3.4).",
    port: "Puerto en el que escucha el servicio. Ejemplos: 80 (HTTP), 443 (HTTPS), 3306 (MySQL), 22 (SSH).",
    protocol: "Protocolo de transporte de la verificación de puerto. TCP abre una conexión; UDP envía un datagrama y espera respuesta o error ICMP.",
    keyword: "Texto que debe aparecer en la respuesta de la página para considerar el monitor activo. Si la página responde pero no contiene el texto, el monitor se marca caído.",
    dns_type: "Tipo de registro DNS a consultar: A (IPv4), AAAA (IPv6), CNAME (alias), MX (correo), TXT (texto). El monitor queda activo si el registro existe.",
    dns_server: "Servidor DNS personalizado de consulta (opcional). Déjalo vacío para usar 8.8.8.8 y 1.1.1.1. Formato: IP, p. ej. 1.1.1.1.",
    interval: "Cada cuántos segundos se ejecuta la comprobación. Mínimo 10. Ejemplo: 60 = verifica una vez por minuto.",
    retries: "Número de intentos fallidos consecutivos antes de marcar el monitor como caído. Ayuda a evitar alarmas falsas por caídas momentáneas.",
    timeout: "Tiempo máximo de espera en segundos para que la comprobación responda antes de considerarla fallida. Cada intento usa este límite.",
    http_method: "Método HTTP de la petición: GET para consultar, POST/PUT/PATCH para enviar datos, HEAD solo encabezados, DELETE para eliminar.",
    status_codes: "Rangos o códigos de estado HTTP considerados éxito. Ejemplos: 200-299 o '200-299, 301, 302'. Si la respuesta cae fuera, el monitor se marca caído.",
    headers: "Encabezados HTTP en formato JSON que se envían con la petición (p. ej. autenticación o User-Agent). Formato: {\"Authorization\": \"Bearer ...\"}.",
    body: "Cuerpo de la petición (JSON) para métodos POST/PUT/PATCH. Se envía tal cual como datos de la petición.",
    tags: "Etiquetas libres separadas por coma para agrupar y organizar monitores, p. ej. prod, web, backend. Se usan para filtrar la lista.",
    slow_threshold: "Umbral de lentitud en milisegundos (ms). Si la respuesta tarda más, se envía una alerta 'SLOW'. Ej.: 1000 = avisar si supera 1 segundo. Vacío = deshabilitado.",
    ssl_warn: "Días antes del vencimiento del certificado SSL en que se avisa 'SSL expira en X días'. Si ya venció se envía una alerta crítica. Ej.: 14 = avisar a partir de 14 días. Vacío = deshabilitado.",
    alerts: "Sección de alertas y organización: etiquetas para agrupar, umbral de lentitud (SLOW) y aviso de vencimiento SSL.",
    schedule: "Ventana de tiempo en la que el monitor está activo. Fuera de la ventana no se hacen comprobaciones ni se envían alertas.",
    schedule_enabled: "Marca esta casilla para limitar el monitoreo a un horario específico. Desmarcada = monitoreo 24/7 ininterrumpido.",
    schedule_start: "Hora de inicio (0-23) de la ventana de monitoreo. Ej.: 9 = empieza a las 09:00 (hora local del servidor).",
    schedule_end: "Hora de fin (0-23) de la ventana de monitoreo. Si es menor que la de inicio, la ventana cruza la medianoche (22:00 → 06:00).",
    schedule_days: "Días de la semana en que se aplica la ventana de monitoreo. Marca los días deseados; por defecto todos (L-D).",
    advanced: "Opciones avanzadas de la petición HTTP: método, códigos de estado aceptados, encabezados y cuerpo. Útil para APIs con autenticación.",
    mqtt_host: "Dirección (hostname o IP) de tu servidor MQTT. Es donde se publicarán las alertas como mensajes JSON.",
    mqtt_port: "Puerto del broker MQTT. Por defecto 1883 para conexiones normales; 8883 para conexiones seguras (TLS).",
    mqtt_username: "Usuario MQTT (opcional) si tu broker requiere autenticación. Déjalo vacío si el broker es público o sin contraseña.",
    mqtt_topic: "Topic MQTT donde se publicarán las alertas, p. ej. uptime-aurora/alerts. Debe tener al menos un carácter y puede usar niveles '/'. Los suscriptores de ese topic recibirán el JSON de alerta.",
    mqtt_qos: "QoS (Quality of Service) de la publicación: 0 = a lo sumo una vez (rápido, sin confirmación), 1 = al menos una vez (confirmado), 2 = exactamente una vez (más confiable, más lento).",
    ndm: "Alerta por N-de-M fallos: el monitor solo pasa a CAÍDO cuando al menos N de los últimos M chequeos fallan. Tolerante a fallos puntuales aislados. Ej.: N=3 de M=5 = se marca caído tras 3 fallos en los últimos 5 chequeos.",
    smtp_host: "Servidor SMTP (hostname). Ej.: smtp.gmail.com, smtp.office365.com, mail.tu-dominio.com.",
    smtp_port: "Puerto del servidor SMTP. 587 para STARTTLS (recomendado), 465 para SSL/TLS, 25 para sin cifrado.",
    smtp_user: "Usuario para autenticación SMTP. Normalmente es tu dirección de correo completa.",
    smtp_pass: "Contraseña o App Password para autenticación. En Gmail usa una 'App Password' (no tu contraseña normal).",
    smtp_from: "Dirección remitente (From) que verán los destinatarios. Por defecto usa el usuario SMTP.",
    smtp_to: "Destinatarios de la alerta, separados por coma. Ej.: admin@empresa.com, ops@empresa.com",
    smtp_security: "Modo de seguridad: STARTTLS (puerto 587, actualiza conexión a TLS), SSL/TLS (puerto 465, conexión cifrada desde el inicio), None (sin cifrado, no recomendado).",
    smtp_auth: "Método de autenticación: PLAIN/LOGIN (estándar, usuario/contraseña) o XOAUTH2 (para Gmail con OAuth2).",
  },
  en: {
    type: "Defines how the monitor is checked. HTTP(s) tests a website over HTTP/HTTPS; TCP Port opens a connection to a port; Ping sends an ICMP/Socket probe; DNS queries a DNS record; Keyword looks for text in an HTTP page; Push receives heartbeats sent from outside.",
    name: "Visible monitor name shown in the list, cards and notifications. Use a descriptive name, e.g. 'Production Web'.",
    url: "Address of the service to check. For HTTP(s) and Keyword use a full URL (https://example.com). For TCP/Ping/DNS use a hostname or IP (example.com or 1.2.3.4).",
    port: "Port where the service listens. Examples: 80 (HTTP), 443 (HTTPS), 3306 (MySQL), 22 (SSH).",
    protocol: "Transport protocol for the port check. TCP opens a connection; UDP sends a datagram and waits for a reply or ICMP error.",
    keyword: "Text that must appear in the page response for the monitor to be up. If the page replies but does not contain the text, the monitor goes down.",
    dns_type: "DNS record type to query: A (IPv4), AAAA (IPv6), CNAME (alias), MX (mail), TXT (text). The monitor is up if the record exists.",
    dns_server: "Custom DNS server for the query (optional). Leave empty to use 8.8.8.8 and 1.1.1.1. Format: IP, e.g. 1.1.1.1.",
    interval: "How often the check runs in seconds. Minimum 10. Example: 60 = checks once per minute.",
    retries: "Consecutive failed attempts before the monitor is marked down. Helps avoid false alarms from brief outages.",
    timeout: "Maximum wait in seconds for the check to respond before it is considered failed. Each attempt uses this limit.",
    http_method: "HTTP method of the request: GET to read, POST/PUT/PATCH to send data, HEAD for headers only, DELETE to remove.",
    status_codes: "HTTP status codes/ranges considered success. Examples: 200-299 or '200-299, 301, 302'. If the response is outside, the monitor goes down.",
    headers: "HTTP headers in JSON format sent with the request (e.g. auth or User-Agent). Format: {\"Authorization\": \"Bearer ...\"}.",
    body: "Request body (JSON) for POST/PUT/PATCH methods. Sent as-is as request data.",
    tags: "Free-form comma separated tags to group and organize monitors, e.g. prod, web, backend. Used to filter the list.",
    slow_threshold: "Slowness threshold in milliseconds (ms). If the response takes longer, a 'SLOW' alert is sent. E.g.: 1000 = warn above 1 second. Empty = disabled.",
    ssl_warn: "Days before SSL certificate expiry when 'SSL expires in X days' is warned. If already expired, a critical alert is sent. E.g.: 14 = warn from 14 days. Empty = disabled.",
    alerts: "Alerts and organization section: tags to group, slowness threshold (SLOW) and SSL expiry warning.",
    schedule: "Time window during which the monitor is active. Outside the window no checks or alerts are performed.",
    schedule_enabled: "Check this box to limit monitoring to a specific schedule. Unchecked = 24/7 uninterrupted monitoring.",
    schedule_start: "Start hour (0-23) of the monitoring window. E.g.: 9 = starts at 09:00 (server local time).",
    schedule_end: "End hour (0-23) of the monitoring window. If lower than start, the window crosses midnight (22:00 → 06:00).",
    schedule_days: "Days of the week when the monitoring window applies. Check the desired days; all days by default (Mon-Sun).",
    advanced: "Advanced HTTP request options: method, accepted status codes, headers and body. Useful for APIs with authentication.",
    mqtt_host: "Address (hostname or IP) of your MQTT server. Alerts are published there as JSON messages.",
    mqtt_port: "MQTT broker port. Default 1883 for normal connections; 8883 for secure (TLS) connections.",
    mqtt_username: "MQTT username (optional) if your broker requires authentication. Leave empty for public / passwordless brokers.",
    mqtt_topic: "MQTT topic where alerts are published, e.g. uptime-aurora/alerts. Must have at least one character and can use '/' levels. Subscribers to that topic receive the alert JSON.",
    mqtt_qos: "QoS (Quality of Service) of the publication: 0 = at most once (fast, no ack), 1 = at least once (acknowledged), 2 = exactly once (most reliable, slower).",
    ndm: "N-of-M failure alerting: the monitor only flips to DOWN when at least N of the last M checks fail. Tolerates isolated blips. E.g. N=3 of M=5 = goes down after 3 failures in the last 5 checks.",
    smtp_host: "SMTP server hostname. E.g. smtp.gmail.com, smtp.office365.com, mail.your-domain.com.",
    smtp_port: "SMTP server port. 587 for STARTTLS (recommended), 465 for SSL/TLS, 25 for unencrypted.",
    smtp_user: "Username for SMTP authentication. Usually your full email address.",
    smtp_pass: "Password or App Password for authentication. For Gmail use an 'App Password' (not your regular password).",
    smtp_from: "From address recipients will see. Defaults to SMTP username.",
    smtp_to: "Recipient email(s), comma-separated. E.g.: admin@company.com, ops@company.com",
    smtp_security: "Security mode: STARTTLS (port 587, upgrades to TLS), SSL/TLS (port 465, encrypted from start), None (unencrypted, not recommended).",
    smtp_auth: "Authentication method: PLAIN/LOGIN (standard user/pass) or XOAUTH2 (for Gmail OAuth2).",
  }
};

function fieldHelp(key) {
  return `<span class="help-icon" data-help-key="${key}" role="button" tabindex="0" aria-label="?">?</span>`;
}

function showFieldHelp(el) {
  hideFieldHelp();
  const key = el.getAttribute("data-help-key");
  const lang = state.lang === "en" ? "en" : "es";
  const text = (FIELD_HELP[lang] && FIELD_HELP[lang][key]) || FIELD_HELP.es[key] || "";
  if (!text) return;
  const tip = document.createElement("div");
  tip.id = "ua-help-popover";
  tip.className = "help-popover";
  tip.textContent = text;

  const rect = el.getBoundingClientRect();
  document.body.appendChild(tip);
  const tw = tip.offsetWidth;
  const th = tip.offsetHeight;
  let left = rect.left + rect.width / 2 - tw / 2;
  let top = rect.bottom + 8;
  if (left + tw > window.innerWidth - 8) left = window.innerWidth - tw - 8;
  if (left < 8) left = 8;
  if (top + th > window.innerHeight - 8) top = rect.top - th - 8;
  tip.style.left = left + "px";
  tip.style.top = top + "px";
}

function hideFieldHelp() {
  const tip = document.getElementById("ua-help-popover");
  if (tip) tip.remove();
}

// --- In-App Help / Documentation ---
const HELP_DOCS = {
  es: [
    { id: "intro", title: "Introducción", body: "Uptime Aurora es un sistema de monitoreo de servicios de red que verifica periódicamente la disponibilidad y latencia de tus sitios web, servidores y servicios. El panel principal te muestra el estado de todos tus monitores en tiempo real, con historial de uptime, latencia y alertas automáticas. Cada monitor se comprueba de forma independiente según el intervalo que le configures, y el sistema te notifica por los canales que elijas cuando algo cambia de estado o se vuelve lento." },
    { id: "dashboard", title: "Panel principal (Dashboard)", body: "La barra superior contiene el acceso a todas las secciones: botón para <b>Agregar Monitor</b>, <b>Páginas de Estado</b>, <b>Notificaciones</b>, selector de <b>idioma</b> (Español/Inglés), botón de <b>Ayuda</b> (?), <b>Créditos</b>, <b>Ajustes</b> y <b>Cerrar Sesión</b>. El indicador <b>Live</b> verde confirma la conexión en tiempo real. En la columna izquierda puedes <b>buscar</b> monitores por nombre o URL y <b>filtrarlos</b> por estado (Todos / Activos / Caídos / Pausados). Cada tarjeta muestra el estado, latencia actual, uptime de 24h y una mini barra con los últimos checks. Al hacer clic en un monitor se abren sus detalles: métricas de uptime (24h/7d/30d), latencia promedio, percentiles p50/p95, días restantes del certificado SSL, barra de heartbeats interactiva y gráfico de latencia." },
    { id: "monitors", title: "Monitores", body: "Los monitores son las comprobaciones periódicas del sistema. Al crearlo eliges un <b>tipo</b>: <ul class='list-disc pl-5 space-y-1'><li><b>HTTP(s)</b>: pide una URL y valida el código de estado (p. ej. 200-299).</li><li><b>TCP Port</b>: abre una conexión TCP al host y puerto indicados.</li><li><b>Ping (ICMP/Socket)</b>: envía un ping al host (si ICMP no está disponible usa TCP al puerto 80).</li><li><b>DNS</b>: consulta un registro DNS (A, AAAA, CNAME, MX, TXT) y verifica que exista.</li><li><b>Keyword (HTTP)</b>: como HTTP, pero además verifica que la respuesta contenga un texto específico.</li><li><b>Push (Heartbeat Inverso)</b>: espera que un servicio externo envíe pings; ver sección Push.</li></ul> Campos comunes: <b>Friendly Name</b>, <b>Interval (Sec)</b> (mínimo 10), <b>Retries</b> (reintentos antes de marcar caído), <b>Timeout</b>, <b>Tags</b>, <b>Slow Threshold</b> (alerta SLOW si supera el umbral) y <b>SSL Warn (days)</b>. Sección <b>Advanced Options</b> (solo HTTP/Keyword): método, códigos de estado aceptados, headers JSON y body. Sección <b>Schedule</b>: ventana de tiempo en la que el monitor está activo. Estados posibles: <b>Activo (UP)</b>, <b>Caído (DOWN)</b>, <b>Pendiente (PENDING)</b> durante los reintentos y <b>Pausado (PAUSED)</b>." },
    { id: "monitor_actions", title: "Acciones sobre un monitor", body: "En el panel de detalles del monitor tienes: <b>Verificar ahora</b> (comprobación manual e inmediata), <b>Pausar/Reanudar</b> (detiene o reanuda el monitoreo), <b>Editar</b>, <b>Asignar notificaciones</b> (canales específicos para ese monitor) y <b>Eliminar</b> (borra el monitor y su historial). El botón <b>Limpiar historial</b> borra solo los registros de heartbeats." },
    { id: "notifications", title: "Notificaciones", body: "Los canales de notificación son la forma en que Uptime Aurora te avisa. Tipos soportados: <b>Discord</b> (webhook URL), <b>Slack</b> (webhook URL), <b>Telegram</b> (bot token de @BotFather, chat ID o @canal, thread ID opcional), <b>Email (SMTP)</b> (host, puerto, usuario, contraseña y destinatario) y <b>Webhook genérico</b> (POST a una URL). También <b>MQTT</b>: publica la alerta como JSON en un topic de tu servidor MQTT (host, puerto 1883/8883, usuario/contraseña opcionales, QoS y TLS). El suscriptor recibe un JSON con título, monitor, estado (up/down), mensaje, latencia y hora. Un canal se marca como <b>predeterminado</b>: los predeterminados se aplican automáticamente a todos los monitores. También puedes asignar canales adicionales a monitores individuales. Usa <b>Test</b> para probar un canal. Las alertas se envían en los cambios de estado (caída / recuperación), cuando un monitor supera el umbral de lentitud (SLOW) y para el vencimiento del certificado SSL." },
    { id: "status_pages", title: "Páginas de Estado", body: `Las páginas de estado son <b>páginas públicas</b> (no requieren iniciar sesión) que muestran la disponibilidad de tus servicios, ideales para compartirlas con clientes o tu equipo. Es como una página tipo "GitHub Status".
<br><br><b>Paso a paso para crear una:</b>
<ol class='list-decimal pl-5 space-y-1'>
<li>Ve al menú <b>Páginas de Estado</b> y pulsa el botón de agregar.</li>
<li>Configura el <b>Título</b> (ej. "Estado de Servicios") y la <b>Descripción</b> que verán los visitantes.</li>
<li>Escribe un <b>Slug</b>: determina la URL pública, quedará <b>${window.location.origin}/status/&lt;slug&gt;</b>. Debe ser único.</li>
<li>Elige el <b>Tema</b> (claro u oscuro) y mantén <b>Publicada</b> activado. Si lo desmarcas, la URL responde 404 y queda oculta temporalmente.</li>
<li>Selecciona los <b>monitores</b> que aparecerán. <b>Importante:</b> si dejas la lista <b>vacía</b>, se mostrarán <b>todos los monitores activos</b> automáticamente.</li>
<li>Opciones opcionales: <b>mostrar tags</b> de los monitores, <b>mostrar certificado SSL</b> (con los días restantes) y <b>CSS personalizado</b> para darle la apariencia de tu marca.</li>
<li>Guarda y comparte la URL pública.</li>
</ol>
<br><b>Qué ve el visitante en la página pública:</b> un estado general ("Todos los sistemas operativos" en verde o "Interrupción del servicio" en rojo), cada monitor con su estado activo/caído, uptime 24h y 30d, latencia, días SSL restantes y una barra con los últimos 40 checks. También se listan los <b>incidentes</b> relacionados.
<br><br><b>Detalles importantes:</b> los incidentes vinculados a una página específica solo se muestran en ella; los incidentes <b>globales</b> (sin página asignada) aparecen en todas las páginas. Si un monitor está <b>pausado</b> no se incluye en la página pública. Puedes editar, publicar/despublicar o eliminar cada página desde el panel.` },
    { id: "incidents", title: "Incidentes", body: "Los incidentes son avisos que publicas en las páginas de estado para comunicar caídas, mantenimientos o anuncios. Cada incidente tiene un <b>título</b>, <b>contenido</b>, un <b>estilo</b> visual (info, warning, danger, primary) y puede <b>fijarse</b> (pin) para mostrarse de forma destacada. Puedes asociarlo a una página de estado concreta o dejarlo global." },
    { id: "maintenance", title: "Ventanas de mantenimiento", body: "Las ventanas de mantenimiento (solo administradores) permiten suprimir las notificaciones de un monitor durante un período concreto (fecha/hora de inicio y fin) y un motivo opcional. Durante la ventana el monitor sigue comprobándose, pero no se envían alertas de cambio de estado ni de lentitud. Al terminar la ventana, las alertas se reactivan automáticamente." },
    { id: "users", title: "Gestión de usuarios", body: "Dos roles: <b>Administrador</b> (acceso completo: monitores, notificaciones, páginas de estado, ajustes, auditoría, mantenimiento y usuarios) y <b>Usuario</b> (acceso a monitores y notificaciones). Un administrador puede crear usuarios, asignar o quitar el rol de admin, y activar/desactivar cuentas. No puedes quitarte tu propio rol de admin ni desactivar tu propia cuenta. Cualquier usuario puede cambiar su contraseña en Ajustes." },
    { id: "audit", title: "Registro de auditoría", body: "El registro de auditoría (solo administradores) guarda todas las acciones importantes del sistema: quién (usuario), qué acción (login, creación, modificación, eliminación, etc.), detalle, IP y fecha/hora. Se muestran las últimas 500 entradas, de más reciente a más antigua." },
    { id: "settings", title: "Ajustes y respaldo", body: "En Ajustes puedes: <b>cambiar el tema</b> (oscuro/claro), <b>idioma de la interfaz</b> (por usuario), <b>idioma global</b> (se usa en páginas de estado públicas y notificaciones automáticas), <b>cambiar tu contraseña</b> y ver la <b>versión del sistema</b>. También está el <b>Backup</b>: <b>Exportar</b> descarga un JSON con toda la configuración (monitores, notificaciones, páginas de estado e incidentes) e <b>Importar</b> restaura ese archivo, reprogramando los monitores activos automáticamente." },
    { id: "push", title: "Push / Heartbeat inverso", body: "Un monitor tipo <b>Push</b> espera que un servicio externo (cron, backup, daemon) envíe pings periódicamente. Al crearlo verás una <b>URL de heartbeat</b> única tipo <code>/api/push/TOKEN</code> que puedes copiar e integrar en tus scripts. La URL no requiere autenticación (la seguridad está en el token). Parámetros opcionales: <code>status</code> (up/down), <code>msg</code> (mensaje) y <code>ping</code> (latencia en ms). Si el monitor no recibe un heartbeat dentro de su intervalo esperado, el sistema lo marca como caído." },
    { id: "realtime", title: "Tiempo real (WebSocket)", body: "El panel se actualiza en tiempo real sin recargar la página. El indicador <b>Live</b> en la barra superior confirma la conexión. Recibirás eventos de heartbeat (latencia y estado), cambios de estado (con notificación emergente), y creación/edición/eliminación/pausa de monitores. Si la conexión se pierde verás <b>Connecting...</b> y el sistema reconecta automáticamente." },
    { id: "how_down", title: "¿Cómo decide el sistema que algo está caído?", body: "Cuando una comprobación falla y el monitor estaba activo, el sistema no lo marca caído de inmediato: pasa a estado <b>PENDING</b> y sigue reintentando según el número de <b>Retries</b> configurado. Solo después de agotar los reintentos consecutivos lo marca como <b>caído</b> y dispara la notificación. Una comprobación exitosa reinicia el contador. Esto evita falsas alarmas por caídas momentáneas." },
    { id: "metrics", title: "Métricas", body: "El sistema calcula <b>Uptime 24h/7d/30d</b> (% de comprobaciones exitosas sobre el total), <b>latencia promedio</b>, <b>p50</b> y <b>p95</b> (percentiles de latencia) sobre los checks válidos, y los <b>días restantes del certificado SSL</b> para monitores HTTPS. La barra de heartbeats y el gráfico muestran la evolución de la latencia en el tiempo." }
  ],
  en: [
    { id: "intro", title: "Introduction", body: "Uptime Aurora is a network services monitoring system that periodically checks the availability and latency of your websites, servers and services. The main dashboard shows the real-time status of all your monitors, with uptime history, latency and automatic alerts. Each monitor is checked independently according to its configured interval, and the system notifies you through the channels you choose when something changes status or becomes slow." },
    { id: "dashboard", title: "Dashboard", body: "The top bar has access to every section: <b>Add Monitor</b>, <b>Status Pages</b>, <b>Notifications</b>, <b>language</b> selector (English/Spanish), <b>Help</b> (?), <b>Credits</b>, <b>Settings</b> and <b>Sign Out</b>. The green <b>Live</b> indicator confirms the real-time connection. In the left column you can <b>search</b> monitors by name or URL and <b>filter</b> them by status (All / Up / Down / Paused). Each card shows the status, current latency, 24h uptime and a mini bar with the latest checks. Clicking a monitor opens its details: uptime metrics (24h/7d/30d), average latency, p50/p95 percentiles, SSL certificate days left, interactive heartbeat bar and latency chart." },
    { id: "monitors", title: "Monitors", body: "Monitors are the system's periodic checks. When creating one you choose a <b>type</b>: <ul class='list-disc pl-5 space-y-1'><li><b>HTTP(s)</b>: requests a URL and validates the status code (e.g. 200-299).</li><li><b>TCP Port</b>: opens a TCP connection to the given host/port.</li><li><b>Ping (ICMP/Socket)</b>: pings the host (fallbacks to TCP port 80 when ICMP is unavailable).</li><li><b>DNS</b>: queries a DNS record (A, AAAA, CNAME, MX, TXT) and verifies it exists.</li><li><b>Keyword (HTTP)</b>: like HTTP, but also verifies the response contains a specific text.</li><li><b>Push (Reverse Heartbeat)</b>: waits for an external service to send pings; see the Push section.</li></ul> Common fields: <b>Friendly Name</b>, <b>Interval (Sec)</b> (minimum 10), <b>Retries</b> (attempts before marking down), <b>Timeout</b>, <b>Tags</b>, <b>Slow Threshold</b> (SLOW alert when above the threshold) and <b>SSL Warn (days)</b>. <b>Advanced Options</b> section (HTTP/Keyword only): method, accepted status codes, JSON headers and body. <b>Schedule</b> section: time window during which the monitor is active. Possible states: <b>Up</b>, <b>Down</b>, <b>Pending</b> during retries and <b>Paused</b>." },
    { id: "monitor_actions", title: "Monitor actions", body: "In the monitor details panel you have: <b>Check Now</b> (manual immediate check), <b>Pause/Resume</b> (stops or resumes monitoring), <b>Edit</b>, <b>Assign notifications</b> (channels specific to that monitor) and <b>Delete</b> (removes the monitor and its history). The <b>Clear Heartbeats</b> button deletes only the heartbeat records." },
    { id: "notifications", title: "Notifications", body: "Notification channels are how Uptime Aurora alerts you. Supported types: <b>Discord</b> (webhook URL), <b>Slack</b> (webhook URL), <b>Telegram</b> (bot token from @BotFather, chat ID or @channel, optional thread ID), <b>Email (SMTP)</b> (host, port, user, password and recipient), <b>Generic Webhook</b> (POST to a URL) and <b>MQTT</b> (publishes the alert as JSON on a topic of your MQTT broker: host, port 1883/8883, optional user/password, QoS and TLS). Subscribers receive a JSON with title, monitor, status (up/down), message, latency and time. A channel can be marked as <b>default</b>: defaults apply automatically to every monitor. You can also assign extra channels to individual monitors. Use <b>Test</b> to try a channel. Alerts are sent on status changes (down / recovery), when a monitor exceeds the slowness threshold (SLOW) and for SSL certificate expiration." },
    { id: "status_pages", title: "Status Pages", body: `Status pages are <b>public pages</b> (no login required) that show the availability of your services — great for sharing with customers or your team. Think of it like a "GitHub Status" page.
<br><br><b>Step by step to create one:</b>
<ol class='list-decimal pl-5 space-y-1'>
<li>Go to the <b>Status Pages</b> menu and press the add button.</li>
<li>Set the <b>Title</b> (e.g. "Service Status") and the <b>Description</b> visitors will see.</li>
<li>Enter a <b>slug</b>: it determines the public URL — it will be <b>${window.location.origin}/status/&lt;slug&gt;</b>. It must be unique.</li>
<li>Pick the <b>theme</b> (light or dark) and keep <b>Published</b> enabled. If you disable it, the URL responds 404 and the page is temporarily hidden.</li>
<li>Select the <b>monitors</b> to display. <b>Important:</b> if you leave the list <b>empty</b>, <b>all active monitors</b> are shown automatically.</li>
<li>Optional options: <b>show tags</b> of monitors, <b>show SSL certificate</b> (with days remaining) and <b>custom CSS</b> to match your brand.</li>
<li>Save and share the public URL.</li>
</ol>
<br><b>What visitors see on the public page:</b> an overall status ("All Systems Operational" in green or "Service Outage" in red), each monitor with its up/down status, 24h and 30d uptime, latency, SSL days remaining and a bar with the last 40 checks. Related <b>incidents</b> are also listed.
<br><br><b>Important details:</b> incidents linked to a specific page only show on that page; <b>global</b> incidents (no page assigned) appear on all pages. <b>Paused</b> monitors are not included on the public page. You can edit, publish/unpublish or delete each page from the panel.` },
    { id: "incidents", title: "Incidents", body: "Incidents are announcements you publish on status pages to communicate outages, maintenance or updates. Each incident has a <b>title</b>, <b>content</b>, a <b>style</b> (info, warning, danger, primary) and can be <b>pinned</b> to appear prominently. You can link it to a specific status page or keep it global." },
    { id: "maintenance", title: "Maintenance Windows", body: "Maintenance windows (administrators only) suppress notifications for a monitor during a specific period (start/end date and time) with an optional reason. During the window the monitor keeps being checked, but no status change or slowness alerts are sent. When the window ends, alerts are automatically re-enabled." },
    { id: "users", title: "User Management", body: "Two roles: <b>Administrator</b> (full access: monitors, notifications, status pages, settings, audit log, maintenance and users) and <b>User</b> (access to monitors and notifications). An administrator can create users, grant/revoke the admin role, and enable/disable accounts. You cannot remove your own admin role or disable your own account. Any user can change their password in Settings." },
    { id: "audit", title: "Audit Log", body: "The audit log (administrators only) records every important system action: who (username), what action (login, create, update, delete, etc.), detail, IP and timestamp. It shows the latest 500 entries, newest first." },
    { id: "settings", title: "Settings & Backup", body: "In Settings you can: <b>switch the theme</b> (dark/light), <b>UI language</b> (per user), <b>global language</b> (used in public status pages and automatic notifications), <b>change your password</b> and see the <b>system version</b>. There is also <b>Backup</b>: <b>Export</b> downloads a JSON with all configuration (monitors, notifications, status pages and incidents) and <b>Import</b> restores that file, automatically rescheduling active monitors." },
    { id: "push", title: "Push / Reverse Heartbeat", body: "A <b>Push</b> monitor waits for an external service (cron, backup, daemon) to send pings periodically. When created, you get a unique <b>heartbeat URL</b> like <code>/api/push/TOKEN</code> that you can copy and integrate into your scripts. The URL requires no authentication (security relies on the token). Optional parameters: <code>status</code> (up/down), <code>msg</code> (message) and <code>ping</code> (latency in ms). If no heartbeat arrives within the expected interval, the system marks the monitor down." },
    { id: "realtime", title: "Real-time (WebSocket)", body: "The dashboard updates in real time without reloading. The <b>Live</b> indicator at the top bar confirms the connection. You receive heartbeat events (latency and status), status changes (with a toast notification), and monitor create/edit/delete/pause events. If the connection drops you will see <b>Connecting...</b> and the system reconnects automatically." },
    { id: "how_down", title: "How does the system decide something is down?", body: "When a check fails and the monitor was up, the system does not mark it down immediately: it goes to <b>Pending</b> state and keeps retrying according to the configured number of <b>Retries</b>. Only after exhausting consecutive retries does it mark the monitor <b>down</b> and fire the notification. A successful check resets the counter. This prevents false alarms from momentary outages." },
    { id: "metrics", title: "Metrics", body: "The system computes <b>24h/7d/30d uptime</b> (% of successful checks over total), <b>average latency</b>, <b>p50</b> and <b>p95</b> (latency percentiles) over valid checks, and <b>SSL certificate days left</b> for HTTPS monitors. The heartbeat bar and chart show latency evolution over time." }
  ]
};

function helpDocSections(lang) {
  return HELP_DOCS[lang] || HELP_DOCS.en;
}

function openHelpModal() {
  const lang = state.lang === "en" ? "en" : "es";
  const docs = helpDocSections(lang);
  const sectionsHtml = docs.map(s => `
    <details class="bg-gray-900/80 border border-gray-800 rounded-lg p-3 text-sm mb-2">
      <summary class="font-semibold text-gray-200 cursor-pointer">${s.title}</summary>
      <div class="mt-2 text-gray-400 text-sm leading-relaxed">${s.body}</div>
    </details>
  `).join("");

  openModal(`
    <h3 class="text-xl font-bold text-white mb-1">${lang === "es" ? "Centro de Ayuda" : "Help Center"}</h3>
    <p class="text-xs text-gray-400 mb-4">${lang === "es" ? "Guía de uso del sistema: así funciona cada parte." : "System user guide: how every part works."}</p>
    ${sectionsHtml}
  `, { skipI18n: true, wide: true });
}

function openAddMonitorModal() {
  openMonitorFormModal(null);
}

function openEditMonitorModal(monitorId) {
  const monitor = state.monitors.find(m => m.id === monitorId);
  if (!monitor) return;
  openMonitorFormModal(monitor);
}

function openMonitorFormModal(monitor) {
  const isEdit = !!monitor;
  const mType = monitor?.type || "http";

  const content = `
    <h3 class="text-xl font-bold text-white mb-4">${isEdit ? 'Edit Monitor' : 'Add New Monitor'}</h3>
    <form id="monitor-form" onsubmit="handleSaveMonitor(event, ${isEdit ? monitor.id : 'null'})" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Monitor Type ${fieldHelp('type')}</label>
        <select id="m-type" onchange="handleMonitorTypeChange(this.value)" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
          <option value="http" ${mType === 'http' ? 'selected' : ''}>HTTP(s)</option>
          <option value="port" ${mType === 'port' ? 'selected' : ''}>TCP Port</option>
          <option value="ping" ${mType === 'ping' ? 'selected' : ''}>Ping (ICMP/Socket)</option>
          <option value="dns" ${mType === 'dns' ? 'selected' : ''}>DNS Resolution</option>
          <option value="keyword" ${mType === 'keyword' ? 'selected' : ''}>Keyword Search (HTTP)</option>
          <option value="push" ${mType === 'push' ? 'selected' : ''}>Push (Heartbeat Inverso)</option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Friendly Name ${fieldHelp('name')}</label>
        <input type="text" id="m-name" required value="${escapeHtml(monitor?.name || '')}" placeholder="My Production Website" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <div id="m-url-group">
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1" id="m-url-label">URL / Hostname ${fieldHelp('url')}</label>
        <input type="text" id="m-url" value="${escapeHtml(monitor?.url || '')}" placeholder="https://example.com" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <div id="m-port-group" class="${mType === 'port' ? '' : 'hidden'} grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Port ${fieldHelp('port')}</label>
          <input type="number" id="m-port" value="${monitor?.port || 80}" placeholder="80, 443, 3306" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Protocol ${fieldHelp('protocol')}</label>
          <select id="m-protocol" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
            <option value="tcp" ${(monitor?.protocol || 'tcp') === 'tcp' ? 'selected' : ''}>TCP</option>
            <option value="udp" ${(monitor?.protocol || 'tcp') === 'udp' ? 'selected' : ''}>UDP</option>
          </select>
        </div>
      </div>

      <div id="m-keyword-group" class="${mType === 'keyword' ? '' : 'hidden'}">
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Keyword to Match ${fieldHelp('keyword')}</label>
        <input type="text" id="m-keyword" value="${escapeHtml(monitor?.keyword || '')}" placeholder="Welcome, Success, OK..." class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <div id="m-dns-group" class="${mType === 'dns' ? '' : 'hidden'} grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Record Type ${fieldHelp('dns_type')}</label>
          <select id="m-dns-type" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
            <option value="A" ${monitor?.dns_resolve_type === 'A' ? 'selected' : ''}>A</option>
            <option value="AAAA" ${monitor?.dns_resolve_type === 'AAAA' ? 'selected' : ''}>AAAA</option>
            <option value="CNAME" ${monitor?.dns_resolve_type === 'CNAME' ? 'selected' : ''}>CNAME</option>
            <option value="MX" ${monitor?.dns_resolve_type === 'MX' ? 'selected' : ''}>MX</option>
            <option value="TXT" ${monitor?.dns_resolve_type === 'TXT' ? 'selected' : ''}>TXT</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Custom DNS Server (Optional) ${fieldHelp('dns_server')}</label>
          <input type="text" id="m-dns-server" value="${escapeHtml(monitor?.dns_resolve_server || '')}" placeholder="1.1.1.1, 8.8.8.8" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
      </div>

      <div class="grid grid-cols-3 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Interval (Sec) ${fieldHelp('interval')}</label>
          <input type="number" id="m-interval" required min="10" value="${monitor?.interval || 60}" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Retries ${fieldHelp('retries')}</label>
          <input type="number" id="m-retries" min="0" max="10" value="${monitor?.max_retries !== undefined ? monitor.max_retries : 1}" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Timeout (Sec) ${fieldHelp('timeout')}</label>
          <input type="number" id="m-timeout" min="1" max="120" value="${monitor?.timeout || 30}" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
      </div>

      <!-- Advanced HTTP Accordion -->
      <details class="bg-gray-900/80 border border-gray-800 rounded-lg p-3 text-sm">
        <summary class="font-semibold text-gray-300 cursor-pointer">Advanced Options (HTTP Method, Headers, Status Codes) ${fieldHelp('advanced')}</summary>
        <div class="space-y-3 pt-3">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">HTTP Method ${fieldHelp('http_method')}</label>
              <select id="m-method" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200">
                <option value="GET" ${monitor?.method === 'GET' ? 'selected' : ''}>GET</option>
                <option value="POST" ${monitor?.method === 'POST' ? 'selected' : ''}>POST</option>
                <option value="HEAD" ${monitor?.method === 'HEAD' ? 'selected' : ''}>HEAD</option>
                <option value="PUT" ${monitor?.method === 'PUT' ? 'selected' : ''}>PUT</option>
                <option value="PATCH" ${monitor?.method === 'PATCH' ? 'selected' : ''}>PATCH</option>
                <option value="DELETE" ${monitor?.method === 'DELETE' ? 'selected' : ''}>DELETE</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Accepted Status Codes ${fieldHelp('status_codes')}</label>
              <input type="text" id="m-statuscodes" value="${escapeHtml(monitor?.accepted_statuscodes || '200-299')}" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Headers (JSON) ${fieldHelp('headers')}</label>
            <textarea id="m-headers" rows="2" placeholder='{"Authorization": "Bearer ...", "User-Agent": "..."}' class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs font-mono text-gray-200">${escapeHtml(monitor?.headers || '')}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Request Body ${fieldHelp('body')}</label>
            <textarea id="m-body" rows="2" placeholder='{"key": "value"}' class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs font-mono text-gray-200">${escapeHtml(monitor?.body || '')}</textarea>
          </div>
        </div>
      </details>

      <!-- Alerts & Tags -->
      <details class="bg-gray-900/80 border border-gray-800 rounded-lg p-3 text-sm">
        <summary class="font-semibold text-gray-300 cursor-pointer">Alerts & Tags ${fieldHelp('alerts')}</summary>
        <div class="space-y-3 pt-3">
          <div>
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Tags (comma separated) ${fieldHelp('tags')}</label>
            <input type="text" id="m-tags" value="${escapeHtml(monitor?.tags || '')}" placeholder="prod, web, backend" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Slow Threshold (ms) ${fieldHelp('slow_threshold')}</label>
              <input type="number" id="m-slow-threshold" min="0" value="${monitor?.slow_threshold_ms ?? ''}" placeholder="e.g. 1000" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">SSL Warn (days) ${fieldHelp('ssl_warn')}</label>
              <input type="number" id="m-ssl-warn" min="1" value="${monitor?.ssl_warn_days ?? ''}" placeholder="e.g. 14" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            </div>
          </div>

          <!-- N-of-M failure alerting -->
          <div class="border-t border-gray-800 pt-3">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" id="m-ndm-enabled" ${monitor?.ndm_enabled ? 'checked' : ''} class="rounded bg-gray-800 border-gray-700" />
              <span class="text-gray-300">N-of-M failure alerting ${fieldHelp('ndm')}</span>
            </label>
            <p class="text-[11px] text-gray-500 mt-1">Only flip to DOWN when at least N of the last M checks fail. Tolerates occasional blips.</p>
            <div class="grid grid-cols-2 gap-3 mt-2">
              <div>
                <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Failures (N)</label>
                <input type="number" id="m-ndm-threshold" min="1" max="20" value="${monitor?.ndm_threshold ?? 3}" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Recent checks (M)</label>
                <input type="number" id="m-ndm-window" min="1" max="30" value="${monitor?.ndm_window ?? 5}" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
              </div>
            </div>
          </div>
        </div>
      </details>

      <!-- Schedule (monitoring window) -->
      <details class="bg-gray-900/80 border border-gray-800 rounded-lg p-3 text-sm">
        <summary class="font-semibold text-gray-300 cursor-pointer">Schedule (Only Monitor During This Window) ${fieldHelp('schedule')}</summary>
        <div class="space-y-3 pt-3">
          <label class="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" id="m-schedule-enabled" ${monitor?.schedule_enabled ? 'checked' : ''} class="rounded bg-gray-800 border-gray-700" />
            <span class="text-gray-300">Enable time-based monitoring schedule ${fieldHelp('schedule_enabled')}</span>
          </label>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Start Hour (24h) ${fieldHelp('schedule_start')}</label>
              <select id="m-schedule-start" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200">
                ${Array.from({length: 24}, (_, h) => `<option value="${h}" ${(monitor?.schedule_start ?? 0) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">End Hour (24h) ${fieldHelp('schedule_end')}</label>
              <select id="m-schedule-end" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200">
                ${Array.from({length: 24}, (_, h) => `<option value="${h}" ${(monitor?.schedule_end ?? 23) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1.5">Active Days ${fieldHelp('schedule_days')}</label>
            <div class="flex flex-wrap gap-2" id="m-schedule-days">
              ${(() => { const sel = new Set((monitor?.schedule_days || "1,2,3,4,5,6,7").split(",").map(s => s.trim())); const names = {1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun"}; return Object.entries(names).map(([v, label]) => `<label class="flex items-center gap-1.5"><input type="checkbox" value="${v}" ${sel.has(v) ? 'checked' : ''} class="rounded bg-gray-800 border-gray-700"><span class="text-gray-300 text-xs">${label}</span></label>`).join(""); })()}
            </div>
          </div>
        </div>
      </details>

      <!-- Network Location & Data Retention -->
      <details class="bg-gray-900/80 border border-gray-800 rounded-lg p-3 text-sm">
        <summary class="font-semibold text-gray-300 cursor-pointer">Network Location & Data Retention</summary>
        <div class="space-y-3 pt-3">
          <div>
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Region / Location (shown on the Network Map)</label>
            <input type="text" id="m-region" value="${escapeHtml(monitor?.region || '')}" placeholder="e.g. us-east-1, Quito-EC, Frankfurt" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" maxlength="50" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Latitude</label>
              <input type="number" id="m-latitude" step="any" min="-90" max="90" value="${monitor?.latitude ?? ''}" placeholder="e.g. -0.1807" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Longitude</label>
              <input type="number" id="m-longitude" step="any" min="-180" max="180" value="${monitor?.longitude ?? ''}" placeholder="e.g. -78.4678" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            </div>
          </div>
          <p class="text-[11px] text-gray-500">Leave coordinates empty to hide this monitor from the map. The region label is shown in tooltips.</p>
          <div class="border-t border-gray-800 pt-3">
            <label class="block text-xs font-semibold text-gray-400 uppercase mb-1">Heartbeat Retention (days)</label>
            <input type="number" id="m-retention-days" min="1" max="3650" value="${monitor?.retention_days ?? ''}" placeholder="Empty = use global setting" class="w-full px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200" />
            <p class="text-[11px] text-gray-500 mt-1">Override the global heartbeat retention for this monitor. Older heartbeats are purged daily.</p>
          </div>
        </div>
      </details>

      <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
        <button type="button" onclick="closeModal()" class="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium rounded-lg">Cancel</button>
        <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg shadow-lg">
          ${isEdit ? 'Save Changes' : 'Create Monitor'}
        </button>
      </div>
    </form>
  `;

  openModal(content);
}

function handleMonitorTypeChange(val) {
  const portGroup = document.getElementById("m-port-group");
  const keywordGroup = document.getElementById("m-keyword-group");
  const dnsGroup = document.getElementById("m-dns-group");
  const urlGroup = document.getElementById("m-url-group");
  const urlLabel = document.getElementById("m-url-label");

  if (portGroup) portGroup.classList.toggle("hidden", val !== "port");
  if (keywordGroup) keywordGroup.classList.toggle("hidden", val !== "keyword");
  if (dnsGroup) dnsGroup.classList.toggle("hidden", val !== "dns");

  if (urlLabel) {
    if (val === "push") {
      urlGroup.classList.add("hidden");
    } else {
      urlGroup.classList.remove("hidden");
      urlLabel.innerText = (val === "port" || val === "ping" || val === "dns") ? t("Hostname / IP") : t("URL");
    }
  }
}

async function handleSaveMonitor(e, monitorId) {
  e.preventDefault();
  const type = document.getElementById("m-type").value;
  const name = document.getElementById("m-name").value;
  const url = document.getElementById("m-url")?.value || null;
  const port = document.getElementById("m-port")?.value ? parseInt(document.getElementById("m-port").value) : null;
  const keyword = document.getElementById("m-keyword")?.value || null;
  const interval = parseInt(document.getElementById("m-interval").value) || 60;
  const retries = parseInt(document.getElementById("m-retries").value) || 1;
  const timeout = parseInt(document.getElementById("m-timeout").value) || 30;
  const method = document.getElementById("m-method")?.value || "GET";
  const accepted_statuscodes = document.getElementById("m-statuscodes")?.value || "200-299";
  const headers = document.getElementById("m-headers")?.value || null;
  const body = document.getElementById("m-body")?.value || null;
  const dns_resolve_type = document.getElementById("m-dns-type")?.value || "A";
  const dns_resolve_server = document.getElementById("m-dns-server")?.value || null;
  const protocol = document.getElementById("m-protocol")?.value || "tcp";
  const schedule_enabled = !!document.getElementById("m-schedule-enabled")?.checked;
  const schedule_start = parseInt(document.getElementById("m-schedule-start")?.value ?? "0", 10) || 0;
  const schedule_end = parseInt(document.getElementById("m-schedule-end")?.value ?? "23", 10) || 0;
  const schedule_days = Array.from(document.querySelectorAll('#m-schedule-days input[type="checkbox"]:checked'))
    .map(cb => cb.value).join(",") || "1,2,3,4,5,6,7";
  const tags = document.getElementById("m-tags")?.value || "";
  const slow_val = document.getElementById("m-slow-threshold")?.value;
  const slow_threshold_ms = slow_val ? parseInt(slow_val, 10) : null;
  const ssl_val = document.getElementById("m-ssl-warn")?.value;
  const ssl_warn_days = ssl_val ? parseInt(ssl_val, 10) : null;
  const ndm_enabled = !!document.getElementById("m-ndm-enabled")?.checked;
  const ndm_threshold = parseInt(document.getElementById("m-ndm-threshold")?.value, 10) || 3;
  const ndm_window = parseInt(document.getElementById("m-ndm-window")?.value, 10) || 5;
  const region = document.getElementById("m-region")?.value.trim() || "";
  const lat_val = document.getElementById("m-latitude")?.value;
  const lng_val = document.getElementById("m-longitude")?.value;
  const latitude = lat_val !== "" && isFinite(lat_val) ? parseFloat(lat_val) : null;
  const longitude = lng_val !== "" && isFinite(lng_val) ? parseFloat(lng_val) : null;
  const retain_val = document.getElementById("m-retention-days")?.value;
  const retention_days = retain_val !== "" && isFinite(retain_val) ? parseInt(retain_val, 10) : null;

  const payload = {
    name,
    type,
    url,
    port,
    protocol,
    keyword,
    interval,
    retry_interval: interval,
    max_retries: retries,
    timeout,
    method,
    accepted_statuscodes,
    headers,
    body,
    dns_resolve_type,
    dns_resolve_server,
    schedule_enabled,
    schedule_start,
    schedule_end,
    schedule_days,
    tags,
    slow_threshold_ms,
    ssl_warn_days,
    ndm_enabled,
    ndm_threshold,
    ndm_window,
    region,
    latitude,
    longitude,
    retention_days
  };

  try {
    if (monitorId) {
      await apiCall(`/api/monitors/${monitorId}`, "PUT", payload);
      showToast("Monitor updated successfully", "success");
    } else {
      const created = await apiCall("/api/monitors", "POST", payload);
      showToast("Monitor created successfully", "success");
      state.selectedMonitorId = created.id;
    }
    closeModal();
    loadMonitors();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// --- Notifications Modal ---
async function openMonitorNotificationsModal(monitorId) {
  try {
    const [all, assigned] = await Promise.all([
      apiCall("/api/notifications"),
      apiCall(`/api/notifications/monitor/${monitorId}`)
    ]);
    const monitor = state.monitors.find(m => m.id === monitorId);
    const assignedIds = new Set(assigned.map(n => n.id));
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">Notifications for ${escapeHtml(monitor?.name || ('#'+monitorId))}</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>
      <p class="text-xs text-gray-400 mb-3">Default channels are applied to all monitors automatically. Assign extra channels to this monitor only.</p>
      <div class="space-y-2 max-h-96 overflow-y-auto">
        ${all.length === 0 ? '<p class="text-gray-400 text-sm py-6 text-center">No notification channels configured.</p>' : all.map(n => `
          <div class="flex items-center justify-between p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-semibold text-gray-200 text-sm truncate">${escapeHtml(n.name)}</span>
              <span class="px-2 py-0.5 rounded bg-gray-800 text-cyan-400 text-xs uppercase font-mono">${n.type}</span>
              ${n.is_default ? '<span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 text-[10px] uppercase font-mono">Default</span>' : ''}
            </div>
            <input type="checkbox" ${assignedIds.has(n.id) ? 'checked' : ''} onchange="toggleMonitorNotification(${monitorId}, ${n.id}, this.checked)" class="rounded bg-gray-800 border-gray-700" />
          </div>
        `).join('')}
      </div>
    `);
  } catch (err) {
    showToast(err.message, "error");
  }
}

// --- SSL Certificate Details Modal ---
async function viewSSLCert(monitorId) {
  openModal(`
    <div class="flex flex-col items-center justify-center py-12 text-gray-400">
      <svg class="w-10 h-10 animate-spin text-cyan-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
      <p class="text-sm">Fetching certificate details...</p>
    </div>
  `);
  try {
    const data = await apiCall(`/api/monitors/${monitorId}/ssl`);
    const monitor = state.monitors.find(m => m.id === monitorId);
    if (!data.available) {
      openModal(`
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-xl font-bold text-white">SSL Certificate</h3>
          <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
        </div>
        <div class="p-6 text-center">
          <div class="w-16 h-16 mx-auto mb-3 rounded-2xl bg-amber-950/60 flex items-center justify-center text-amber-400 mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.07 17.5c-.77.833.192 2.5 1.732 2.5z"/></svg>
          </div>
          <p class="text-gray-300 text-sm font-medium">${escapeHtml(data.reason || 'Certificate unavailable')}</p>
          <p class="text-gray-500 text-xs mt-2">${escapeHtml(monitor?.name || ('Monitor #'+monitorId))}</p>
        </div>
      `);
      return;
    }
    const days = data.days_remaining !== null && data.days_remaining !== undefined ? data.days_remaining : (data.days_expired !== null && data.days_expired !== undefined ? -data.days_expired : null);
    const statusEl = days === null ? 
      `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-gray-800 text-gray-300">N/A</span>` :
      (days < 0 ? 
        `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-rose-950/80 text-rose-300"> ${Math.abs(days)} ${t('Days')} ${t('Expired')}</span>` :
        (days < 15 ? 
          `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-amber-950/80 text-amber-300"> ${t('Expires in')} ${days} ${t('Days')}</span>` :
          `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-300"> ${t('Valid')} · ${days} ${t('Days')} ${t('left')}</span>`));
    const san = data.san && Array.isArray(data.san) ? data.san.map(s => `${s[0]}:${s[1]}`).join(", ") : (data.san ? JSON.stringify(data.san) : "N/A");
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-cyan-950/60 flex items-center justify-center text-cyan-400">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
          </div>
          <div>
            <h3 class="text-xl font-bold text-white">SSL Certificate</h3>
            <p class="text-xs text-gray-400">${escapeHtml(monitor?.name || ('Monitor #'+monitorId))}</p>
          </div>
        </div>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>
      <div class="mb-4">${statusEl}</div>
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Issuer</span>
            <div class="text-sm text-gray-200 mt-1 break-words">${escapeHtml(data.issuer || 'N/A')}</div>
          </div>
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Subject</span>
            <div class="text-sm text-gray-200 mt-1 break-words">${escapeHtml(data.subject || 'N/A')}</div>
          </div>
        </div>
        <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
          <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Subject Alternative Names (SAN)</span>
          <div class="text-sm text-gray-300 mt-1 break-words">${escapeHtml(san)}</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Valid From (notBefore)</span>
            <div class="text-sm text-gray-200 mt-1 font-mono">${escapeHtml(data.not_before || 'N/A')}</div>
          </div>
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Valid To (notAfter)</span>
            <div class="text-sm text-gray-200 mt-1 font-mono">${escapeHtml(data.not_after || 'N/A')}</div>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Signature Algorithm</span>
            <div class="text-sm text-gray-200 mt-1">${escapeHtml(data.sig_alg || 'N/A')}</div>
          </div>
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Version</span>
            <div class="text-sm text-gray-200 mt-1">${escapeHtml(String(data.version ?? 'N/A'))}</div>
          </div>
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl">
            <span class="text-[10px] uppercase tracking-wider font-medium text-gray-500">Serial Number</span>
            <div class="text-sm text-gray-200 mt-1 font-mono break-words">${escapeHtml(data.serial_number || 'N/A')}</div>
          </div>
        </div>
      </div>
    `);
  } catch (err) {
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">SSL Certificate</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>
      <div class="p-6 text-center text-rose-400 text-sm">${escapeHtml(err.message)}</div>
    `);
  }
}

async function toggleMonitorNotification(monitorId, notificationId, on) {
  try {
    if (on) {
      await apiCall(`/api/notifications/monitor/${monitorId}/${notificationId}`, "POST");
    } else {
      await apiCall(`/api/notifications/monitor/${monitorId}/${notificationId}`, "DELETE");
    }
    showToast(on ? "Channel assigned to monitor" : "Channel removed from monitor", "success");
  } catch (err) {
    showToast(err.message, "error");
    openMonitorNotificationsModal(monitorId);
  }
}

async function openNotificationsModal() {
  try {
    const list = await apiCall("/api/notifications");
    state.notifications = list;

    const content = `
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">Notification Channels</h3>
        <button onclick="openAddNotificationForm()" class="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1">
          + Add Channel
        </button>
      </div>

      <div class="space-y-2 max-h-96 overflow-y-auto">
        ${list.length === 0 ? `
          <p class="text-gray-400 text-sm py-6 text-center">No notification channels set up yet. Add Discord, Telegram, Slack, Webhook, SMTP, or MQTT.</p>
        ` : list.map(n => `
          <div class="p-3 bg-gray-900/90 border border-gray-800 rounded-xl flex items-center justify-between">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-semibold text-gray-200 text-sm">${escapeHtml(n.name)}</span>
                <span class="px-2 py-0.5 rounded bg-gray-800 text-cyan-400 text-xs uppercase font-mono">${n.type}</span>
              </div>
              <p class="text-xs text-gray-400 mt-0.5">${n.is_default ? 'Applied to all monitors' : 'Custom'}</p>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="testNotificationChannel(${n.id})" class="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-cyan-300 text-xs rounded border border-gray-700">Test</button>
              <button onclick="deleteNotificationChannel(${n.id})" class="p-1 text-gray-500 hover:text-rose-400">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    openModal(content);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openAddNotificationForm() {
  const content = `
    <h3 class="text-xl font-bold text-white mb-4">Add Notification Channel</h3>
    <form id="notif-form" onsubmit="handleSaveNotification(event)" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Notification Type</label>
        <select id="n-type" onchange="handleNotificationTypeChange(this.value)" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
          <option value="discord">Discord Webhook</option>
          <option value="slack">Slack Webhook</option>
          <option value="telegram">Telegram Bot</option>
          <option value="webhook">Generic Webhook (HTTP POST)</option>
          <option value="smtp">Email (SMTP)</option>
          <option value="mqtt">MQTT Broker</option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Friendly Name</label>
        <input type="text" id="n-name" required placeholder="Discord Alerts" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <!-- Discord / Slack / Webhook Fields -->
      <div id="n-webhook-group">
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Webhook URL</label>
        <input type="url" id="n-webhook-url" placeholder="https://discord.com/api/webhooks/..." class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <!-- Telegram Fields -->
      <div id="n-telegram-group" class="hidden space-y-3">
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Bot Token (from @BotFather)</label>
          <input type="text" id="n-telegram-token" placeholder="123456789:ABC-DEF1234ghIkl-zyx57W2v1u123ew11" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="block text-xs font-semibold text-gray-300 uppercase">Chat ID or @channel</label>
            <button type="button" onclick="autoDetectTelegramChatId()" class="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
              Auto-detect Chat ID
            </button>
          </div>
          <input type="text" id="n-telegram-chat" placeholder="-100123456789, 987654321, or @my_channel" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          <p class="text-[11px] text-gray-400 mt-1">Send a message or /start to your bot in Telegram, then click Auto-detect.</p>
        </div>
        <div id="telegram-detected-chats" class="hidden p-2.5 bg-gray-950/80 border border-cyan-800/60 rounded-lg text-xs space-y-1"></div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Message Thread ID (Optional for Forum Topics)</label>
          <input type="number" id="n-telegram-thread" placeholder="123" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
      </div>

      <!-- SMTP Fields -->
      <div id="n-smtp-group" class="hidden space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">SMTP Host ${fieldHelp('smtp_host')}</label>
            <input type="text" id="n-smtp-host" placeholder="smtp.gmail.com" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Port ${fieldHelp('smtp_port')}</label>
            <input type="number" id="n-smtp-port" value="587" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Username ${fieldHelp('smtp_user')}</label>
          <input type="text" id="n-smtp-user" placeholder="alerts@example.com" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Password ${fieldHelp('smtp_pass')}</label>
          <input type="password" id="n-smtp-pass" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">From Email ${fieldHelp('smtp_from')}</label>
          <input type="email" id="n-smtp-from" placeholder="alerts@example.com" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">To Email(s) ${fieldHelp('smtp_to')}</label>
          <input type="text" id="n-smtp-to" placeholder="admin@example.com, ops@example.com" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          <p class="text-[11px] text-gray-500 mt-1">Comma-separated list of recipient emails</p>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Security ${fieldHelp('smtp_security')}</label>
            <select id="n-smtp-security" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
              <option value="starttls">STARTTLS (port 587)</option>
              <option value="ssl">SSL/TLS (port 465)</option>
              <option value="none">None</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Auth Method ${fieldHelp('smtp_auth')}</label>
            <select id="n-smtp-auth" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
              <option value="plain">PLAIN / LOGIN</option>
              <option value="xoauth2">XOAUTH2 (Gmail)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- MQTT Fields -->
      <div id="n-mqtt-group" class="hidden space-y-3">
        <div class="grid grid-cols-3 gap-2">
          <div class="col-span-2">
            <div class="flex items-center gap-1">
              <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">MQTT Host</label>
              ${fieldHelp('mqtt_host')}
            </div>
            <input type="text" id="n-mqtt-host" placeholder="broker.example.com" required class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
          <div>
            <div class="flex items-center gap-1">
              <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">MQTT Port</label>
              ${fieldHelp('mqtt_port')}
            </div>
            <input type="number" id="n-mqtt-port" value="1883" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <div class="flex items-center gap-1">
              <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">MQTT Username</label>
              ${fieldHelp('mqtt_username')}
            </div>
            <input type="text" id="n-mqtt-username" placeholder="user (optional)" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">MQTT Password</label>
            <input type="password" id="n-mqtt-password" placeholder="•••••••• (optional)" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div class="col-span-2">
            <div class="flex items-center gap-1">
              <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">MQTT Topic</label>
              ${fieldHelp('mqtt_topic')}
            </div>
            <input type="text" id="n-mqtt-topic" placeholder="uptime-aurora/alerts" required class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
          <div>
            <div class="flex items-center gap-1">
              <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">QoS</label>
              ${fieldHelp('mqtt_qos')}
            </div>
            <select id="n-mqtt-qos" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
              <option value="0">0 (at most once)</option>
              <option value="1">1 (at least once)</option>
              <option value="2">2 (exactly once)</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Client ID (Optional)</label>
            <input type="text" id="n-mqtt-client-id" placeholder="uptime-aurora" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
          </div>
          <label class="flex items-center gap-2 mt-6 cursor-pointer">
            <input type="checkbox" id="n-mqtt-tls" class="rounded bg-gray-800 border-gray-700" />
            <span class="text-sm text-gray-300">Connect to secure broker (TLS)</span>
          </label>
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
        <button type="button" onclick="openNotificationsModal()" class="px-4 py-2 bg-gray-800 text-gray-300 text-sm font-medium rounded-lg">Back</button>
        <button type="submit" class="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold rounded-lg shadow-lg">Save Channel</button>
      </div>
    </form>
  `;

  openModal(content);
}

function handleNotificationTypeChange(type) {
  const webhookGroup = document.getElementById("n-webhook-group");
  const telegramGroup = document.getElementById("n-telegram-group");
  const smtpGroup = document.getElementById("n-smtp-group");
  const mqttGroup = document.getElementById("n-mqtt-group");

  if (webhookGroup) webhookGroup.classList.toggle("hidden", type !== "discord" && type !== "slack" && type !== "webhook");
  if (telegramGroup) telegramGroup.classList.toggle("hidden", type !== "telegram");
  if (smtpGroup) smtpGroup.classList.toggle("hidden", type !== "smtp");
  if (mqttGroup) mqttGroup.classList.toggle("hidden", type !== "mqtt");
}

async function handleSaveNotification(e) {
  e.preventDefault();
  const type = document.getElementById("n-type").value;
  const name = document.getElementById("n-name").value;

  let config = {};
  if (["discord", "slack", "webhook"].includes(type)) {
    config.webhook_url = document.getElementById("n-webhook-url").value;
    config.url = config.webhook_url;
  } else if (type === "telegram") {
    config.bot_token = document.getElementById("n-telegram-token").value;
    config.chat_id = document.getElementById("n-telegram-chat").value;
    const thread = document.getElementById("n-telegram-thread")?.value;
    if (thread) config.message_thread_id = parseInt(thread);
  } else if (type === "smtp") {
    config.hostname = document.getElementById("n-smtp-host").value;
    config.port = parseInt(document.getElementById("n-smtp-port").value);
    config.username = document.getElementById("n-smtp-user").value;
    config.password = document.getElementById("n-smtp-pass").value;
    config.from_email = document.getElementById("n-smtp-from").value || document.getElementById("n-smtp-user").value;
    config.to_email = document.getElementById("n-smtp-to").value;
    config.security = document.getElementById("n-smtp-security").value; // starttls, ssl, none
    config.auth_method = document.getElementById("n-smtp-auth").value; // plain, xoauth2
  } else if (type === "mqtt") {
    config.host = document.getElementById("n-mqtt-host").value;
    config.port = parseInt(document.getElementById("n-mqtt-port").value || "1883");
    config.username = document.getElementById("n-mqtt-username").value;
    config.password = document.getElementById("n-mqtt-password").value;
    config.topic = document.getElementById("n-mqtt-topic").value;
    config.qos = parseInt(document.getElementById("n-mqtt-qos").value || "0");
    config.client_id = document.getElementById("n-mqtt-client-id").value || "uptime-aurora";
    config.tls = document.getElementById("n-mqtt-tls").checked;
  }

  try {
    await apiCall("/api/notifications", "POST", {
      name,
      type,
      config: JSON.stringify(config),
      is_default: true,
      active: true
    });
    showToast("Notification channel saved", "success");
    openNotificationsModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function autoDetectTelegramChatId() {
  const token = document.getElementById("n-telegram-token")?.value?.trim();
  const container = document.getElementById("telegram-detected-chats");
  if (!token) {
    showToast("Please enter your Telegram Bot Token first", "warning");
    return;
  }

  try {
    showToast("Fetching Telegram updates...", "info");
    const res = await apiCall(`/api/notifications/telegram/get-updates?bot_token=${encodeURIComponent(token)}`);
    if (!res.success) {
      showToast(`Error: ${res.message}`, "error");
      return;
    }

    if (!res.chats || res.chats.length === 0) {
      showToast("No recent chats found. Send /start to your bot in Telegram first!", "warning");
      if (container) {
        container.classList.remove("hidden");
        container.innerHTML = `<span class="text-amber-400">⚠️ No recent messages found. Please open your bot in Telegram, click START or send a message, and try again.</span>`;
      }
      return;
    }

    showToast(`${t("Found")} ${res.chats.length} ${t("chat(s)")}!`, "success");
    if (container) {
      container.classList.remove("hidden");
      container.innerHTML = `
        <div class="font-semibold text-cyan-300 mb-1">Click a chat to auto-fill ID:</div>
        ${res.chats.map(c => `
          <div onclick="selectTelegramChat('${c.id}')" class="p-1.5 bg-gray-900 hover:bg-cyan-950 border border-gray-800 hover:border-cyan-500 rounded cursor-pointer flex justify-between items-center text-[11px]">
            <span class="font-medium text-gray-200">${escapeHtml(c.name)} <span class="text-gray-500 uppercase">(${c.type})</span></span>
            <span class="font-mono text-cyan-400 font-semibold">${c.id}</span>
          </div>
        `).join("")}
      `;
    }

    // Auto-fill the first one if only 1 exists
    if (res.chats.length === 1) {
      selectTelegramChat(res.chats[0].id);
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

function selectTelegramChat(chatId) {
  const input = document.getElementById("n-telegram-chat");
  if (input) {
    input.value = chatId;
    showToast(`${t("Selected Chat ID: ")}${chatId}`, "success");
  }
}

async function testNotificationChannel(id) {
  try {
    showToast("Sending test notification...", "info");
    const res = await apiCall("/api/notifications/test", "POST", { id });
    if (res.success) {
      showToast("Test notification sent successfully!", "success");
    } else {
      showToast(`${t("Test failed: ")}${res.message}`, "error");
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteNotificationChannel(id) {
  if (!confirm(t("Delete this notification channel?"))) return;
  try {
    await apiCall(`/api/notifications/${id}`, "DELETE");
    showToast("Channel deleted", "success");
    openNotificationsModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// --- Network Map (Leaflet) ---
async function openNetworkMapModal() {
  if (typeof L === "undefined") {
    showToast("Leaflet is not available (CDN blocked?).", "error");
    return;
  }
  try {
    const monitors = state.monitors.length ? state.monitors : await apiCall("/api/monitors");
    const withCoords = monitors.filter(m => (m.latitude !== null && m.latitude !== undefined) && (m.longitude !== null && m.longitude !== undefined));

    const content = `
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">${t("Network Map Title")}</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">${t("Close")}</button>
      </div>
      ${withCoords.length === 0 ? `
        <p class="text-gray-400 text-sm py-8 text-center">${t("No monitors with coordinates.")}</p>
      ` : `
        <div class="text-xs text-gray-400 mb-2 flex items-center gap-4">
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> ${t('Up')}</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span> ${t('Down')}</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block"></span> ${t('Pending')}</span>
          <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-gray-500 inline-block"></span> ${t('Paused')}</span>
        </div>
        <div id="network-map" style="height: 440px; border-radius: 0.75rem; overflow: hidden;"></div>
      `}
    `;

    openModal(content, { wide: true });

    if (withCoords.length === 0) return;

    setTimeout(() => {
      const el = document.getElementById("network-map");
      if (!el) return;

      const map = L.map(el, { preferCanvas: true }).setView([15, -10], 2);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18
      }).addTo(map);

      const colors = { 0: "#f43f5e", 1: "#10b981", 2: "#fbbf24", 3: "#6b7280" };

      withCoords.forEach(m => {
        const color = colors[m.status] || "#6b7280";
        L.circleMarker([m.latitude, m.longitude], {
          radius: 9,
          color: "#111827",
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.9
        }).addTo(map)
          .bindPopup(
            `<b>${escapeHtml(m.name)}</b><br/>` +
            `${t('Status')}: <span style="color:${color}">${m.status === 1 ? t('Up') : (m.status === 0 ? t('Down') : (m.status === 2 ? t('Pending') : t('Paused')))}</span><br/>` +
            `${escapeHtml(m.region || '')}`, { maxWidth: 240 }
          );
      });

      // Fit bounds to the markers
      const bounds = L.latLngBounds(withCoords.map(m => [m.latitude, m.longitude]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }, 50);
  } catch (err) {
    showToast(err.message, "error");
  }
}

// --- Status Pages Modal ---
async function openStatusPagesModal() {
  try {
    const list = await apiCall("/api/status-pages");
    state.statusPages = list;

    const content = `
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">Public Status Pages</h3>
        <button onclick="openAddStatusPageForm()" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg">
          + New Status Page
        </button>
      </div>

      <div class="space-y-3 max-h-96 overflow-y-auto">
        ${list.length === 0 ? `
          <p class="text-gray-400 text-sm py-6 text-center">No status pages yet. Create a public status page for your users.</p>
        ` : list.map(p => `
          <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl flex items-center justify-between">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-bold text-gray-200">${escapeHtml(p.title)}</span>
                <span class="text-xs text-gray-400 font-mono">/status/${escapeHtml(p.slug)}</span>
              </div>
              <p class="text-xs text-gray-400 mt-1">${escapeHtml(p.description || 'Public uptime status')}</p>
            </div>
            <div class="flex items-center gap-2">
              <a href="/status/${p.slug}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium rounded-lg flex items-center gap-1">
                View Page <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
              </a>
              <button onclick="openEditStatusPageForm(${p.id})" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-medium rounded-lg border border-gray-700">
                Edit
              </button>
              <button onclick="deleteStatusPage(${p.id})" class="p-1.5 text-gray-500 hover:text-rose-400">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    openModal(content);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openAddStatusPageForm() {
  const content = `
    <h3 class="text-xl font-bold text-white mb-4">Create Status Page</h3>
    <form id="status-page-form" onsubmit="handleSaveStatusPage(event)" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">URL Slug</label>
        <div class="flex items-center">
          <span class="px-3 py-2 bg-gray-800 text-gray-400 text-xs border border-r-0 border-gray-700 rounded-l-lg font-mono">/status/</span>
          <input type="text" id="p-slug" required placeholder="production, services" class="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded-r-lg text-sm text-gray-200" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Page Title</label>
        <input type="text" id="p-title" required placeholder="Acme Corp System Status" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Description (Optional)</label>
        <textarea id="p-desc" rows="2" placeholder="Real-time availability of our public APIs and services." class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200"></textarea>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Theme</label>
        <select id="p-theme" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
          <option value="dark">Dark Theme</option>
          <option value="light">Light Theme</option>
        </select>
      </div>

      <label class="flex items-center gap-3 p-3 bg-gray-900 border border-gray-800 rounded-xl cursor-pointer">
        <input type="checkbox" id="p-show-cert" checked class="w-4 h-4 rounded bg-gray-800 border-gray-700 accent-cyan-600" />
        <span>
          <span class="block text-sm font-semibold text-gray-200">Show SSL certificate badges</span>
          <span class="block text-[11px] text-gray-500">Display remaining SSL validity (green/amber/red) for HTTPS monitors.</span>
        </span>
      </label>

      <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
        <button type="button" onclick="openStatusPagesModal()" class="px-4 py-2 bg-gray-800 text-gray-300 text-sm font-medium rounded-lg">Back</button>
        <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg shadow-lg">Create Page</button>
      </div>
    </form>
  `;

  openModal(content);
}

async function handleSaveStatusPage(e) {
  e.preventDefault();
  const slug = document.getElementById("p-slug").value.trim().toLowerCase().replace(/\s+/g, "-");
  const title = document.getElementById("p-title").value;
  const description = document.getElementById("p-desc").value;
  const theme = document.getElementById("p-theme").value;
  const show_certificate = document.getElementById("p-show-cert").checked;

  try {
    await apiCall("/api/status-pages", "POST", {
      slug,
      title,
      description,
      theme,
      published: true,
      show_certificate,
      monitors_json: "[]"
    });
    showToast("Status Page created successfully!", "success");
    openStatusPagesModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openEditStatusPageForm(pageId) {
  const page = (state.statusPages || []).find(p => p.id === pageId);
  if (!page) {
    showToast("Status page not found", "error");
    return;
  }
  const content = `
    <h3 class="text-xl font-bold text-white mb-4">Edit Status Page</h3>
    <form id="status-page-form" onsubmit="handleUpdateStatusPage(event, ${page.id})" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">URL Slug</label>
        <div class="flex items-center">
          <span class="px-3 py-2 bg-gray-800 text-gray-400 text-xs border border-r-0 border-gray-700 rounded-l-lg font-mono">/status/</span>
          <input type="text" id="p-slug" required value="${escapeHtml(page.slug)}" placeholder="production, services" class="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded-r-lg text-sm text-gray-200" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Page Title</label>
        <input type="text" id="p-title" required value="${escapeHtml(page.title)}" placeholder="Acme Corp System Status" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200" />
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Description (Optional)</label>
        <textarea id="p-desc" rows="2" placeholder="Real-time availability of our public APIs and services." class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">${escapeHtml(page.description || '')}</textarea>
      </div>

      <div>
        <label class="block text-xs font-semibold text-gray-300 uppercase mb-1">Theme</label>
        <select id="p-theme" class="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200">
          <option value="dark" ${page.theme === 'dark' ? 'selected' : ''}>Dark Theme</option>
          <option value="light" ${page.theme === 'light' ? 'selected' : ''}>Light Theme</option>
        </select>
      </div>

      <label class="flex items-center gap-3 p-3 bg-gray-900 border border-gray-800 rounded-xl cursor-pointer">
        <input type="checkbox" id="p-show-cert" ${page.show_certificate !== false ? 'checked' : ''} class="w-4 h-4 rounded bg-gray-800 border-gray-700 accent-cyan-600" />
        <span>
          <span class="block text-sm font-semibold text-gray-200">Show SSL certificate badges</span>
          <span class="block text-[11px] text-gray-500">Display remaining SSL validity (green/amber/red) for HTTPS monitors.</span>
        </span>
      </label>

      <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
        <button type="button" onclick="openStatusPagesModal()" class="px-4 py-2 bg-gray-800 text-gray-300 text-sm font-medium rounded-lg">Back</button>
        <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg shadow-lg">Save Changes</button>
      </div>
    </form>
  `;

  openModal(content);
}

async function handleUpdateStatusPage(e, pageId) {
  e.preventDefault();
  const slug = document.getElementById("p-slug").value.trim().toLowerCase().replace(/\s+/g, "-");
  const title = document.getElementById("p-title").value;
  const description = document.getElementById("p-desc").value;
  const theme = document.getElementById("p-theme").value;
  const show_certificate = document.getElementById("p-show-cert").checked;

  try {
    await apiCall(`/api/status-pages/${pageId}`, "PUT", {
      slug,
      title,
      description,
      theme,
      show_certificate
    });
    showToast("Status Page updated successfully!", "success");
    openStatusPagesModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteStatusPage(id) {
  if (!confirm(t("Delete this status page?"))) return;
  try {
    await apiCall(`/api/status-pages/${id}`, "DELETE");
    showToast("Status page deleted", "success");
    openStatusPagesModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// --- Settings & Backup Modal ---
async function openSettingsModal() {
  try {
    const data = await apiCall("/api/settings");
    const isDark = state.theme === "dark";

    const content = `
      <h3 class="text-xl font-bold text-white mb-4">Settings & Backup</h3>

      <div class="space-y-6">
        <!-- Appearance -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Appearance</h4>
          <div class="flex items-center justify-between">
            <span class="text-xs text-gray-400">Dashboard Theme</span>
            <button onclick="toggleTheme()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700">
              ${isDark ? '🌙 Dark Mode' : '☀️ Light Mode'}
            </button>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-gray-400">Language:</span>
            <select id="settings-lang-select" onchange="setLanguage(this.value)" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700 cursor-pointer">
              <option value="es" ${state.lang === 'es' ? 'selected' : ''}>Español</option>
              <option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-gray-400">${t("Timezone")}</span>
            <div class="flex items-center gap-2">
              <select id="settings-tz-select" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700 cursor-pointer" title="${t('Used to display all dates and times in the dashboard')}">
                ${renderTimezoneOptions()}
              </select>
              <button onclick="saveTimezoneSetting()" class="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg">${t('Save')}</button>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-gray-400">Global Language</span>
            <select id="settings-global-lang-select" onchange="setGlobalLanguage(this.value)" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700 cursor-pointer">
              <option value="es" ${(data.custom_settings?.language || 'es') === 'es' ? 'selected' : ''}>Español</option>
              <option value="en" ${(data.custom_settings?.language || 'es') === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>
          <p class="text-[11px] text-gray-500 -mt-1">Used by public status pages and scheduler notifications.</p>
        </div>

        <!-- Data Retention -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Data Retention</h4>
          <p class="text-xs text-gray-400">Old heartbeats are purged daily by the scheduler. This is the global default; individual monitors can override it.</p>
          <div class="flex items-center justify-between gap-3">
            <label class="text-xs text-gray-400" for="settings-retention">Global Heartbeat Retention (days)</label>
            <input type="number" id="settings-retention" min="1" max="3650" value="${data.custom_settings?.heartbeat_retention_days ?? data.defaults?.heartbeat_retention_days ?? 30}"
                   class="w-24 px-3 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-200 text-center" />
          </div>
          <div class="flex justify-end">
            <button onclick="saveRetentionSetting()" class="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg">${t("Save")}</button>
          </div>
        </div>

        <!-- Backup & Restore -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Backup & Restore</h4>
          <p class="text-xs text-gray-400">Export or import your monitors, notifications, and status pages configuration.</p>
          
          <div class="flex items-center gap-3">
            <a href="/api/backup/export" download class="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
              Export JSON Backup
            </a>

            <label class="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg border border-gray-700 cursor-pointer flex items-center gap-1.5">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
              Import JSON Backup
              <input type="file" accept=".json" onchange="handleImportBackup(event)" class="hidden" />
            </label>
          </div>
        </div>

        <!-- Change Password -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Change Password</h4>
          <form id="change-password-form" onsubmit="changePassword(event)" class="space-y-2">
            <div>
              <label class="block text-xs text-gray-400 mb-1">Current Password</label>
              <input type="password" id="cp-current" required minlength="6" class="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" autocomplete="current-password" />
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">New Password</label>
              <input type="password" id="cp-new" required minlength="6" class="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" autocomplete="new-password" />
            </div>
            <div>
              <label class="block text-xs text-gray-400 mb-1">Confirm New Password</label>
              <input type="password" id="cp-confirm" required minlength="6" class="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" autocomplete="new-password" />
            </div>
            <button type="submit" class="w-full mt-1 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg">Update Password</button>
          </form>
        </div>

        <!-- User Management (admin only) -->
        ${state.user && state.user.is_admin ? `
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">User Management</h4>
          <p class="text-xs text-gray-400">Create and manage user accounts, roles, and access.</p>
          <button onclick="openUsersModal()" class="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg">Manage Users</button>
        </div>

        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Maintenance Windows</h4>
          <p class="text-xs text-gray-400">Suppress alerts for selected monitors during scheduled periods.</p>
          <button onclick="openMaintenanceModal()" class="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg">Manage Maintenance</button>
        </div>

        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <h4 class="font-bold text-sm text-gray-200">Audit Log</h4>
          <p class="text-xs text-gray-400">Review recent logins and administrative actions.</p>
          <button onclick="openAuditLogModal()" class="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg">View Audit Log</button>
        </div>
        ` : ''}

        <!-- System Info -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl text-xs space-y-1 text-gray-400">
          <div class="flex justify-between"><span>Version:</span> <span class="font-mono text-cyan-400">v${data.app_version}</span></div>
          <div class="flex justify-between"><span>Engine:</span> <span class="font-mono text-emerald-400">FastAPI + Asyncio Engine</span></div>
          <div class="flex justify-between"><span>Database:</span> <span class="font-mono text-amber-400">SQLite (WAL Mode)</span></div>
        </div>
      </div>
    `;

    openModal(content);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem("uptime_aurora_theme", state.theme);
  openSettingsModal();
}

async function setLanguage(langVal) {
  const lang = langVal === "en" ? "en" : "es";
  try {
    const user = await apiCall("/api/auth/language", "POST", { language: lang });
    state.user = user;
    state.lang = user.language === "en" ? "en" : "es";
    localStorage.setItem("uptime_aurora_lang", state.lang);
  } catch (err) {
    showToast(err.message, "error");
    return;
  }
  closeModal();
  renderApp();
}

async function setGlobalLanguage(langVal) {
  const lang = langVal === "en" ? "en" : "es";
  try {
    await apiCall("/api/settings", "POST", { language: lang });
    showToast("Global language updated", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

const TIMEZONES = [
  "UTC",
  "America/Guayaquil",
  "America/Bogota",
  "America/Lima",
  "America/Mexico_City",
  "America/New_York",
  "America/Los_Angeles",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Argentina/Buenos_Aires",
  "America/Santiago",
  "America/Caracas",
  "America/Panama",
  "America/Havana",
  "America/La_Paz",
  "America/Asuncion",
  "America/Montevideo",
  "America/Sao_Paulo",
  "America/Toronto",
  "Europe/Madrid",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Lisbon",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland"
];

function renderTimezoneOptions() {
  const current = state.user && state.user.timezone ? state.user.timezone : getUserTimezone();
  const zones = TIMEZONES.includes(current) ? TIMEZONES : [current, ...TIMEZONES];
  return zones.map(tz => {
    const label = tz === "UTC" ? "UTC" : tz.replace(/_/g, " ");
    const sel = tz === current ? "selected" : "";
    return `<option value="${tz}" ${sel}>${escapeHtml(label)}</option>`;
  }).join("");
}

async function setTimezone(tzVal) {
  if (!tzVal) return;
  try {
    const user = await apiCall("/api/auth/timezone", "POST", { timezone: tzVal });
    state.user = user;
    state.timezone = user.timezone;
    renderApp();
    showToast("Timezone updated", "success");
    return user;
  } catch (err) {
    showToast(err.message, "error");
    return null;
  }
}

async function saveTimezoneSetting() {
  const sel = document.getElementById("settings-tz-select");
  if (!sel || !sel.value) return;
  await setTimezone(sel.value);
  openSettingsModal();
}

async function saveRetentionSetting() {
  const input = document.getElementById("settings-retention");
  if (!input) return;
  const days = parseInt(input.value, 10);
  if (!Number.isFinite(days) || days < 1) {
    showToast("Heartbeat retention must be a positive integer", "error");
    return;
  }
  try {
    await apiCall("/api/settings", "POST", { heartbeat_retention_days: days });
    showToast("Retention setting saved", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function changePassword(e) {
  e.preventDefault();
  const current = document.getElementById("cp-current").value;
  const newPass = document.getElementById("cp-new").value;
  const confirm = document.getElementById("cp-confirm").value;

  if (newPass !== confirm) {
    showToast("New passwords do not match", "error");
    return;
  }

  try {
    await apiCall("/api/auth/change-password", "POST", {
      current_password: current,
      new_password: newPass
    });
    showToast("Password updated successfully", "success");
    closeModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openUsersModal() {
  try {
    const users = await apiCall("/api/users");
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">User Management</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>

      <form id="new-user-form" onsubmit="saveNewUser(event)" class="p-3 bg-gray-900 border border-gray-800 rounded-xl space-y-2 mb-4">
        <h4 class="font-bold text-sm text-cyan-300">Create New User</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" id="nu-username" required minlength="3" placeholder="Username" class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" />
          <input type="password" id="nu-password" required minlength="6" placeholder="Password (min 6)" class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" />
        </div>
        <div class="flex items-center gap-4 text-xs text-gray-300">
          <label class="flex items-center gap-1.5"><input type="checkbox" id="nu-admin" class="rounded bg-gray-800 border-gray-700"> Admin</label>
          <label class="flex items-center gap-1.5"><input type="checkbox" id="nu-active" checked class="rounded bg-gray-800 border-gray-700"> Active</label>
          <button type="submit" class="ml-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg">Create</button>
        </div>
      </form>

      <div class="space-y-2 max-h-80 overflow-y-auto">
        ${users.map(u => {
          const isMe = state.user && state.user.id === u.id;
          return `
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-semibold text-sm text-gray-200 truncate">${escapeHtml(u.username)}</span>
                ${u.is_admin ? '<span class="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 text-[10px] uppercase font-mono">Admin</span>' : ''}
                ${!u.is_active ? '<span class="px-2 py-0.5 rounded bg-rose-950 text-rose-300 text-[10px] uppercase font-mono">Disabled</span>' : ''}
                ${isMe ? '<span class="px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] uppercase font-mono">You</span>' : ''}
              </div>
              <p class="text-xs text-gray-400 mt-0.5">${escapeHtml(u.username)}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${!isMe ? `
                <button onclick="toggleUserStatus(${u.id}, ${!u.is_active})" class="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded border border-gray-700">${u.is_active ? 'Disable' : 'Enable'}</button>
                <button onclick="toggleUserAdmin(${u.id}, ${!u.is_admin})" class="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded border border-gray-700">${u.is_admin ? 'Revoke Admin' : 'Make Admin'}</button>
              ` : '<span class="text-[11px] text-gray-500">—</span>'}
            </div>
          </div>`;
        }).join('')}
      </div>
    `);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function saveNewUser(e) {
  e.preventDefault();
  const username = document.getElementById("nu-username").value.trim();
  const password = document.getElementById("nu-password").value;
  const is_admin = !!document.getElementById("nu-admin").checked;
  const is_active = !!document.getElementById("nu-active").checked;

  try {
    await apiCall("/api/users", "POST", { username, password, is_admin, is_active });
    showToast("User created successfully", "success");
    openUsersModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function toggleUserStatus(id, active) {
  try {
    await apiCall(`/api/users/${id}`, "PUT", { is_active: active });
    showToast("User updated", "success");
    openUsersModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function toggleUserAdmin(id, is_admin) {
  try {
    await apiCall(`/api/users/${id}`, "PUT", { is_admin });
    showToast("User updated", "success");
    openUsersModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openMaintenanceModal() {
  try {
    const [windows, monitors] = await Promise.all([apiCall("/api/maintenance"), apiCall("/api/monitors")]);
    const fmt = (dt) => dt ? formatInTz(dt, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">Maintenance Windows</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>

      <form id="maintenance-form" onsubmit="createMaintenance(event)" class="p-3 bg-gray-900 border border-gray-800 rounded-xl space-y-2 mb-4">
        <h4 class="font-bold text-sm text-cyan-300">Schedule Maintenance</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select id="mt-monitor" required class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200">
            <option value="">-- Select monitor --</option>
            ${monitors.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('')}
          </select>
          <input type="text" id="mt-name" placeholder="Reason (optional)" class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="datetime-local" id="mt-start" required class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" />
          <input type="datetime-local" id="mt-end" required class="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-200" />
        </div>
        <button type="submit" class="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg">Create</button>
      </form>

      <div class="space-y-2 max-h-80 overflow-y-auto">
        ${windows.length === 0 ? '<p class="text-gray-400 text-sm py-6 text-center">No maintenance windows scheduled.</p>' : windows.map(w => {
          const mon = monitors.find(m => m.id === w.monitor_id);
          return `
          <div class="p-3 bg-gray-900 border border-gray-800 rounded-xl flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-semibold text-sm text-gray-200 truncate">${mon ? escapeHtml(mon.name) : '#'+w.monitor_id}</span>
                ${w.active ? '<span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 text-[10px] uppercase font-mono">Active</span>' : '<span class="px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] uppercase font-mono">Off</span>'}
              </div>
              <p class="text-xs text-gray-400 mt-0.5">${w.name ? escapeHtml(w.name) + ' · ' : ''}${fmt(w.start)} → ${fmt(w.end)}</p>
            </div>
            <button onclick="deleteMaintenance(${w.id})" class="px-2.5 py-1 bg-gray-800 hover:bg-rose-900/60 text-gray-300 text-xs rounded border border-gray-700">Delete</button>
          </div>`;
        }).join('')}
      </div>
    `);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function createMaintenance(e) {
  e.preventDefault();
  const monitor_id = parseInt(document.getElementById("mt-monitor").value, 10);
  const name = document.getElementById("mt-name").value.trim() || "";
  const start = new Date(document.getElementById("mt-start").value).toISOString();
  const end = new Date(document.getElementById("mt-end").value).toISOString();
  try {
    await apiCall("/api/maintenance", "POST", { monitor_id, name, start, end, active: true });
    showToast("Maintenance window created", "success");
    openMaintenanceModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteMaintenance(id) {
  try {
    await apiCall(`/api/maintenance/${id}`, "DELETE");
    showToast("Maintenance window deleted", "success");
    openMaintenanceModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openAuditLogModal() {
  try {
    const log = await apiCall("/api/audit/log?limit=200");
    const fmt = (dt) => dt ? formatInTz(dt, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    openModal(`
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-xl font-bold text-white">Audit Log</h3>
        <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
      </div>
      <div class="space-y-1.5 max-h-[28rem] overflow-y-auto">
        ${log.length === 0 ? '<p class="text-gray-400 text-sm py-6 text-center">No audit entries yet.</p>' : log.map(e => `
          <div class="flex items-center justify-between px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-xs">
            <div class="min-w-0">
              <span class="text-cyan-300 font-mono font-semibold">${escapeHtml(e.username || 'system')}</span>
              <span class="text-gray-300"> → ${escapeHtml(e.action)}</span>
              ${e.detail ? `<span class="text-gray-500"> · ${escapeHtml(e.detail)}</span>` : ''}
            </div>
            <div class="shrink-0 text-gray-500 font-mono ml-3">
              ${e.ip ? escapeHtml(e.ip) + ' · ' : ''}${fmt(e.created_at)}
            </div>
          </div>
        `).join('')}
      </div>
    `);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openCreditsModal() {
  openModal(`
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-xl font-bold text-white">Créditos</h3>
      <button onclick="closeModal()" class="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-lg">Close</button>
    </div>

    <div class="text-center mb-5">
      <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-cyan-500/20 mb-3">GM</div>
      <h4 class="text-lg font-bold text-white">Giancarlo Molina</h4>
      <p class="text-sm text-cyan-300 font-medium">Aurora Soluciones</p>
    </div>

    <div class="space-y-2">
      <a href="https://aurorasi.com" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 p-3 bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 rounded-xl transition group">
        <svg class="w-5 h-5 text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        <div class="min-w-0">
          <p class="text-xs text-gray-500 uppercase tracking-wider font-semibold">Website</p>
          <p class="text-sm text-gray-200 group-hover:text-cyan-300 font-medium">aurorasi.com</p>
        </div>
      </a>

      <a href="https://www.linkedin.com/in/giancarlomolinagonzalez/" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 p-3 bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 rounded-xl transition group">
        <svg class="w-5 h-5 text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/></svg>
        <div class="min-w-0">
          <p class="text-xs text-gray-500 uppercase tracking-wider font-semibold">LinkedIn</p>
          <p class="text-sm text-gray-200 group-hover:text-cyan-300 font-medium truncate">/in/giancarlomolinagonzalez</p>
        </div>
      </a>

      <a href="mailto:gmolina@aurorasi.com" class="flex items-center gap-3 p-3 bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 rounded-xl transition group">
        <svg class="w-5 h-5 text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
        <div class="min-w-0">
          <p class="text-xs text-gray-500 uppercase tracking-wider font-semibold">Correo</p>
          <p class="text-sm text-gray-200 group-hover:text-cyan-300 font-medium">gmolina@aurorasi.com</p>
        </div>
      </a>
    </div>
  `);
}

async function handleImportBackup(e) {
  const file = e.target.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append("file", file);

  try {
    showToast("Importing backup...", "info");
    await apiCall("/api/backup/import", "POST", formData, true);
    showToast("Backup imported successfully!", "success");
    closeModal();
    loadMonitors();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Global delegation for help popovers (also covers dynamically-injected modals).
document.addEventListener("mouseover", (e) => {
  const helpBtn = e.target.closest(".help-icon");
  hideFieldHelp();
  if (helpBtn) showFieldHelp(helpBtn);
});
document.addEventListener("mouseout", (e) => {
  if (e.target.closest(".help-icon") && !e.relatedTarget) hideFieldHelp();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideFieldHelp();
});

// Initial Boot
document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("uptime_aurora_token");
  if (token) {
    state.token = token;
    try {
      const me = await apiCall("/api/auth/me");
      state.user = me;
      state.lang = me.language === "en" ? "en" : "es";
      state.timezone = me.timezone || null;
      try {
        const settings = await apiCall("/api/settings");
        state.appVersion = settings.app_version || null;
      } catch (err) {
        state.appVersion = null;
      }
    } catch (err) {
      state.token = null;
      state.user = null;
      localStorage.removeItem("uptime_aurora_token");
    }
  }
  renderApp();
});
