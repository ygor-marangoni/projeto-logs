import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

const TECHNICAL_EVENTS = new Set([
  'HTTP_REQUEST_STARTED',
  'HTTP_REQUEST_COMPLETED',
  'LOGS_VIEWED',
  'LOGS_FILTERED',
  'LOG_STATS_CALCULATED',
  'ORDERS_LISTED',
  'DEMO_SEQUENCE_STARTED',
  'DEMO_SEQUENCE_COMPLETED'
]);

function isImportantLog(entry) {
  return String(entry.level || '').toLowerCase() !== 'debug'
    && !TECHNICAL_EVENTS.has(entry.event);
}

function applicationLogFiles() {
  const archiveDirectory = path.join(env.logDirectory, 'archived');
  const archived = fs.existsSync(archiveDirectory)
    ? fs.readdirSync(archiveDirectory)
      .filter((name) => name.startsWith('application-') && name.endsWith('.log'))
      .map((name) => path.join(archiveDirectory, name))
    : [];
  return [...archived, path.join(env.logDirectory, 'application.log')];
}

export function readLogs() {
  const entries = [];
  for (const file of applicationLogFiles()) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        entries.push(JSON.parse(line));
      } catch {
        // Uma linha incompleta durante uma escrita concorrente é ignorada com segurança.
      }
    }
  }
  return entries;
}

export function filterLogs(logs, filters = {}) {
  const searchableFields = ['message', 'event', 'requestId', 'route', 'userId'];
  const exactFields = ['event', 'method', 'route', 'requestId', 'userId', 'ip'];
  const levels = filters.level ? String(filters.level).toLowerCase().split(',') : null;
  const from = filters.from ? new Date(filters.from).getTime() : null;
  const to = filters.to ? new Date(filters.to).getTime() : null;
  const search = String(filters.search || '').trim().toLowerCase();

  return logs.filter((entry) => {
    if (String(filters.importantOnly).toLowerCase() === 'true' && !isImportantLog(entry)) return false;
    if (levels && !levels.includes(String(entry.level).toLowerCase())) return false;
    for (const field of exactFields) {
      if (filters[field] && String(entry[field] || '').toLowerCase() !== String(filters[field]).toLowerCase()) return false;
    }
    if (filters.statusCode && Number(entry.statusCode) !== Number(filters.statusCode)) return false;
    const timestamp = new Date(entry.timestamp || entry.time).getTime();
    if (from && (!timestamp || timestamp < from)) return false;
    if (to && (!timestamp || timestamp > to)) return false;
    if (search && !searchableFields.some((field) => String(entry[field] || '').toLowerCase().includes(search))) return false;
    return true;
  });
}

export function paginateLogs(logs, page = 1, limit = 20, sort = 'desc') {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const direction = String(sort).toLowerCase() === 'asc' ? 1 : -1;
  const sorted = [...logs].sort((a, b) => direction * (new Date(a.timestamp || a.time) - new Date(b.timestamp || b.time)));
  const start = (safePage - 1) * safeLimit;
  return {
    data: sorted.slice(start, start + safeLimit),
    pagination: {
      page: safePage,
      limit: safeLimit,
      totalItems: sorted.length,
      totalPages: Math.max(1, Math.ceil(sorted.length / safeLimit))
    }
  };
}
