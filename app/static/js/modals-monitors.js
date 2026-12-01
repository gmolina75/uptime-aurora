/**
 * Uptime Aurora - Modal Manager, Field Help & Monitor Form Modal
 */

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

