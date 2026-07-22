import { env } from '../config/env.js';
import { createDemoOrder, wait } from '../services/simulation-service.js';
import { requestLogFields } from '../utils/log-context.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function slow(req, res) {
  const duration = 2000 + Math.floor(Math.random() * 2001);
  await wait(duration);
  req.slowRequestLogged = true;
  req.log.warn(requestLogFields(req, {
    event: 'SLOW_REQUEST_DETECTED',
    statusCode: 200,
    responseTime: duration,
    context: { threshold: env.slowRequestThreshold, simulatedDelay: duration }
  }), 'Requisição simulada ultrapassou o limite de tempo esperado');
  return sendSuccess(res, { duration, threshold: env.slowRequestThreshold, message: 'Requisição lenta concluída.' });
}

export async function internalError(_req, _res) {
  const error = new Error('Falha interna intencional para demonstração');
  error.code = 'SIMULATED_INTERNAL_ERROR';
  error.event = 'INTERNAL_ERROR';
  error.context = { simulated: true, component: 'simulation-controller' };
  throw error;
}

export async function externalFailure(req, res) {
  req.log.error(requestLogFields(req, {
    event: 'EXTERNAL_SERVICE_FAILURE',
    statusCode: 503,
    context: { service: 'payment-gateway-demo', attempt: 1, simulated: true }
  }), 'Falha simulada de comunicação com o serviço externo');
  return sendError(res, 503, 'EXTERNAL_SERVICE_UNAVAILABLE', 'O serviço externo simulado está indisponível.', req.requestId);
}

export async function fatal(req, res) {
  req.log.fatal(requestLogFields(req, {
    event: 'FATAL_EVENT_SIMULATED',
    statusCode: 200,
    context: { simulated: true, serverContinuesRunning: true, resource: 'primary-log-storage' }
  }), 'Falha crítica simulada registrada; o servidor continuará em execução');
  return sendSuccess(res, { simulated: true, serverRunning: true, message: 'Evento fatal registrado com segurança.' });
}

export async function demoSequence(req, res) {
  const base = (event, context = {}) => requestLogFields(req, { event, context: { simulated: true, ...context } });
  req.log.info(base('DEMO_SEQUENCE_STARTED', { steps: 11 }), 'Sequência controlada de demonstração iniciada');
  req.log.debug(base('AUTHENTICATION_STARTED'), 'Credenciais demonstrativas em validação');
  req.log.info(base('LOGIN_SUCCEEDED', { userId: 'user-001' }), 'Login demonstrativo realizado com sucesso');
  const order = createDemoOrder('user-001');
  req.log.debug(base('ORDER_CALCULATION_COMPLETED', { orderId: order.id, total: order.total }), 'Pedido demonstrativo validado internamente');
  req.log.info(base('ORDER_CREATED', { orderId: order.id, total: order.total }), 'Pedido demonstrativo criado com sucesso');
  req.log.warn(base('LOGIN_FAILED', { identifier: 'de***@loglab.com', result: 'invalid_credentials' }), 'Tentativa de login inválida incluída na sequência');
  req.log.warn({ ...base('SLOW_REQUEST_DETECTED', { threshold: env.slowRequestThreshold }), responseTime: env.slowRequestThreshold + 750 }, 'Requisição lenta incluída na sequência');
  req.log.error(base('INTERNAL_ERROR', { component: 'demo-sequence' }), 'Erro interno controlado incluído na sequência');
  req.log.error(base('EXTERNAL_SERVICE_FAILURE', { service: 'payment-gateway-demo' }), 'Falha externa controlada incluída na sequência');
  req.log.fatal(base('FATAL_EVENT_SIMULATED', { serverContinuesRunning: true }), 'Evento fatal seguro incluído na sequência');
  req.log.info(base('DEMO_SEQUENCE_COMPLETED', { orderId: order.id }), 'Sequência controlada de demonstração concluída');
  return sendSuccess(res, { stepsGenerated: 11, requestId: req.requestId, orderId: order.id });
}
