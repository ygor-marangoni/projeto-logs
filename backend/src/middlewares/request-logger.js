import { env } from '../config/env.js';
import { requestLogFields } from '../utils/log-context.js';

export function requestLogger(req, res, next) {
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
