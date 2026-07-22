import { api } from './api.js';
import { renderCharts } from './charts.js';
import { copyText, debounce, escapeHtml, formatDate, initializeIcons, statusClass } from './utils.js';

const state = { page: 1, limit: 20, totalPages: 1, selected: null, autoTimer: null, loading: false, presentationRequestId: null };
const elements = {};

document.addEventListener('DOMContentLoaded', () => {
  Object.assign(elements, {
    filters: document.querySelector('#filters-form'), logsBody: document.querySelector('#logs-body'),
    tableState: document.querySelector('#table-state'), resultsCount: document.querySelector('#results-count'),
    paginationInfo: document.querySelector('#pagination-info'), pageNumbers: document.querySelector('#page-numbers'),
    previous: document.querySelector('#previous-page'), next: document.querySelector('#next-page'),
    detailsModal: document.querySelector('#details-modal'), traceModal: document.querySelector('#trace-modal'),
    detailsContent: document.querySelector('#details-content'), toastRegion: document.querySelector('#toast-region')
  });
  bindEvents();
  setupPresentationMode();
  initializeIcons();
  refreshAll();
});

function bindEvents() {
  const refilter = debounce(() => { state.page = 1; loadLogs(); }, 350);
  elements.filters.addEventListener('input', refilter);
  elements.filters.addEventListener('submit', (event) => event.preventDefault());
  document.querySelector('#clear-filters').addEventListener('click', () => {
    elements.filters.reset();
    state.page = 1;
    exitPresentationMode();
    loadLogs();
  });
  document.querySelector('#refresh-data').addEventListener('click', refreshAll);
  document.querySelector('#page-limit').addEventListener('change', (event) => { state.limit = Number(event.target.value); state.page = 1; loadLogs(); });
  document.querySelector('#sort-order').addEventListener('change', () => { state.page = 1; loadLogs(); });
  elements.previous.addEventListener('click', () => changePage(state.page - 1));
  elements.next.addEventListener('click', () => changePage(state.page + 1));
  document.querySelector('#auto-refresh').addEventListener('change', toggleAutoRefresh);
  document.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', closeDetails));
  document.querySelectorAll('[data-close-trace]').forEach((button) => button.addEventListener('click', closeTrace));
  elements.detailsModal.addEventListener('click', (event) => { if (event.target === elements.detailsModal) closeDetails(); });
  elements.traceModal.addEventListener('click', (event) => { if (event.target === elements.traceModal) closeTrace(); });
  document.querySelector('#copy-request').addEventListener('click', () => copySelected('request'));
  document.querySelector('#copy-json').addEventListener('click', () => copySelected('json'));
  document.querySelector('#show-trace').addEventListener('click', () => state.selected?.requestId && openTrace(state.selected.requestId));
  document.querySelector('#open-presentation-trace').addEventListener('click', () => state.presentationRequestId && openTrace(state.presentationRequestId));
  document.querySelector('#exit-presentation').addEventListener('click', () => {
    elements.filters.reset();
    state.page = 1;
    exitPresentationMode();
    refreshAll();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { closeDetails(); closeTrace(); } });
}

function setupPresentationMode() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('presentation') !== '1') return;
  const requestId = params.get('requestId') || sessionStorage.getItem('loglab-presentation-request');
  if (!requestId) return;
  state.presentationRequestId = requestId;
  elements.filters.elements.requestId.value = requestId;
  document.querySelector('#presentation-request-id').textContent = requestId;
  document.querySelector('#investigation-guide').hidden = false;
  document.querySelector('#case-summary').hidden = false;
  document.body.classList.add('case-mode');
  loadPresentationSummary(requestId);
}

function exitPresentationMode() {
  if (!state.presentationRequestId) return;
  state.presentationRequestId = null;
  document.querySelector('#investigation-guide').hidden = true;
  document.querySelector('#case-summary').hidden = true;
  document.body.classList.remove('case-mode');
  window.history.replaceState({}, '', 'logs.html');
}

async function loadPresentationSummary(requestId) {
  try {
    const { data } = await api.trace(requestId);
    const firstTimestamp = data[0]?.timestamp || data[0]?.time;
    const lastTimestamp = data.at(-1)?.timestamp || data.at(-1)?.time;
    const completed = data.find((entry) => entry.event === 'HTTP_REQUEST_COMPLETED');
    const timestampDuration = data.length > 1 ? Math.max(0, new Date(lastTimestamp) - new Date(firstTimestamp)) : 0;
    const duration = Number.isFinite(Number(completed?.responseTime)) ? Number(completed.responseTime) : timestampDuration;
    const route = data.find((entry) => entry.route)?.route || '—';
    const levelCounts = data.reduce((counts, entry) => {
      const level = String(entry.level || 'debug').toLowerCase();
      counts[level] = (counts[level] || 0) + 1;
      return counts;
    }, {});

    document.querySelector('#case-events').textContent = data.length;
    document.querySelector('#case-severity').textContent = highestLevel(data);
    document.querySelector('#case-duration').textContent = `${duration.toFixed(2)} ms`;
    document.querySelector('#case-status').textContent = completed?.statusCode || '—';
    document.querySelector('#case-route').textContent = route;
    document.querySelector('#case-levels').innerHTML = ['debug', 'info', 'warn', 'error', 'fatal']
      .filter((level) => levelCounts[level])
      .map((level) => `<span class="level-badge ${level}">${level.toUpperCase()} · ${levelCounts[level]}</span>`)
      .join('');
  } catch (error) {
    toast('Resumo do caso indisponível', error.message, 'error');
  }
}

async function refreshAll() {
  if (state.loading) return;
  const icon = document.querySelector('#refresh-data svg');
  icon?.classList.add('spin');
  await Promise.allSettled([loadStats(), loadLogs()]);
  icon?.classList.remove('spin');
  document.querySelector('#last-update').textContent = new Date().toLocaleTimeString('pt-BR');
}

async function loadStats() {
  try {
    const { data } = await api.stats();
    document.querySelector('#stat-total').textContent = data.total;
    document.querySelector('#stat-info').textContent = data.byLevel.info || 0;
    document.querySelector('#stat-warn').textContent = data.byLevel.warn || 0;
    document.querySelector('#stat-error').textContent = data.byLevel.error || 0;
    document.querySelector('#stat-fatal').textContent = data.byLevel.fatal || 0;
    document.querySelector('#stat-time').textContent = `${data.averageResponseTime} ms`;
    renderCharts(data);
  } catch (error) { toast('Estatísticas indisponíveis', error.message, 'error'); }
}

function currentFilters() {
  const params = {};
  for (const [key, value] of new FormData(elements.filters)) {
    if (value) params[key] = ['from', 'to'].includes(key) ? new Date(value).toISOString() : value;
  }
  const importantOnly = !Object.keys(params).length;
  if (importantOnly) params.importantOnly = 'true';
  params.page = state.page;
  params.limit = state.limit;
  params.sort = document.querySelector('#sort-order').value;
  return params;
}

async function loadLogs() {
  state.loading = true;
  showSkeleton();
  try {
    const result = await api.logs(currentFilters());
    state.totalPages = result.pagination.totalPages;
    if (state.page > state.totalPages) { state.page = state.totalPages; return loadLogs(); }
    renderRows(result.data);
    renderPagination(result.pagination);
  } catch (error) {
    elements.logsBody.innerHTML = '';
    elements.tableState.className = 'table-state visible';
    elements.tableState.innerHTML = `<i data-lucide="wifi-off"></i><strong>Não foi possível carregar os logs</strong><span>${escapeHtml(error.message)}</span>`;
    initializeIcons();
  } finally { state.loading = false; }
}

function showSkeleton() {
  elements.tableState.className = 'table-state';
  elements.logsBody.innerHTML = Array.from({ length: 7 }, () => `<tr class="skeleton-row">${Array.from({length:8},()=>'<td><span></span></td>').join('')}</tr>`).join('');
}

function renderRows(logs) {
  if (!logs.length) {
    elements.logsBody.innerHTML = '';
    elements.tableState.className = 'table-state visible';
    elements.tableState.innerHTML = '<i data-lucide="search-x"></i><strong>Nenhum log encontrado</strong><span>Ajuste ou limpe os filtros aplicados.</span>';
    initializeIcons();
    return;
  }
  elements.tableState.className = 'table-state';
  elements.logsBody.innerHTML = logs.map((log, index) => {
    const timestamp = log.timestamp || log.time;
    const level = String(log.level || 'debug').toLowerCase();
    return `<tr class="${['error','fatal'].includes(level) ? `row-${level}` : ''}" data-row="${index}">
      <td>${formatDate(timestamp)}</td><td><span class="level-badge ${escapeHtml(level)}">${escapeHtml(level.toUpperCase())}</span></td>
      <td class="log-event"><strong>${escapeHtml(log.event || 'UNSPECIFIED_EVENT')}</strong><small title="${escapeHtml(log.message || '')}">${escapeHtml(log.message || '—')}</small></td>
      <td class="route-cell"><span class="method">${escapeHtml(log.method || '—')}</span>${escapeHtml(log.route || '—')}</td>
      <td>${log.statusCode ? `<span class="status-badge ${statusClass(log.statusCode)}">${log.statusCode}</span>` : '—'}</td>
      <td class="time-cell">${Number.isFinite(Number(log.responseTime)) ? `${Number(log.responseTime).toFixed(0)} ms` : '—'}</td>
      <td>${log.requestId ? `<button class="request-link" data-trace="${escapeHtml(log.requestId)}" title="Rastrear ${escapeHtml(log.requestId)}">${escapeHtml(log.requestId)}</button>` : '—'}</td>
      <td><button class="detail-button" data-details="${index}" aria-label="Ver detalhes"><i data-lucide="panel-right-open"></i></button></td>
    </tr>`;
  }).join('');
  elements.logsBody.querySelectorAll('tr').forEach((row) => row.addEventListener('click', () => openDetails(logs[Number(row.dataset.row)])));
  elements.logsBody.querySelectorAll('[data-details]').forEach((button) => button.addEventListener('click', (event) => { event.stopPropagation(); openDetails(logs[Number(button.dataset.details)]); }));
  elements.logsBody.querySelectorAll('[data-trace]').forEach((button) => button.addEventListener('click', (event) => { event.stopPropagation(); openTrace(button.dataset.trace); }));
  initializeIcons();
}

function renderPagination(pagination) {
  elements.resultsCount.textContent = `${pagination.totalItems} registro(s) encontrado(s)`;
  elements.paginationInfo.textContent = `Página ${pagination.page} de ${pagination.totalPages}`;
  elements.previous.disabled = pagination.page <= 1;
  elements.next.disabled = pagination.page >= pagination.totalPages;
  const start = Math.max(1, pagination.page - 2);
  const end = Math.min(pagination.totalPages, start + 4);
  elements.pageNumbers.innerHTML = Array.from({ length: end - start + 1 }, (_, i) => start + i).map((page) => `<button class="page-number ${page === pagination.page ? 'active' : ''}" data-page="${page}">${page}</button>`).join('');
  elements.pageNumbers.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => changePage(Number(button.dataset.page))));
}

function changePage(page) { if (page >= 1 && page <= state.totalPages && page !== state.page) { state.page = page; loadLogs(); } }

function openDetails(log) {
  state.selected = log;
  const level = String(log.level || 'debug').toLowerCase();
  const stack = log.error?.stack || log.stack;
  elements.detailsContent.innerHTML = `
    <div class="detail-overview">
      ${detailItem('Nível', `<span class="level-badge ${escapeHtml(level)}">${escapeHtml(level.toUpperCase())}</span>`)}
      ${detailItem('Evento', escapeHtml(log.event || '—'))}
      ${detailItem('Horário', formatDate(log.timestamp || log.time))}
      ${detailItem('Rota', escapeHtml(`${log.method || '—'} ${log.route || '—'}`))}
      ${detailItem('Status HTTP', escapeHtml(log.statusCode || '—'))}
      ${detailItem('Tempo de resposta', Number.isFinite(Number(log.responseTime)) ? `${Number(log.responseTime).toFixed(2)} ms` : '—')}
    </div>
    <section class="detail-section"><h3>Mensagem</h3><div class="json-block">${escapeHtml(log.message || '—')}</div></section>
    ${log.context ? `<section class="detail-section"><h3>Contexto adicional</h3><pre class="json-block">${escapeHtml(JSON.stringify(log.context, null, 2))}</pre></section>` : ''}
    ${stack ? `<section class="detail-section"><h3>Stack trace</h3><pre class="stack-block">${escapeHtml(stack)}</pre></section>` : ''}
    <section class="teaching-note"><span><i data-lucide="lightbulb"></i></span><div><small>O QUE ESTE REGISTRO ENSINA</small><strong>${escapeHtml(logTeaching(log))}</strong></div></section>
    <section class="detail-section"><h3>Objeto JSON completo</h3><pre class="json-block">${escapeHtml(JSON.stringify(log, null, 2))}</pre></section>`;
  document.querySelector('#show-trace').disabled = !log.requestId;
  document.querySelector('#copy-request').disabled = !log.requestId;
  elements.detailsModal.hidden = false;
  document.body.style.overflow = 'hidden';
  initializeIcons();
}

function detailItem(label, value) { return `<div class="detail-item"><small>${label}</small><strong>${value}</strong></div>`; }
function closeDetails() { elements.detailsModal.hidden = true; if (elements.traceModal.hidden) document.body.style.overflow = ''; }
function closeTrace() { elements.traceModal.hidden = true; if (elements.detailsModal.hidden) document.body.style.overflow = ''; }

async function openTrace(requestId) {
  closeDetails();
  elements.traceModal.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#trace-request-id').textContent = requestId;
  document.querySelector('#trace-summary').innerHTML = '';
  document.querySelector('#trace-timeline').innerHTML = '<div class="table-state visible"><i data-lucide="loader-circle" class="spin"></i><span>Correlacionando eventos...</span></div>';
  initializeIcons();
  try {
    const { data } = await api.trace(requestId);
    const duration = data.length > 1 ? new Date(data.at(-1).timestamp || data.at(-1).time) - new Date(data[0].timestamp || data[0].time) : 0;
    document.querySelector('#trace-summary').innerHTML = `${detailItem('Eventos correlacionados', data.length)}${detailItem('Duração observada', `${Math.max(0, duration)} ms`)}${detailItem('Maior severidade', highestLevel(data))}`;
    const startedAt = data.length ? new Date(data[0].timestamp || data[0].time).getTime() : 0;
    document.querySelector('#trace-timeline').innerHTML = data.length ? data.map((log, index) => {
      const elapsed = Math.max(0, new Date(log.timestamp || log.time).getTime() - startedAt);
      return `<article class="timeline-item ${escapeHtml(log.level || 'debug')}"><header><strong><span class="timeline-step">${index + 1}</span>${escapeHtml(log.event || 'UNSPECIFIED_EVENT')}</strong><time>+${elapsed} ms · ${formatDate(log.timestamp || log.time)}</time></header><p>${escapeHtml(log.message || '—')}</p></article>`;
    }).join('') : '<div class="table-state visible"><i data-lucide="unlink"></i><span>Nenhum evento associado a este requestId.</span></div>';
    initializeIcons();
  } catch (error) { document.querySelector('#trace-timeline').innerHTML = `<div class="table-state visible"><i data-lucide="circle-x"></i><span>${escapeHtml(error.message)}</span></div>`; initializeIcons(); }
}

function highestLevel(logs) {
  const order = ['debug', 'info', 'warn', 'error', 'fatal'];
  return logs.reduce((highest, log) => order.indexOf(log.level) > order.indexOf(highest) ? log.level : highest, 'debug').toUpperCase();
}

function logTeaching(log) {
  const level = String(log.level || 'debug').toLowerCase();
  const lessons = {
    debug: 'DEBUG revela etapas internas úteis para diagnosticar o processamento sem alterar a resposta ao usuário.',
    info: 'INFO confirma que uma etapa esperada do negócio aconteceu e deixa evidência operacional consultável.',
    warn: 'WARN indica uma situação anormal ou arriscada que foi tratada e ainda não interrompeu o sistema.',
    error: 'ERROR registra uma falha capturada com contexto suficiente para investigar sua causa e impacto.',
    fatal: 'FATAL sinaliza a maior severidade: uma condição crítica que exige atenção imediata da operação.'
  };
  const correlation = log.requestId ? ' O requestId conecta este evento aos demais passos da mesma requisição.' : '';
  return `${lessons[level] || lessons.debug}${correlation}`;
}

async function copySelected(type) {
  if (!state.selected) return;
  await copyText(type === 'json' ? JSON.stringify(state.selected, null, 2) : state.selected.requestId);
  toast(type === 'json' ? 'JSON copiado' : 'RequestId copiado', 'Conteúdo enviado para a área de transferência.', 'success');
}

function toggleAutoRefresh(event) {
  clearInterval(state.autoTimer);
  state.autoTimer = event.target.checked ? setInterval(refreshAll, 5000) : null;
  toast(event.target.checked ? 'Atualização automática ativada' : 'Atualização automática desativada', event.target.checked ? 'Os dados serão atualizados a cada 5 segundos.' : 'Use o botão Atualizar quando necessário.', 'success');
}

function toast(title, detail, type = 'success') {
  const item = document.createElement('div'); item.className = `toast ${type}`;
  item.innerHTML = `<i data-lucide="${type === 'error' ? 'circle-x' : 'circle-check'}"></i><span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span><button aria-label="Fechar"><i data-lucide="x"></i></button>`;
  item.querySelector('button').onclick = () => item.remove(); elements.toastRegion.appendChild(item); initializeIcons(); setTimeout(() => item.remove(), 5000);
}
