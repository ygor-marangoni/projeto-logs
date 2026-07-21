import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middlewares/error-handler.js';
import { notFound } from './middlewares/not-found.js';
import { requestContext } from './middlewares/request-context.js';
import { requestLogger } from './middlewares/request-logger.js';
import { authRoutes } from './routes/auth-routes.js';
import { logRoutes } from './routes/log-routes.js';
import { orderRoutes } from './routes/order-routes.js';
import { simulationRoutes } from './routes/simulation-routes.js';
import { sendSuccess } from './utils/response.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(currentDirectory, '../../frontend');

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(cors({ exposedHeaders: ['x-request-id'] }));
app.use(requestContext);
app.use(pinoHttp({
  logger,
  autoLogging: false,
  genReqId: (req) => req.requestId,
  customProps: (req) => ({ requestId: req.requestId })
}));
app.use(requestLogger);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => sendSuccess(res, {
  status: 'operational',
  uptime: Number(process.uptime().toFixed(2)),
  timestamp: new Date().toISOString(),
  environment: env.nodeEnv,
  version: '1.0.0'
}));

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/simulations', simulationRoutes);
app.use('/api/logs', logRoutes);
app.use(express.static(frontendDirectory, { extensions: ['html'] }));
app.get('/', (_req, res) => res.sendFile(path.join(frontendDirectory, 'index.html')));

app.use(notFound);
app.use(errorHandler);
