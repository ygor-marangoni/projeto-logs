import { requestLogFields } from '../utils/log-context.js';
import { sendError } from '../utils/response.js';

export function notFound(req, res) {
  req.log.warn(requestLogFields(req, {
    event: 'ROUTE_NOT_FOUND',
    statusCode: 404,
    context: { requestedPath: req.originalUrl }
  }), 'Tentativa de acesso a uma rota inexistente');

  return sendError(res, 404, 'ROUTE_NOT_FOUND', 'A rota solicitada não foi encontrada.', req.requestId);
}
