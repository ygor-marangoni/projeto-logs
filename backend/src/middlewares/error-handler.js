import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { requestLogFields } from '../utils/log-context.js';
import { sendError } from '../utils/response.js';

export function errorHandler(error, req, res, _next) {
  const statusCode = Number(error.statusCode || error.status) || 500;
  const invalidJson = error.type === 'entity.parse.failed';
  const code = invalidJson ? 'INVALID_JSON' : (error.code || 'INTERNAL_SERVER_ERROR');
  const safeMessage = invalidJson
    ? 'O corpo JSON enviado é inválido.'
    : statusCode >= 500 ? 'Não foi possível concluir a operação.' : error.message;

  (req.log || logger).error(requestLogFields(req, {
    event: error.event || 'INTERNAL_ERROR',
    statusCode,
    error: {
      name: error.name,
      message: error.message,
      ...(env.isDevelopment || env.isTest ? { stack: error.stack } : {})
    },
    context: error.context
  }), 'Exceção capturada pelo tratamento global de erros');

  return sendError(res, statusCode, code, safeMessage, req.requestId);
}
