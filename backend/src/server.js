import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { seedDemoLogs } from './services/log-service.js';

seedDemoLogs();

const server = app.listen(env.port, () => {
  logger.info({
    event: 'SERVER_STARTED',
    context: {
      port: env.port,
      environment: env.nodeEnv,
      demoMode: env.demoMode,
      logDirectory: env.logDirectory
    }
  }, `Servidor LogLab Web iniciado em http://localhost:${env.port}`);
});

function shutdown(signal) {
  logger.info({ event: 'SERVER_SHUTDOWN_REQUESTED', context: { signal } }, 'Encerramento controlado do servidor solicitado');
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
