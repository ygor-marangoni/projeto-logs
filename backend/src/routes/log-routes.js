import { Router } from 'express';
import { byRequestId, list, reset, stats } from '../controllers/log-controller.js';
import { asyncHandler } from '../utils/async-handler.js';

export const logRoutes = Router();
logRoutes.get('/', asyncHandler(list));
logRoutes.get('/stats', asyncHandler(stats));
logRoutes.post('/reset', asyncHandler(reset));
logRoutes.get('/:requestId', asyncHandler(byRequestId));
