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
  closeWebSocket();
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
