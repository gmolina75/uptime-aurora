/**
 * Uptime Aurora - Response-Time Chart (Chart.js) & Network Map (Leaflet)
 */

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

