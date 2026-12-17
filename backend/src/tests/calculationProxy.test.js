const request = require('supertest');
const createApp = require('../app');

jest.mock('../services/javaEngineClient', () => ({
  checkJavaEngineHealth: jest.fn(),
  postCalculation: jest.fn(),
}));

const { postCalculation } = require('../services/javaEngineClient');

describe('Phase 2 Express -> Java Calculation Proxy Routes', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/analysis/ema forwards payload exclusively to Java engine', async () => {
    const mockJavaResponse = {
      success: true,
      data: { period: 20, latestValue: 1520.25 },
    };
    postCalculation.mockResolvedValue(mockJavaResponse);

    const payload = { period: 20, candles: [] };
    const res = await request(app).post('/api/analysis/ema').send(payload);

    expect(res.status).toBe(200);
    expect(postCalculation).toHaveBeenCalledWith('/api/internal/analysis/ema', payload);
    expect(res.body).toEqual(mockJavaResponse);
  });

  test('POST /api/calculator/position-size delegates to Java and returns result', async () => {
    const mockJavaResponse = {
      success: true,
      data: { adjustedQuantity: 100, riskPerShare: 10 },
    };
    postCalculation.mockResolvedValue(mockJavaResponse);

    const payload = {
      accountCapital: 100000,
      riskPercent: 1,
      entryPrice: 200,
      stopLossPrice: 190,
    };
    const res = await request(app).post('/api/calculator/position-size').send(payload);

    expect(res.status).toBe(200);
    expect(postCalculation).toHaveBeenCalledWith('/api/internal/calculator/position-size', payload);
    expect(res.body.data.adjustedQuantity).toBe(100);
  });

  test('Propagates Java validation / 503 unavailability errors cleanly', async () => {
    const err = new Error('Calculation engine is currently unavailable');
    err.statusCode = 503;
    err.errorCode = 'JAVA_ENGINE_UNAVAILABLE';
    postCalculation.mockRejectedValue(err);

    const res = await request(app).post('/api/calculator/risk-reward').send({});

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe('JAVA_ENGINE_UNAVAILABLE');
  });
});
