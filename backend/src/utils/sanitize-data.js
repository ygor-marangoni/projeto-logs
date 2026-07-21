const SENSITIVE_KEYS = new Set([
  'password',
  'senha',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'cookie',
  'cardnumber',
  'cvv'
]);

const REDACTED = '[REDACTED]';

export function sanitizeData(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (seen.has(value)) return '[CIRCULAR]';

  seen.add(value);

  if (Array.isArray(value)) {
    const sanitized = value.map((item) => sanitizeData(item, seen));
    seen.delete(value);
    return sanitized;
  }

  const sanitized = {};
  for (const [key, item] of Object.entries(value)) {
    sanitized[key] = SENSITIVE_KEYS.has(key.toLowerCase())
      ? REDACTED
      : sanitizeData(item, seen);
  }

  seen.delete(value);
  return sanitized;
}

export function safeUserIdentifier(email = '') {
  const normalized = String(email).trim().toLowerCase();
  if (!normalized.includes('@')) return normalized.slice(0, 3) || 'unknown';
  const [name, domain] = normalized.split('@');
  return `${name.slice(0, 2)}***@${domain}`;
}

export { REDACTED };
