import { Router } from 'express';
import { create, list } from '../controllers/order-controller.js';
import { asyncHandler } from '../utils/async-handler.js';

export const orderRoutes = Router();
orderRoutes.route('/').get(asyncHandler(list)).post(asyncHandler(create));
