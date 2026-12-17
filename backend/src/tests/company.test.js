const request = require('supertest');
const axios = require('axios');
const createApp = require('../app');
const { getCompanyFundamentals } = require('../services/marketData/fundamentalsService');
const { marketDataCache } = require('../services/marketData/cacheService');

jest.mock('axios');

describe('Phase 7 Company Fundamentals & Complete Analysis Report', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    marketDataCache.clear();
  });

  test('GET /api/company/:symbol/fundamentals returns 503 without fabricating metrics when unconfigured', async () => {
    const res = await request(app).get('/api/company/INFY/fundamentals?exchange=NSE');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe('MARKET_DATA_PROVIDER_NOT_CONFIGURED');
  });

  test('Alpha Vantage fundamentals distinguishes missing metrics (null) from explicit zero values', async () => {
    const mockGet = jest.fn().mockImplementation((url, { params }) => {
      if (params.function === 'OVERVIEW') {
        return Promise.resolve({
          data: {
            Symbol: 'INFY.BSE',
            Name: 'Infosys Limited',
            Sector: 'Technology',
            Currency: 'INR',
            LatestQuarter: '2026-09-30',
            EPS: '65.50',
            PERatio: '24.2',
            PriceToBookRatio: 'None', // Missing -> must become null, NOT 0
            ReturnOnEquityTTM: '0.31',
            OperatingMarginTTM: '0.21',
            ProfitMargin: '0.16',
            QuarterlyRevenueGrowthYOY: '0.0', // Explicit zero -> must stay 0, available: true
          },
        });
      }
      if (params.function === 'INCOME_STATEMENT') {
        return Promise.resolve({
          data: {
            annualReports: [
              { fiscalDateEnding: '2026-03-31', totalRevenue: '1500000', netIncome: '240000', operatingIncome: '315000' },
              { fiscalDateEnding: '2025-03-31', totalRevenue: '1400000', netIncome: '220000', operatingIncome: '295000' },
            ],
            quarterlyReports: [
              { fiscalDateEnding: '2026-09-30', totalRevenue: '390000', netIncome: '62000', operatingIncome: '82000' },
            ],
          },
        });
      }
      if (params.function === 'BALANCE_SHEET') {
        return Promise.resolve({
          data: {
            annualReports: [
              {
                fiscalDateEnding: '2026-03-31',
                shortLongTermDebtTotal: '0', // Explicit zero debt
                totalShareholderEquity: '800000',
                totalAssets: '1100000',
                totalCurrentLiabilities: '200000',
              },
            ],
          },
        });
      }
      return Promise.resolve({
        data: {
          annualReports: [
            { fiscalDateEnding: '2026-03-31', operatingCashflow: '260000', capitalExpenditures: '25000' },
          ],
        },
      });
    });

    axios.create.mockReturnValue({ get: mockGet });

    const data = await getCompanyFundamentals('INFY', 'BSE', {
      marketDataProvider: 'alphavantage',
      marketDataApiKey: 'test_key',
      marketDataTimeoutMs: 5000,
    });

    expect(data.companyName).toBe('Infosys Limited');
    expect(data.metrics.peRatio.value).toBe(24.2);
    expect(data.metrics.peRatio.available).toBe(true);
    expect(data.metrics.pbRatio.value).toBeNull();
    expect(data.metrics.pbRatio.available).toBe(false);
    // Explicit zero debt-to-equity stays 0 with available: true
    expect(data.metrics.debtToEquity.value).toBe(0);
    expect(data.metrics.debtToEquity.available).toBe(true);
    // Explicit zero revenue growth stays 0 with available: true
    expect(data.metrics.revenueGrowthPercent.value).toBe(0);
    expect(data.metrics.revenueGrowthPercent.available).toBe(true);
    expect(data.metrics.freeCashFlow.value).toBe(235000);
    expect(data.quarterlyResults).toHaveLength(1);
    expect(data.annualFinancials).toHaveLength(2);
    expect(data.annualFinancials[0].fiscalPeriod).toBe('2026-03-31');
    expect(data.annualFinancials[0].revenueGrowthPercent).toBe(7.14);
    expect(data.annualFinancials[0].totalAssets).toBe(1100000);
    expect(data.companyProfile).toBeDefined();
    expect(data.metrics.revenue.reportingPeriod).toBe('2026-03-31');
    expect(data.metrics.revenue.source).toMatch(/Alpha Vantage/i);
  });

  test('Global directory search resolves international companies across LSE, XETRA, TSE, HKEX, NASDAQ', async () => {
    const toyota = await request(app).get('/api/stocks/search?q=Toyota&exchange=TSE');
    expect(toyota.status).toBe(200);
    expect(toyota.body.data.results[0]).toMatchObject({ symbol: '7203', exchange: 'TSE', country: 'Japan' });

    const sap = await request(app).get('/api/stocks/search?q=SAP&exchange=XETRA');
    expect(sap.status).toBe(200);
    expect(sap.body.data.results[0]).toMatchObject({ symbol: 'SAP', exchange: 'XETRA', country: 'Germany' });

    const stats = await request(app).get('/api/stocks/directory/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.data.supportedExchanges.length).toBeGreaterThanOrEqual(10);
  });
});
