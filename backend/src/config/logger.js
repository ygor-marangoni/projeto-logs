import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import pretty from 'pino-pretty';
import { env } from './env.js';

function parseSize(value) {
  const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(B|K|KB|M|MB|G|GB)?$/i);
  if (!match) return 10 * 1024 * 1024;
  const amount = Number(match[1]);
  const unit = (match[2] || 'B').toUpperCase();
  const multipliers = { B: 1, K: 1024, KB: 1024, M: 1024 ** 2, MB: 1024 ** 2, G: 1024 ** 3, GB: 1024 ** 3 };
  return Math.max(1024, Math.floor(amount * multipliers[unit]));
}

class RotatingJsonlStream {
  constructor(fileName, prefix) {
    this.filePath = path.join(env.logDirectory, fileName);
    this.archiveDirectory = path.join(env.logDirectory, 'archived');
    this.prefix = prefix;
    this.maxBytes = parseSize(env.logMaxSize);
    this.maxFiles = Math.max(1, env.logMaxFiles);
    fs.mkdirSync(this.archiveDirectory, { recursive: true });
    if (!fs.existsSync(this.filePath)) fs.writeFileSync(this.filePath, '');
    this.currentSize = fs.statSync(this.filePath).size;
  }

  write(chunk) {
    const content = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    if (this.currentSize > 0 && this.currentSize + content.length > this.maxBytes) this.rotate();
    fs.appendFileSync(this.filePath, content);
    this.currentSize += content.length;
  }

  rotate() {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archivePath = path.join(this.archiveDirectory, `${this.prefix}-${stamp}-${process.pid}.log`);
    if (fs.existsSync(this.filePath) && fs.statSync(this.filePath).size > 0) fs.renameSync(this.filePath, archivePath);
    fs.writeFileSync(this.filePath, '');
    this.currentSize = 0;
    this.prune();
  }

  prune() {
    const files = fs.readdirSync(this.archiveDirectory)
      .filter((name) => name.startsWith(`${this.prefix}-`) && name.endsWith('.log'))
      .map((name) => ({ name, time: fs.statSync(path.join(this.archiveDirectory, name)).mtimeMs }))
      .sort((a, b) => b.time - a.time);

    for (const file of files.slice(this.maxFiles)) {
      fs.unlinkSync(path.join(this.archiveDirectory, file.name));
    }
  }
}

fs.mkdirSync(env.logDirectory, { recursive: true });

const applicationStream = new RotatingJsonlStream('application.log', 'application');
const errorStream = new RotatingJsonlStream('error.log', 'error');
const streams = [
  { level: 'trace', stream: applicationStream },
  { level: 'error', stream: errorStream }
];

if (!env.isTest) {
  streams.unshift({
    level: env.logLevel,
    stream: pretty({
      colorize: true,
      translateTime: "SYS:dd/mm/yyyy HH:MM:ss.l",
      ignore: 'pid,hostname,service,version,environment',
      singleLine: true
    })
  });
}

export const logger = pino({
  level: env.logLevel,
  base: {
    service: 'loglab-web',
    version: '1.0.0',
    environment: env.nodeEnv
  },
  messageKey: 'message',
  timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
  formatters: {
    level: (label) => ({ level: label })
  },
  redact: {
    paths: [
      'password', 'senha', 'token', 'accessToken', 'refreshToken', 'authorization', 'cookie', 'cardNumber', 'cvv',
      '*.password', '*.senha', '*.token', '*.accessToken', '*.refreshToken', '*.authorization', '*.cookie', '*.cardNumber', '*.cvv',
      'req.headers.authorization', 'req.headers.cookie', 'headers.authorization', 'headers.cookie'
    ],
    censor: '[REDACTED]'
  }
}, pino.multistream(streams, { dedupe: false }));

export function resetLogStreams() {
  for (const fileName of ['application.log', 'error.log']) {
    fs.writeFileSync(path.join(env.logDirectory, fileName), '');
  }
  applicationStream.currentSize = 0;
  errorStream.currentSize = 0;
}
