import { env } from '../config/env.js';
import { requestLogFields } from '../utils/log-context.js';

function shouldLogRequest(req) {
  const route = req.path || req.originalUrl.split('?')[0];
  return route.startsWith('/api/')
    && route !== '/api/health'
    && !route.startsWith('/api/logs');
}

export function requestLogger(req, res, next) {
  // Consultas do próprio painel não podem alimentar as métricas que estão lendo.
  if (!shouldLogRequest(req)) return next();

  req.log.debug(requestLogFields(req, {
    event: 'HTTP_REQUEST_STARTED',
    context: { query: req.query }
  }), 'Requisição HTTP recebida');

  res.on('finish', () => {
    const responseTime = Number(process.hrtime.bigint() - req.startedAt) / 1_000_000;
    const fields = requestLogFields(req, {
      event: 'HTTP_REQUEST_COMPLETED',
      statusCode: res.statusCode,
      responseTime: Number(responseTime.toFixed(2))
    });
    const message = `Requisição ${req.method} ${req.originalUrl.split('?')[0]} concluída com status ${res.statusCode}`;

    if (responseTime > env.slowRequestThreshold && !req.slowRequestLogged) {
      req.log.warn({ ...fields, event: 'SLOW_REQUEST_DETECTED', context: { threshold: env.slowRequestThreshold } }, 'Requisição ultrapassou o tempo esperado');
    }

    if (res.statusCode >= 500) req.log.error(fields, message);
    else if (res.statusCode >= 400) req.log.warn(fields, message);
    else req.log.info(fields, message);
  });

  next();
}
