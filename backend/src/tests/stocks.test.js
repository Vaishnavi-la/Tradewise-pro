const request = require('supertest');
const axios = require('axios');
const createApp = require('../app');
const {
  getStockQuote,
  getStockHistory,
  marketDataCache,
} = require('../services/marketData/marketDataService');

jest.mock('axios');

describe('Phase 3 Stock Search, Authorised Providers, Caching & Error Handling', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    marketDataCache.clear();
  });

  test('GET /api/stocks/search resolves Indian blue-chip company names accurately', async () => {
    const res = await request(app).get('/api/stocks/search?q=Infosys&exchange=NSE');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.results[0]).toMatchObject({
      symbol: 'INFY',
      companyName: 'Infosys Limited',
      exchange: 'NSE',
      currency: 'INR',
    });

    const reliance = await request(app).get('/api/stocks/search?q=Reliance%20Industries');
    expect(reliance.status).toBe(200);
    expect(reliance.body.data.results.some((r) => r.symbol === 'RELIANCE' && r.exchange === 'NSE')).toBe(true);
    expect(reliance.body.data.results.some((r) => r.symbol === 'RELIANCE' && r.exchange === 'BSE')).toBe(true);
  });

  test('GET /api/stocks/:symbol/quote returns 503 without inventing prices when unconfigured', async () => {
    const res = await request(app).get('/api/stocks/INFY/quote?exchange=NSE');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe('MARKET_DATA_PROVIDER_NOT_CONFIGURED');
  });

  test('GET /api/stocks/:symbol/history rejects unsupported timeframe values', async () => {
    const res = await request(app).get('/api/stocks/TCS/history?timeframe=7m');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe('INVALID_TIMEFRAME');
  });

  test('TwelveData provider normalizes quotes with honest DELAYED/HISTORICAL freshness and caches responses', async () => {
    const mockGet = jest.fn().mockResolvedValue({
      data: {
        symbol: 'INFY',
        name: 'Infosys Limited',
        exchange: 'NSE',
        currency: 'INR',
        open: '1500.00',
        high: '1530.50',
        low: '1495.00',
        close: '1525.25',
        previous_close: '1498.00',
        volume: '6500000',
        change: '27.25',
        percent_change: '1.8191',
        datetime: '2026-12-17',
        is_market_open: false,
      },
    });
    axios.create.mockReturnValue({ get: mockGet });

    const config = {
      marketDataProvider: 'twelvedata',
      marketDataApiKey: 'test_key_never_logged',
      marketDataTimeoutMs: 5000,
    };

    const first = await getStockQuote('INFY', 'NSE', config);
    expect(first.lastPrice).toBe(1525.25);
    expect(first.dataFreshness).toBe('HISTORICAL');
    expect(first.dataSource).toBe('Twelve Data');
    expect(first.fromCache).toBe(false);

    // Second call must hit TTL cache without triggering a duplicate provider HTTP call
    const second = await getStockQuote('INFY', 'NSE', config);
    expect(second.fromCache).toBe(true);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  test('TwelveData history reverses candles to ascending order and handles provider errors cleanly', async () => {
    const mockGet = jest.fn().mockResolvedValue({
      data: {
        meta: { symbol: 'TCS', exchange: 'NSE', currency: 'INR' },
        values: [
          { datetime: '2026-12-16', open: '4020', high: '4050', low: '4000', close: '4040', volume: '1200000' },
          { datetime: '2026-12-15', open: '3990', high: '4030', low: '3980', close: '4020', volume: '1100000' },
        ],
      },
    });
    axios.create.mockReturnValue({ get: mockGet });

    const config = {
      marketDataProvider: 'twelvedata',
      marketDataApiKey: 'test_key',
      marketDataTimeoutMs: 5000,
    };

    const hist = await getStockHistory('TCS', '1d', 'NSE', 50, config);
    expect(hist.candleCount).toBe(2);
    expect(hist.candles[0].timestamp).toBe('2026-12-15');
    expect(hist.candles[1].timestamp).toBe('2026-12-16');
    expect(hist.dataFreshness).toBe('HISTORICAL');

    // Invalid symbol error propagation
    mockGet.mockResolvedValueOnce({
      data: { status: 'error', code: 404, message: 'symbol not found' },
    });
    await expect(getStockHistory('INVALIDXYZ', '1d', 'NSE', 50, config)).rejects.toMatchObject({
      statusCode: 404,
      errorCode: 'SYMBOL_NOT_FOUND',
    });
  });

  test('Alpha Vantage rejects unsupported 4h timeframe cleanly instead of fabricating candles', async () => {
    axios.create.mockReturnValue({ get: jest.fn() });
    const config = {
      marketDataProvider: 'alphavantage',
      marketDataApiKey: 'test_key',
      marketDataTimeoutMs: 5000,
    };

    await expect(getStockHistory('HDFCBANK', '4h', 'BSE', 50, config)).rejects.toMatchObject({
      statusCode: 400,
      errorCode: 'UNSUPPORTED_TIMEFRAME',
    });
  });
});
