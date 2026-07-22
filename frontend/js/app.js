import { api } from './api.js';
import { escapeHtml, formatCurrency, formatDate, initializeIcons } from './utils.js';

const elements = {};

document.addEventListener('DOMContentLoaded', () => {
  Object.assign(elements, {
    requestId: document.querySelector('#latest-request-id'),
    loginForm: document.querySelector('#login-form'),
    invalidLogin: document.querySelector('#invalid-login'),
    orderForm: document.querySelector('#order-form'),
    ordersList: document.querySelector('#orders-list'),
    toastRegion: document.querySelector('#toast-region'),
    startPresentation: document.querySelector('#start-presentation'),
    investigatePresentation: document.querySelector('#investigate-presentation')
  });
  bindEvents();
  loadOrders();
  initializeIcons();
});

function bindEvents() {
  elements.loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    performLogin(false, event.submitter);
  });
  elements.invalidLogin.addEventListener('click', () => performLogin(true, elements.invalidLogin));
  elements.orderForm.addEventListener('submit', createOrder);
  document.querySelector('#refresh-orders').addEventListener('click', loadOrders);
  document.querySelector('#clear-orders').addEventListener('click', clearOrders);
  document.querySelector('#toggle-password').addEventListener('click', (event) => {
    const input = document.querySelector('#login-password');
    input.type = input.type === 'password' ? 'text' : 'password';
    event.currentTarget.innerHTML = `<i data-lucide="${input.type === 'password' ? 'eye' : 'eye-off'}"></i>`;
    initializeIcons();
  });
  document.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => runLabAction(button)));
  elements.startPresentation.addEventListener('click', startPresentation);
}

async function startPresentation() {
  setBusy(elements.startPresentation, true);
  try {
    const result = await api.simulate('demo-sequence');
    const requestId = result.requestId;
    setLatestRequest(requestId);
    sessionStorage.setItem('loglab-presentation-request', requestId);
    elements.investigatePresentation.href = `logs.html?presentation=1&requestId=${encodeURIComponent(requestId)}`;
    elements.investigatePresentation.hidden = false;
    elements.startPresentation.hidden = true;
    toast('Caso pronto para investigar', 'Agora abra o painel e acompanhe todos os eventos pelo mesmo requestId.', 'success');
    initializeIcons();
  } catch (error) {
    toast('Não foi possível preparar o caso', error.message, 'error');
  } finally {
    setBusy(elements.startPresentation, false);
  }
}

async function performLogin(invalid, button) {
  const email = document.querySelector('#login-email').value;
  const password = invalid ? 'senha-incorreta' : document.querySelector('#login-password').value;
  setBusy(button, true);
  try {
    const result = await api.login({ email, password });
    setLatestRequest(result.requestId);
    toast('Login realizado', `Evento INFO registrado · ${shortId(result.requestId)}`, 'success');
  } catch (error) {
    setLatestRequest(error.requestId);
    toast(invalid ? 'Login inválido registrado' : 'Falha no login', `${error.message} · ${shortId(error.requestId)}`, invalid ? 'warn' : 'error');
  } finally { setBusy(button, false); }
}

async function createOrder(event) {
  event.preventDefault();
  const button = event.submitter;
  const data = {
    customer: document.querySelector('#order-customer').value,
    product: document.querySelector('#order-product').value,
    quantity: Number(document.querySelector('#order-quantity').value),
    value: Number(document.querySelector('#order-value').value)
  };
  setBusy(button, true);
  try {
    const result = await api.createOrder(data);
    setLatestRequest(result.requestId);
    toast('Pedido criado', `Eventos DEBUG e INFO registrados · ${shortId(result.requestId)}`, 'success');
    await loadOrders(false);
  } catch (error) { toast('Pedido não criado', error.message, 'error'); }
  finally { setBusy(button, false); }
}

async function loadOrders(showFeedback = false) {
  try {
    const result = await api.listOrders();
    const orders = result.data || [];
    elements.ordersList.innerHTML = orders.length ? orders.map((order) => `
      <article class="order-row">
        <span><strong>${escapeHtml(order.customer)}</strong><small>${escapeHtml(order.id)}</small></span>
        <span><strong>${escapeHtml(order.product)}</strong><small>${formatDate(order.createdAt)}</small></span>
        <span><strong>${order.quantity} un.</strong></span>
        <span class="price">${formatCurrency(order.total)}</span>
        <span class="order-status">CRIADO</span>
      </article>`).join('') : '<div class="empty-inline"><i data-lucide="inbox"></i><span>Nenhum pedido criado nesta execução.</span></div>';
    if (showFeedback) toast('Pedidos atualizados', `${orders.length} registro(s) em memória.`, 'success');
    initializeIcons();
  } catch (error) { elements.ordersList.innerHTML = `<div class="empty-inline"><span>${escapeHtml(error.message)}</span></div>`; }
}

async function clearOrders() {
  if (!window.confirm('Remover todos os pedidos desta execução?')) return;
  const button = document.querySelector('#clear-orders');
  setBusy(button, true);
  try {
    const result = await api.clearOrders();
    await loadOrders(false);
    toast('Pedidos removidos', `${result.data.removed} pedido(s) apagado(s) da memória.`, 'success');
  } catch (error) {
    toast('Não foi possível limpar os pedidos', error.message, 'error');
  } finally {
    setBusy(button, false);
  }
}

async function runLabAction(button) {
  const action = button.dataset.action;
  if (action === 'invalid') return performLogin(true, button);
  if (action === 'order') {
    setBusy(button, true);
    try {
      const result = await api.createOrder({ customer: 'Cliente Demonstração', product: 'Kit Observabilidade', quantity: 2, value: 34.95 });
      setLatestRequest(result.requestId);
      toast('Pedido de exemplo criado', `DEBUG e INFO registrados · ${shortId(result.requestId)}`, 'success');
      await loadOrders();
    } catch (error) { toast('Falha na simulação', error.message, 'error'); }
    finally { setBusy(button, false); }
    return;
  }
  const mapping = {
    slow: ['slow', 'Requisição lenta concluída e evento WARN registrado.'],
    error: ['error', 'Erro interno controlado e evento ERROR registrado.'],
    external: ['external-failure', 'Falha externa simulada e evento ERROR registrado.'],
    fatal: ['fatal', 'Evento FATAL registrado; o servidor segue ativo.']
  };
  return runSimulation(...mapping[action], button);
}

async function runSimulation(name, messageOrButton, possibleMessage) {
  const button = typeof messageOrButton === 'string' ? possibleMessage : messageOrButton;
  const message = typeof messageOrButton === 'string' ? messageOrButton : possibleMessage;
  setBusy(button, true);
  try {
    const result = await api.simulate(name);
    setLatestRequest(result.requestId);
    toast('Simulação concluída', `${message} · ${shortId(result.requestId)}`, name === 'fatal' ? 'warn' : 'success');
    if (name === 'demo-sequence') await loadOrders();
  } catch (error) {
    setLatestRequest(error.requestId);
    const expected = ['error', 'external-failure'].includes(name);
    toast(expected ? 'Simulação concluída' : 'Falha na simulação', `${message || error.message} · ${shortId(error.requestId)}`, expected ? 'warn' : 'error');
  } finally { setBusy(button, false); }
}

function setBusy(button, busy) {
  if (!button) return;
  button.disabled = busy;
  button.dataset.original ||= button.innerHTML;
  button.innerHTML = busy ? '<i data-lucide="loader-circle" class="spin"></i> Processando' : button.dataset.original;
  initializeIcons();
}

function setLatestRequest(id) {
  if (id) elements.requestId.textContent = `requestId: ${id}`;
}

function shortId(id) { return id ? `${id.slice(0, 8)}…` : 'sem requestId'; }

function toast(title, detail, type = 'success') {
  const item = document.createElement('div');
  item.className = `toast ${type}`;
  item.innerHTML = `<i data-lucide="${type === 'error' ? 'circle-x' : type === 'warn' ? 'triangle-alert' : 'circle-check'}"></i><span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span><button aria-label="Fechar"><i data-lucide="x"></i></button>`;
  item.querySelector('button').addEventListener('click', () => item.remove());
  elements.toastRegion.appendChild(item);
  initializeIcons();
  setTimeout(() => item.remove(), 6500);
}
