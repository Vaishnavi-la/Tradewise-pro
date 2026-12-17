const request = require('supertest');
const createApp = require('../app');
const { computeSimulatedPnl } = require('../controllers/virtualTradeController');
const { buildCsv, escapeCsvCell } = require('../utils/csvUtils');

describe('Phase 8 Virtual Trading, Trading Journal, CSV Export & DB Disconnection Edge Cases', () => {
  const app = createApp();

  test('computeSimulatedPnl computes accurate LONG and SHORT paper P&L', () => {
    expect(computeSimulatedPnl('LONG', 200, 220, 50)).toBe(1000);
    expect(computeSimulatedPnl('LONG', 200, 190, 50)).toBe(-500);
    expect(computeSimulatedPnl('SHORT', 200, 180, 25)).toBe(500);
    expect(computeSimulatedPnl('SHORT', 200, 210, 25)).toBe(-250);
    expect(computeSimulatedPnl('LONG', 200, null, 10)).toBeNull();
  });

  test('CSV exporter escapes commas/quotes and neutralizes spreadsheet formula injection', () => {
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('Breakout, strong volume')).toBe('"Breakout, strong volume"');

    const csv = buildCsv(
      [
        { label: 'Symbol', key: 'symbol' },
        { label: 'Notes', key: 'notes' },
      ],
      [{ symbol: 'INFY', notes: 'Retested EMA 20, clean candle' }]
    );
    expect(csv).toBe('Symbol,Notes\r\nINFY,"Retested EMA 20, clean candle"');
  });

  test('Virtual trades and Journal endpoints return structured 503 when MongoDB is disconnected', async () => {
    const vtRes = await request(app).get('/api/virtual-trades');
    expect(vtRes.status).toBe(503);
    expect(vtRes.body.success).toBe(false);
    expect(vtRes.body.errorCode).toBe('DATABASE_UNAVAILABLE');

    const jRes = await request(app).get('/api/journal');
    expect(jRes.status).toBe(503);
    expect(jRes.body.success).toBe(false);
    expect(jRes.body.errorCode).toBe('DATABASE_UNAVAILABLE');
  });
});
