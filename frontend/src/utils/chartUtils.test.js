import { describe, expect, it } from 'vitest';
import {
  computeCandleAnatomy,
  filterCandlesByDateRange,
  normalizeCandlesForChart,
  toLightweightChartTime,
} from './chartUtils';

describe('Chart normalization and candlestick anatomy helpers', () => {
  it('calculates exact Range, Body, Upper Wick, and Lower Wick', () => {
    const bull = computeCandleAnatomy({
      open: 100,
      high: 118,
      low: 95,
      close: 112,
      volume: 50000,
      rawTimestamp: '2026-12-10',
    });
    expect(bull.range).toBe(23);
    expect(bull.body).toBe(12);
    expect(bull.upperWick).toBe(6);
    expect(bull.lowerWick).toBe(5);
    expect(bull.sentiment).toBe('BULLISH');

    const bear = computeCandleAnatomy({
      open: 120,
      high: 125,
      low: 105,
      close: 110,
      volume: 42000,
    });
    expect(bear.range).toBe(20);
    expect(bear.body).toBe(10);
    expect(bear.upperWick).toBe(5);
    expect(bear.lowerWick).toBe(5);
    expect(bear.sentiment).toBe('BEARISH');
  });

  it('normalizes timestamps for daily and intraday timeframes and sorts ascending', () => {
    expect(toLightweightChartTime('2026-12-15', false)).toBe('2026-12-15');
    expect(typeof toLightweightChartTime('2026-12-15 09:30:00', true)).toBe('number');

    const normalized = normalizeCandlesForChart(
      [
        { timestamp: '2026-12-16', open: 102, high: 105, low: 100, close: 104, volume: 1000 },
        { timestamp: '2026-12-15', open: 100, high: 103, low: 99, close: 102, volume: 900 },
      ],
      '1d'
    );
    expect(normalized[0].time).toBe('2026-12-15');
    expect(normalized[1].time).toBe('2026-12-16');
  });

  it('filters candles cleanly by date range', () => {
    const sample = [
      { timestamp: '2026-12-01' },
      { timestamp: '2026-12-10' },
      { timestamp: '2026-12-20' },
    ];
    const filtered = filterCandlesByDateRange(sample, '2026-12-05', '2026-12-15');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].timestamp).toBe('2026-12-10');
  });
});
