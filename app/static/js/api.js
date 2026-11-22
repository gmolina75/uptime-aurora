/**
 * Uptime Aurora - REST API Helpers & Data Fetching
 */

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

