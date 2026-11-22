/**
 * Uptime Aurora - Authenticated WebSocket Client
 */

let wsReconnectTimer = null;

function closeWebSocket() {
  if (wsReconnectTimer) {
    clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }
  if (state.ws) {
    const oldWs = state.ws;
    state.ws = null;
    oldWs.onclose = null;
    oldWs.close();
  }
  state.wsConnected = false;
  updateWsBadge();
}

function initWebSocket() {
  closeWebSocket();

  if (!state.token) {
    return;
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}/api/ws?token=${encodeURIComponent(state.token)}`;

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

  state.ws.onclose = (event) => {
    state.wsConnected = false;
    updateWsBadge();
    // Do not reconnect if logged out or rejected for auth failure (1008)
    if (state.token && event.code !== 1008) {
      wsReconnectTimer = setTimeout(initWebSocket, 4000);
    }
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
