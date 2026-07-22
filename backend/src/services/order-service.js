import { randomUUID } from 'node:crypto';
import { orders } from '../data/orders.js';

export function validateOrder(input) {
  const customer = String(input.customer || '').trim();
  const product = String(input.product || '').trim();
  const quantity = Number(input.quantity);
  const value = Number(input.value);

  if (!customer || !product || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(value) || value <= 0) {
    const error = new Error('Informe cliente, produto, quantidade e valor válidos.');
    error.statusCode = 400;
    error.code = 'INVALID_ORDER_DATA';
    throw error;
  }

  return { customer, product, quantity, value: Number(value.toFixed(2)) };
}

export function createOrder(input, userId = 'guest') {
  const data = validateOrder(input);
  const order = {
    id: `order-${randomUUID().slice(0, 8)}`,
    ...data,
    total: Number((data.quantity * data.value).toFixed(2)),
    status: 'created',
    userId,
    createdAt: new Date().toISOString()
  };
  orders.unshift(order);
  return order;
}

export function listOrders() {
  return [...orders];
}

export function clearOrders() {
  const removed = orders.length;
  orders.splice(0, orders.length);
  return removed;
}
