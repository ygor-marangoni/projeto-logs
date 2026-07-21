import { env } from '../config/env.js';
import { logStats, logsByRequestId, queryLogs, resetLogs } from '../services/log-service.js';
import { requestLogFields } from '../utils/log-context.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const hasFilters = Object.keys(req.query).some((key) => !['page', 'limit', 'sort'].includes(key) && req.query[key]);
  req.log.info(requestLogFields(req, {
    event: hasFilters ? 'LOGS_FILTERED' : 'LOGS_VIEWED',
    context: { filters: req.query }
  }), hasFilters ? 'Logs consultados com aplicação de filtros' : 'Logs consultados no painel');
  const result = queryLogs(req.query);
  return res.json({ success: true, data: result.data, pagination: result.pagination });
}

export async function stats(req, res) {
  req.log.debug(requestLogFields(req, { event: 'LOG_STATS_CALCULATED' }), 'Estatísticas dos logs calculadas');
  return sendSuccess(res, logStats());
}

export async function byRequestId(req, res) {
  const data = logsByRequestId(req.params.requestId);
  req.log.info(requestLogFields(req, {
    event: 'LOGS_FILTERED',
    context: { correlatedRequestId: req.params.requestId, eventsFound: data.length }
  }), 'Eventos correlacionados por requestId consultados');
  return sendSuccess(res, data);
}

export async function reset(req, res) {
  if (!env.demoMode) {
    return sendError(res, 403, 'DEMO_MODE_DISABLED', 'A limpeza de logs está desativada fora do modo de demonstração.', req.requestId);
  }
  resetLogs();
  return sendSuccess(res, { cleared: true, message: 'Logs demonstrativos removidos.' });
}
