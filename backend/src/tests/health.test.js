const request = require('supertest');
const createApp = require('../app');

jest.mock('../services/javaEngineClient', () => ({
  checkJavaEngineHealth: jest.fn(),
  postCalculation: jest.fn(),
}));

const { checkJavaEngineHealth } = require('../services/javaEngineClient');

describe('Phase 1 Backend System & Architecture API', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/health reports service components without fabricating data', async () => {
    checkJavaEngineHealth.mockResolvedValue({
      status: 'UP',
      service: 'tradewise-java-calculation-engine',
      version: '0.1.0-phase1',
      plannedModuleCount: 15,
      latencyMs: 12,
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.service).toBe('tradewise-pro-backend');
    expect(response.body.data.components.api.status).toBe('UP');
    expect(response.body.data.components.javaCalculationEngine.status).toBe('UP');
    expect(response.body.data.components.mongodb).toHaveProperty('status');
    expect(response.body.data.disclaimer).toMatch(/educational/i);
  });

  test('GET /api/health reports DEGRADED when Java calculation service is unreachable', async () => {
    checkJavaEngineHealth.mockResolvedValue({
      status: 'UNREACHABLE',
      service: 'tradewise-java-calculation-engine',
      latencyMs: 5,
      error: 'ECONNREFUSED',
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('DEGRADED');
    expect(response.body.data.components.javaCalculationEngine.status).toBe('UNREACHABLE');
  });

  test('GET /api/system/architecture returns architecture and data freshness policy', async () => {
    const response = await request(app).get('/api/system/architecture');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.name).toBe('TradeWise Pro');
    expect(response.body.data.dataFreshnessPolicy).toHaveLength(4);
  });

  test('Protected /api/auth/me rejects missing JWT with 401', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.errorCode).toBe('UNAUTHORIZED');
  });

  test('Unknown route returns structured 404 status', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.errorCode).toBe('NOT_FOUND');
  });
});
