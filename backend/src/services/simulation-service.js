import { createOrder } from './order-service.js';

export function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function createDemoOrder(userId = 'user-001') {
  return createOrder({
    customer: 'Cliente Demonstração',
    product: 'Kit Observabilidade',
    quantity: 2,
    value: 34.95
  }, userId);
}
