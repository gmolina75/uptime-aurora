/**
 * Uptime Aurora - Notification Channels & SSL Certificate Modals
 */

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

