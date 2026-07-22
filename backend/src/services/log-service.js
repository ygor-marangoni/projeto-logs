import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { logger, resetLogStreams } from '../config/logger.js';
import { filterLogs, paginateLogs, readLogs } from '../utils/log-reader.js';

export function queryLogs(filters) {
  return paginateLogs(filterLogs(readLogs(), filters), filters.page, filters.limit, filters.sort);
}

export function logsByRequestId(requestId) {
  return filterLogs(readLogs(), { requestId })
    .sort((a, b) => new Date(a.timestamp || a.time) - new Date(b.timestamp || b.time));
}

export function logStats({ importantOnly = false } = {}) {
  const logs = filterLogs(readLogs(), { importantOnly });
  const byLevel = { debug: 0, info: 0, warn: 0, error: 0, fatal: 0 };
  const routeCounts = new Map();
  const statusCounts = new Map();
  const minuteCounts = new Map();
  const responseTimes = [];

  const currentMinute = new Date();
  currentMinute.setSeconds(0, 0);
  for (let offset = 9; offset >= 0; offset -= 1) {
    const minute = new Date(currentMinute.getTime() - offset * 60_000);
    minuteCounts.set(minute.toISOString(), 0);
  }

  for (const entry of logs) {
    const level = String(entry.level || '').toLowerCase();
    if (level in byLevel) byLevel[level] += 1;
    if (entry.route) routeCounts.set(entry.route, (routeCounts.get(entry.route) || 0) + 1);
    if (entry.statusCode) statusCounts.set(String(entry.statusCode), (statusCounts.get(String(entry.statusCode)) || 0) + 1);
    if (Number.isFinite(Number(entry.responseTime))) responseTimes.push(Number(entry.responseTime));
    const date = new Date(entry.timestamp || entry.time);
    if (!Number.isNaN(date.getTime())) {
      date.setSeconds(0, 0);
      const key = date.toISOString();
      if (minuteCounts.has(key)) minuteCounts.set(key, minuteCounts.get(key) + 1);
    }
  }

  const rank = (map, keyName) => [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([key, count]) => ({ [keyName]: key, count }));

  return {
    total: logs.length,
    byLevel,
    errors: byLevel.error + byLevel.fatal,
    averageResponseTime: responseTimes.length
      ? Number((responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length).toFixed(2))
      : 0,
    slowRequests: logs.filter((entry) => entry.event === 'SLOW_REQUEST_DETECTED').length,
    topRoutes: rank(routeCounts, 'route'),
    statusCodes: rank(statusCounts, 'statusCode'),
    eventsByMinute: [...minuteCounts.entries()].map(([minute, count]) => ({ minute, count })),
    recentEvents: [...logs].sort((a, b) => new Date(b.timestamp || b.time) - new Date(a.timestamp || a.time)).slice(0, 8)
  };
}

export function resetLogs() {
  resetLogStreams();
  const archiveDirectory = path.join(env.logDirectory, 'archived');
  if (fs.existsSync(archiveDirectory)) {
    for (const file of fs.readdirSync(archiveDirectory)) {
      if (file.endsWith('.log')) fs.unlinkSync(path.join(archiveDirectory, file));
    }
  }
}

export function seedDemoLogs() {
  if (!env.seedDemoLogs || env.isTest) return false;
  const marker = path.join(env.logDirectory, '.demo-seeded');
  if (fs.existsSync(marker) || readLogs().length > 0) return false;

  const seed = [
    ['debug', 'HTTP_REQUEST_STARTED', 'Requisição de demonstração iniciada'],
    ['info', 'LOGIN_SUCCEEDED', 'Login de demonstração realizado com sucesso'],
    ['debug', 'ORDER_VALIDATION_STARTED', 'Validação interna do pedido iniciada'],
    ['info', 'ORDER_CREATED', 'Pedido de demonstração criado com sucesso'],
    ['info', 'ORDERS_LISTED', 'Pedidos de demonstração consultados'],
    ['warn', 'LOGIN_FAILED', 'Tentativa de login inválida registrada'],
    ['warn', 'SLOW_REQUEST_DETECTED', 'Requisição de demonstração ultrapassou o limite'],
    ['error', 'EXTERNAL_SERVICE_FAILURE', 'Serviço externo de demonstração indisponível'],
    ['error', 'INTERNAL_ERROR', 'Erro interno controlado registrado'],
    ['fatal', 'FATAL_EVENT_SIMULATED', 'Evento crítico simulado sem interromper o servidor'],
    ['info', 'HTTP_REQUEST_COMPLETED', 'Requisição de demonstração concluída'],
    ['debug', 'CACHE_LOOKUP', 'Consulta interna de cache demonstrada'],
    ['info', 'LOGS_VIEWED', 'Painel de logs acessado na demonstração'],
    ['warn', 'ROUTE_NOT_FOUND', 'Rota inexistente de demonstração acessada'],
    ['info', 'DEMO_SEQUENCE_STARTED', 'Sequência inicial de demonstração iniciada'],
    ['info', 'DEMO_SEQUENCE_COMPLETED', 'Sequência inicial de demonstração concluída']
  ];

  seed.forEach(([level, event, message], index) => {
    logger[level]({
      event,
      requestId: `seed-${String(Math.floor(index / 4) + 1).padStart(3, '0')}`,
      method: index % 2 ? 'POST' : 'GET',
      route: index % 3 ? '/api/orders' : '/api/auth/login',
      statusCode: level === 'error' ? 500 : level === 'warn' ? 400 : 200,
      responseTime: 30 + index * 17,
      userId: index % 2 ? 'user-001' : undefined,
      ip: '127.0.0.1',
      userAgent: 'LogLab Demo Seeder',
      context: { seeded: true, sequence: index + 1 }
    }, message);
  });
  fs.writeFileSync(marker, new Date().toISOString());
  return true;
}
