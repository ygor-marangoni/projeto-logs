import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';

const testDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), '../logs-test');
fs.rmSync(testDirectory, { recursive: true, force: true });
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'debug';
process.env.LOG_DIRECTORY = './logs-test';
process.env.LOG_MAX_SIZE = '6K';
process.env.LOG_MAX_FILES = '3';
process.env.DEMO_MODE = 'true';
process.env.SEED_DEMO_LOGS = 'false';

const { app } = await import('../src/app.js');
const { sanitizeData, REDACTED } = await import('../src/utils/sanitize-data.js');
const { filterLogs, paginateLogs, readLogs } = await import('../src/utils/log-reader.js');
const { logger } = await import('../src/config/logger.js');

describe('LogLab Web API', () => {
  test('gera e devolve um requestId único', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('aceita um x-request-id válido enviado pelo cliente', async () => {
    const response = await request(app).get('/api/health').set('x-request-id', 'seminario-request-001');
    expect(response.headers['x-request-id']).toBe('seminario-request-001');
  });

  test('sanitiza senha e tokens em objetos aninhados', () => {
    const result = sanitizeData({ password: '123456', profile: { accessToken: 'secret', name: 'Ana' }, list: [{ token: 'abc' }] });
    expect(result.password).toBe(REDACTED);
    expect(result.profile.accessToken).toBe(REDACTED);
    expect(result.list[0].token).toBe(REDACTED);
    expect(result.profile.name).toBe('Ana');
  });

  test('realiza login válido sem retornar a senha', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'admin@loglab.com', password: '123456' });
    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe('admin@loglab.com');
    expect(response.body.data.user.password).toBeUndefined();
  });

  test('rejeita login inválido com resposta segura', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'admin@loglab.com', password: 'incorreta' });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error.requestId).toBeTruthy();
  });

  test('cria um pedido e calcula o total', async () => {
    const response = await request(app).post('/api/orders').send({ customer: 'Teste', product: 'Livro', quantity: 2, value: 25.5 });
    expect(response.status).toBe(201);
    expect(response.body.data.total).toBe(51);
    expect(response.body.data.id).toMatch(/^order-/);
  });

  test('encaminha o erro controlado ao middleware global', async () => {
    const response = await request(app).post('/api/simulations/error');
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('SIMULATED_INTERNAL_ERROR');
    expect(response.body.error.message).toBe('Não foi possível concluir a operação.');
  });

  test('filtra logs por nível e pesquisa textual', () => {
    const logs = [
      { level: 'info', event: 'ORDER_CREATED', message: 'Pedido criado', route: '/api/orders' },
      { level: 'error', event: 'INTERNAL_ERROR', message: 'Falha interna', route: '/api/simulations/error' }
    ];
    expect(filterLogs(logs, { level: 'error' })).toHaveLength(1);
    expect(filterLogs(logs, { search: 'pedido' })[0].event).toBe('ORDER_CREATED');
  });

  test('oculta ruído técnico na visão principal sem apagar os logs', () => {
    const logs = [
      { level: 'debug', event: 'HTTP_REQUEST_STARTED' },
      { level: 'info', event: 'HTTP_REQUEST_COMPLETED' },
      { level: 'info', event: 'ORDERS_LISTED' },
      { level: 'info', event: 'ORDER_CREATED' },
      { level: 'warn', event: 'LOGIN_FAILED' },
      { level: 'error', event: 'INTERNAL_ERROR' }
    ];
    expect(filterLogs(logs, { importantOnly: 'true' }).map((entry) => entry.event))
      .toEqual(['ORDER_CREATED', 'LOGIN_FAILED', 'INTERNAL_ERROR']);
    expect(logs).toHaveLength(6);
  });

  test('pagina e ordena logs', () => {
    const logs = Array.from({ length: 25 }, (_, index) => ({ timestamp: new Date(2026, 0, 1, 0, index).toISOString(), index }));
    const result = paginateLogs(logs, 2, 10, 'asc');
    expect(result.data).toHaveLength(10);
    expect(result.data[0].index).toBe(10);
    expect(result.pagination.totalPages).toBe(3);
  });

  test('registra rota inexistente e retorna 404', async () => {
    const response = await request(app).get('/api/rota-inexistente');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('endpoint de saúde informa status, ambiente e versão', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(expect.objectContaining({ status: 'operational', environment: 'test', version: '1.0.0' }));
    expect(typeof response.body.data.uptime).toBe('number');
  });

  test('consulta os logs reais com filtro e paginação', async () => {
    const response = await request(app).get('/api/logs').query({ level: 'warn', page: 1, limit: 5 });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.pagination).toEqual(expect.objectContaining({ page: 1, limit: 5 }));
    expect(response.body.data.every((log) => log.level === 'warn')).toBe(true);
  });

  test('lista os pedidos criados em memória', async () => {
    const response = await request(app).get('/api/orders');
    expect(response.status).toBe(200);
    expect(response.body.data.some((order) => order.customer === 'Teste')).toBe(true);
  });

  test('limpa todos os pedidos em memória no modo de demonstração', async () => {
    const clearResponse = await request(app).delete('/api/orders');
    const listResponse = await request(app).get('/api/orders');
    expect(clearResponse.status).toBe(200);
    expect(clearResponse.body.data.cleared).toBe(true);
    expect(clearResponse.body.data.removed).toBeGreaterThan(0);
    expect(listResponse.body.data).toEqual([]);
  });

  test('simula requisição lenta entre dois e quatro segundos', async () => {
    const startedAt = Date.now();
    const response = await request(app).post('/api/simulations/slow');
    const elapsed = Date.now() - startedAt;
    expect(response.status).toBe(200);
    expect(response.body.data.duration).toBeGreaterThanOrEqual(2000);
    expect(response.body.data.duration).toBeLessThanOrEqual(4000);
    expect(elapsed).toBeGreaterThanOrEqual(1900);
  }, 7000);

  test('simula falha externa com status 503', async () => {
    const response = await request(app).post('/api/simulations/external-failure');
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('EXTERNAL_SERVICE_UNAVAILABLE');
  });

  test('registra evento fatal sem encerrar a aplicação', async () => {
    const fatalResponse = await request(app).post('/api/simulations/fatal');
    const healthResponse = await request(app).get('/api/health');
    expect(fatalResponse.status).toBe(200);
    expect(fatalResponse.body.data.serverRunning).toBe(true);
    expect(healthResponse.status).toBe(200);
  });

  test('gera a sequência completa sob o mesmo requestId', async () => {
    const sequence = await request(app).post('/api/simulations/demo-sequence');
    const requestId = sequence.headers['x-request-id'];
    const trace = await request(app).get(`/api/logs/${requestId}`);
    expect(sequence.status).toBe(200);
    expect(sequence.body.data.stepsGenerated).toBe(11);
    expect(trace.status).toBe(200);
    expect(trace.body.data.length).toBeGreaterThanOrEqual(10);
    expect(trace.body.data.every((entry) => entry.requestId === requestId)).toBe(true);
    expect(trace.body.data.some((entry) => entry.level === 'fatal')).toBe(true);
  });

  test('calcula estatísticas a partir dos arquivos reais', async () => {
    const response = await request(app).get('/api/logs/stats');
    expect(response.status).toBe(200);
    expect(response.body.data.total).toBeGreaterThan(0);
    expect(response.body.data.byLevel).toEqual(expect.objectContaining({ debug: expect.any(Number), info: expect.any(Number), warn: expect.any(Number), error: expect.any(Number), fatal: expect.any(Number) }));
    expect(Array.isArray(response.body.data.topRoutes)).toBe(true);
    expect(response.body.data.eventsByMinute).toHaveLength(10);
    expect(response.body.data.eventsByMinute.every((item) => item.minute && Number.isInteger(item.count))).toBe(true);
  });

  test('não polui os logs ao consultar o próprio painel', async () => {
    const dashboardRequestId = 'dashboard-self-observation-check';
    await request(app).get('/api/logs/stats').set('x-request-id', dashboardRequestId);
    await request(app).get('/api/logs').set('x-request-id', dashboardRequestId).query({ page: 1, limit: 5 });
    expect(readLogs().filter((entry) => entry.requestId === dashboardRequestId)).toHaveLength(0);
  });

  test('mantém JSONL geral e arquivo separado de erros', () => {
    const applicationLines = readLogs();
    const archiveDirectory = path.join(testDirectory, 'archived');
    const errorFiles = [
      ...fs.readdirSync(archiveDirectory).filter((file) => file.startsWith('error-')).map((file) => path.join(archiveDirectory, file)),
      path.join(testDirectory, 'error.log')
    ];
    const errorLines = errorFiles.flatMap((file) => fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse));
    expect(applicationLines.some((entry) => entry.level === 'info')).toBe(true);
    expect(errorLines.length).toBeGreaterThan(0);
    expect(errorLines.every((entry) => ['error', 'fatal'].includes(entry.level))).toBe(true);
    expect(applicationLines.every((entry) => entry.timestamp && entry.level && entry.message)).toBe(true);
  });

  test('rotaciona o arquivo geral e limita os arquivos arquivados', () => {
    for (let index = 0; index < 45; index += 1) {
      logger.info({ event: 'ROTATION_TEST', context: { index, payload: 'x'.repeat(220) } }, 'Registro criado para validar a rotação automática');
    }
    const archiveDirectory = path.join(testDirectory, 'archived');
    const archives = fs.readdirSync(archiveDirectory).filter((file) => file.startsWith('application-'));
    expect(archives.length).toBeGreaterThan(0);
    expect(archives.length).toBeLessThanOrEqual(3);
    expect(fs.statSync(path.join(testDirectory, 'application.log')).size).toBeLessThanOrEqual(7 * 1024);
  });

  test('trata JSON malformado sem expor erro interno', async () => {
    const response = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{email:');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(response.body.error.message).toBe('O corpo JSON enviado é inválido.');
  });

  test('limpa logs somente no modo de demonstração', async () => {
    const response = await request(app).post('/api/logs/reset');
    expect(response.status).toBe(200);
    expect(response.body.data.cleared).toBe(true);
  });
});

afterAll(() => {
  fs.rmSync(testDirectory, { recursive: true, force: true });
});
