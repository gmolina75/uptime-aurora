/**
 * Uptime Aurora - Status Pages, Settings, Users, Maintenance & Audit Modals
 */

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

        <!-- System Updates (admin only, OS-agnostic) -->
        <div class="p-4 bg-gray-900 border border-gray-800 rounded-xl space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-bold text-sm text-gray-200">System Updates</h4>
            <span class="text-[11px] font-mono text-cyan-400">v${escapeHtml(data.app_version)}</span>
          </div>
          <p class="text-xs text-gray-400">Check the Git repository for new versions and apply updates directly from this panel.</p>
          <label class="flex items-center justify-between gap-3 cursor-pointer">
            <span class="text-xs text-gray-300">Allow self-update from web panel</span>
            <input type="checkbox" id="settings-self-update" onchange="toggleSelfUpdateSetting(this.checked)"
                   ${data.self_update_enabled ? 'checked' : ''}
                   class="w-4 h-4 accent-cyan-500 rounded cursor-pointer" />
          </label>
          <div class="flex items-center gap-2">
            <button id="btn-check-updates" onclick="checkSystemUpdates()" class="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700">
              Check for Updates
            </button>
          </div>
          <div id="update-check-result" class="text-xs"></div>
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

// --- System Updates (OS-agnostic) ---
async function toggleSelfUpdateSetting(enabled) {
  try {
    await apiCall("/api/settings", "POST", { self_update_enabled: Boolean(enabled) });
    showToast("Self-update setting saved", "success");
    const resultEl = document.getElementById("update-check-result");
    if (resultEl && resultEl.innerHTML.trim()) {
      checkSystemUpdates();
    }
  } catch (err) {
    showToast(err.message || "Failed to update setting", "error");
    const cb = document.getElementById("settings-self-update");
    if (cb) cb.checked = !enabled;
  }
}

async function checkSystemUpdates() {
  const resultEl = document.getElementById("update-check-result");
  const btn = document.getElementById("btn-check-updates");
  if (!resultEl) return;

  if (btn) btn.disabled = true;
  resultEl.innerHTML = `<div class="p-3 rounded-lg bg-gray-800/70 text-gray-400">${escapeHtml(t("Checking repository..."))}</div>`;

  try {
    const info = await apiCall("/api/system/update-check");
    if (!info.update_available) {
      const commitTag = info.current_commit ? ` (${escapeHtml(info.current_commit)})` : "";
      resultEl.innerHTML = `
        <div class="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center justify-between">
          <span>✓ ${escapeHtml(t("Up to date"))} — v${escapeHtml(info.current_version)}${commitTag}</span>
          <span class="text-[11px] text-gray-400 font-mono">${escapeHtml(info.branch || "main")}</span>
        </div>
      `;
      return;
    }

    const commitsHtml = (info.pending_commits || []).slice(0, 6).map(c => `
      <li class="flex items-start gap-2 text-[11px] text-gray-300">
        <span class="font-mono text-cyan-400 shrink-0">${escapeHtml(c.hash)}</span>
        <span class="truncate">${escapeHtml(c.subject)}</span>
      </li>
    `).join("");

    let actionHtml = "";
    if (info.can_apply) {
      actionHtml = `
        <button id="btn-apply-update" onclick="applySystemUpdate('${escapeHtml(info.latest_version)}')"
                class="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg">
          ${escapeHtml(t("Update & Restart"))}
        </button>
      `;
    } else if (info.block_reason === "docker") {
      actionHtml = `
        <div class="mt-2 p-2.5 rounded bg-gray-950 border border-gray-800 text-[11px] text-gray-300">
          <div>${escapeHtml(t("Running inside Docker. Update using:"))}</div>
          <code class="block mt-1 font-mono text-cyan-300">docker compose pull && docker compose up -d</code>
        </div>
      `;
    } else if (info.block_reason === "disabled") {
      actionHtml = `<p class="mt-2 text-[11px] text-amber-300">${escapeHtml(t("Self-update is disabled in Settings."))}</p>`;
    } else if (info.block_reason === "dirty_worktree") {
      actionHtml = `<p class="mt-2 text-[11px] text-amber-300">${escapeHtml(t("Uncommitted local changes detected. Commit or stash them before updating."))}</p>`;
    } else if (info.block_reason === "not_git_repo") {
      actionHtml = `<p class="mt-2 text-[11px] text-amber-300">${escapeHtml(t("This installation is not a Git repository."))}</p>`;
    }

    resultEl.innerHTML = `
      <div class="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 space-y-2">
        <div class="flex items-center justify-between text-cyan-300 font-semibold">
          <span>${escapeHtml(t("Update available"))}: v${escapeHtml(info.current_version)} → v${escapeHtml(info.latest_version)}</span>
          <span class="text-[11px] font-mono text-gray-400">${info.commits_behind || 0} commits</span>
        </div>
        ${commitsHtml ? `<ul class="space-y-1 pt-1 border-t border-gray-800">${commitsHtml}</ul>` : ""}
        ${actionHtml}
      </div>
    `;
  } catch (err) {
    resultEl.innerHTML = `<div class="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">${escapeHtml(err.message || "Update check failed")}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function applySystemUpdate(targetVersion) {
  const promptMsg = state.lang === "es"
    ? `¿Actualizar Uptime Aurora a v${targetVersion} y reiniciar el servidor ahora?`
    : `Update Uptime Aurora to v${targetVersion} and restart the server now?`;
  if (!confirm(promptMsg)) return;

  const resultEl = document.getElementById("update-check-result");
  const applyBtn = document.getElementById("btn-apply-update");
  if (applyBtn) applyBtn.disabled = true;
  if (resultEl) {
    resultEl.innerHTML = `<div class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">${escapeHtml(t("Updating & restarting server..."))}</div>`;
  }

  try {
    const res = await apiCall("/api/system/update-apply", "POST");
    if (!res.updated) {
      showToast(res.message || "Up to date", "info");
      checkSystemUpdates();
      return;
    }

    if (resultEl) {
      resultEl.innerHTML = `<div class="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">${escapeHtml(t("Waiting for server to come back online..."))}</div>`;
    }
    waitForServerRestart(res.new_version);
  } catch (err) {
    showToast(err.message || "Update failed", "error");
    if (resultEl) {
      resultEl.innerHTML = `<div class="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">${escapeHtml(err.message || "Update failed")}</div>`;
    }
  }
}

function waitForServerRestart(expectedVersion) {
  let attempts = 0;
  const maxAttempts = 30;
  const timer = setInterval(async () => {
    attempts += 1;
    try {
      const resp = await fetch("/api/health", { cache: "no-store" });
      if (resp.ok) {
        const health = await resp.json();
        if (health.status === "ok" && (attempts >= 2 || health.version === expectedVersion)) {
          clearInterval(timer);
          showToast("Server restarted successfully! Reloading...", "success");
          setTimeout(() => window.location.reload(), 800);
          return;
        }
      }
    } catch (_) {
      // Expected while server is restarting
    }
    if (attempts >= maxAttempts) {
      clearInterval(timer);
      window.location.reload();
    }
  }, 2000);
}

