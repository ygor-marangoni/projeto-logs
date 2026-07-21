import { sanitizeData } from './sanitize-data.js';

export function requestLogFields(req, extra = {}) {
  return sanitizeData({
    requestId: req.requestId,
    method: req.method,
    route: req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : req.originalUrl?.split('?')[0],
    ip: req.ip,
    userAgent: req.get('user-agent') || 'unknown',
    userId: req.userId,
    ...extra
  });
}
