const API_ROOT = '/api';

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const requestId = response.headers.get('x-request-id');
  let payload;
  try { payload = await response.json(); } catch { payload = null; }

  if (!response.ok) {
    const error = new Error(payload?.error?.message || `Falha HTTP ${response.status}`);
    error.status = response.status;
    error.code = payload?.error?.code;
    error.requestId = payload?.error?.requestId || requestId;
    throw error;
  }
  return { ...payload, requestId };
}

export const api = {
  health: () => apiRequest('/health'),
  login: (credentials) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  createOrder: (order) => apiRequest('/orders', { method: 'POST', body: JSON.stringify(order) }),
  listOrders: () => apiRequest('/orders'),
  clearOrders: () => apiRequest('/orders', { method: 'DELETE' }),
  simulate: (name) => apiRequest(`/simulations/${name}`, { method: 'POST' }),
  logs: (params = {}) => apiRequest(`/logs?${new URLSearchParams(params)}`),
  stats: () => apiRequest('/logs/stats'),
  trace: (requestId) => apiRequest(`/logs/${encodeURIComponent(requestId)}`),
  resetLogs: () => apiRequest('/logs/reset', { method: 'POST' })
};
