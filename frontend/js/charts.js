const charts = new Map();

const palette = {
  text: '#aaa89f', subtle: '#77766e', grid: 'rgba(168, 179, 155, .09)',
  accent: '#a8b39b', accentStrong: '#c4cdb9', panel: '#191916'
};

const commonOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 450 },
  layout: { padding: { top: 2, right: 4, bottom: 8, left: 4 } },
  plugins: {
    legend: { labels: { color: palette.text, boxWidth: 9, boxHeight: 9, usePointStyle: true, padding: 14, font: { family: 'Figtree', size: 12, weight: 600 } } },
    tooltip: { backgroundColor: '#11110f', borderColor: '#34342f', borderWidth: 1, padding: 11, titleColor: '#efeee8', bodyColor: palette.text, displayColors: true }
  },
  scales: {
    x: { border: { display: false }, grid: { display: false }, ticks: { color: palette.subtle, font: { family: 'Figtree', size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
    y: { beginAtZero: true, border: { display: false }, grid: { color: palette.grid }, ticks: { color: palette.subtle, precision: 0, padding: 8, font: { family: 'Figtree', size: 11 } } }
  }
};

function upsert(id, config) {
  if (!window.Chart) return;
  charts.get(id)?.destroy();
  const canvas = document.getElementById(id);
  if (canvas) charts.set(id, new window.Chart(canvas, config));
}

export function renderCharts(stats) {
  const byLevel = stats.byLevel || {};
  upsert('level-chart', {
    type: 'doughnut',
    data: { labels: ['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'], datasets: [{ data: ['debug','info','warn','error','fatal'].map((key) => byLevel[key] || 0), backgroundColor: ['#8b8e88','#91a58f','#c2a45e','#c46f65','#a9687f'], borderWidth: 0, spacing: 3 }] },
    options: { ...commonOptions, cutout: '72%', radius: '90%', scales: {}, plugins: { ...commonOptions.plugins, legend: { ...commonOptions.plugins.legend, position: 'right' } } }
  });

  const events = stats.eventsByMinute || [];
  upsert('timeline-chart', {
    type: 'line',
    data: { labels: events.map((item) => new Date(item.minute).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })), datasets: [{ label: 'Eventos relevantes', data: events.map((item) => item.count), borderColor: palette.accent, backgroundColor: 'rgba(168,179,155,.10)', fill: true, tension: .3, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 6, pointBackgroundColor: palette.panel, pointBorderColor: palette.accentStrong, pointBorderWidth: 2, pointHoverBackgroundColor: palette.accentStrong }] },
    options: { ...commonOptions, interaction: { intersect: false, mode: 'index' }, plugins: { ...commonOptions.plugins, legend: { display: false } } }
  });

  const statuses = stats.statusCodes || [];
  upsert('status-chart', {
    type: 'doughnut',
    data: { labels: statuses.map((item) => item.statusCode), datasets: [{ data: statuses.map((item) => item.count), backgroundColor: statuses.map((item) => Number(item.statusCode) >= 500 ? '#ff5d6c' : Number(item.statusCode) >= 400 ? '#f6b84a' : '#39d49a'), borderWidth: 0, spacing: 3 }] },
    options: { ...commonOptions, cutout: '72%', radius: '90%', scales: {}, plugins: { ...commonOptions.plugins, legend: { ...commonOptions.plugins.legend, position: 'right' } } }
  });

  const routes = stats.topRoutes || [];
  upsert('routes-chart', {
    type: 'bar',
    data: { labels: routes.map((item) => item.route.replace('/api/', '/')), datasets: [{ label: 'Eventos', data: routes.map((item) => item.count), backgroundColor: 'rgba(145,165,143,.82)', hoverBackgroundColor: palette.accentStrong, borderRadius: 6, borderSkipped: false, maxBarThickness: 20 }] },
    options: { ...commonOptions, indexAxis: 'y', plugins: { ...commonOptions.plugins, legend: { display: false } }, scales: { x: { ...commonOptions.scales.x, beginAtZero: true, grid: { color: palette.grid }, ticks: { ...commonOptions.scales.x.ticks, precision: 0 } }, y: { ...commonOptions.scales.y, grid: { display: false }, ticks: { ...commonOptions.scales.y.ticks, color: palette.text, padding: 7 } } } }
  });
}
