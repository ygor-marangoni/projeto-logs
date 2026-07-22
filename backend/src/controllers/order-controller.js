import { env } from '../config/env.js';
import { clearOrders, createOrder, listOrders } from '../services/order-service.js';
import { requestLogFields } from '../utils/log-context.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function create(req, res) {
  const userId = req.get('x-user-id') || 'user-001';
  req.userId = userId;
  req.log.debug(requestLogFields(req, {
    event: 'ORDER_PROCESSING_STARTED',
    context: { fieldsReceived: Object.keys(req.body || {}) }
  }), 'Processamento interno do pedido iniciado');

  const order = createOrder(req.body || {}, userId);

  req.log.debug(requestLogFields(req, {
    event: 'ORDER_CALCULATION_COMPLETED',
    context: { orderId: order.id, quantity: order.quantity, unitValue: order.value, total: order.total }
  }), 'Cálculo e validação do pedido concluídos');

  req.log.info(requestLogFields(req, {
    event: 'ORDER_CREATED',
    statusCode: 201,
    context: { orderId: order.id, product: order.product, total: order.total }
  }), 'Pedido criado com sucesso');

  return sendSuccess(res, order, 201);
}

export async function list(req, res) {
  const data = listOrders();
  req.log.info(requestLogFields(req, {
    event: 'ORDERS_LISTED',
    statusCode: 200,
    context: { count: data.length }
  }), 'Lista de pedidos consultada com sucesso');
  return sendSuccess(res, data);
}

export async function clear(req, res) {
  if (!env.demoMode) {
    return sendError(res, 403, 'DEMO_MODE_DISABLED', 'A limpeza de pedidos está desativada fora do modo de demonstração.', req.requestId);
  }
  const removed = clearOrders();
  req.log.info(requestLogFields(req, {
    event: 'ORDERS_CLEARED',
    statusCode: 200,
    context: { removed }
  }), 'Pedidos em memória removidos');
  return sendSuccess(res, { cleared: true, removed });
}
