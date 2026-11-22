/**
 * Uptime Aurora - Formatting, Time & UI Utilities
 */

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

