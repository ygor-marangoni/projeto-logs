import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(currentDirectory, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

function booleanValue(value, fallback) {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === 'true';
}

function numberValue(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const configuredLogDirectory = process.env.LOG_DIRECTORY || './logs';

export const env = Object.freeze({
  port: numberValue(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'debug',
  logDirectory: path.resolve(backendRoot, configuredLogDirectory),
  logMaxSize: process.env.LOG_MAX_SIZE || '10M',
  logMaxFiles: numberValue(process.env.LOG_MAX_FILES, 5),
  demoMode: booleanValue(process.env.DEMO_MODE, true),
  seedDemoLogs: booleanValue(process.env.SEED_DEMO_LOGS, true),
  slowRequestThreshold: numberValue(process.env.SLOW_REQUEST_THRESHOLD, 1000),
  backendRoot,
  isDevelopment: (process.env.NODE_ENV || 'development') === 'development',
  isTest: process.env.NODE_ENV === 'test'
});
