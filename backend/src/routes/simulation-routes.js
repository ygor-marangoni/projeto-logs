import { Router } from 'express';
import { demoSequence, externalFailure, fatal, internalError, slow } from '../controllers/simulation-controller.js';
import { asyncHandler } from '../utils/async-handler.js';

export const simulationRoutes = Router();
simulationRoutes.post('/slow', asyncHandler(slow));
simulationRoutes.post('/error', asyncHandler(internalError));
simulationRoutes.post('/external-failure', asyncHandler(externalFailure));
simulationRoutes.post('/fatal', asyncHandler(fatal));
simulationRoutes.post('/demo-sequence', asyncHandler(demoSequence));
