/**
 * Chart timestamp normalization, date filtering, and candle anatomy helpers
 * for TradingView Lightweight Charts.
 */

export function toLightweightChartTime(timestamp, isIntraday = false) {
  if (!timestamp) return null;
  const str = String(timestamp).trim();

  // Pure date string YYYY-MM-DD works natively for Daily/Weekly/Monthly charts
  if (!isIntraday && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Normalize "YYYY-MM-DD HH:mm:ss" -> ISO UTC timestamp
  const normalized = str.includes('T') ? str : str.replace(' ', 'T');
  const withZone = /Z$|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`;
  const ms = Date.parse(withZone);
  if (Number.isNaN(ms)) return null;

  if (!isIntraday) {
    return new Date(ms).toISOString().slice(0, 10);
  }
  return Math.floor(ms / 1000);
}

export function isIntradayTimeframe(timeframe) {
  return ['15m', '30m', '1h', '4h'].includes(timeframe);
}

export function filterCandlesByDateRange(candles, fromDate, toDate) {
  if (!Array.isArray(candles)) return [];
  if (!fromDate && !toDate) return candles;

  return candles.filter((c) => {
    const day = String(c.timestamp || '').slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  });
}

export function normalizeCandlesForChart(candles, timeframe = '1d') {
  if (!Array.isArray(candles)) return [];
  const intraday = isIntradayTimeframe(timeframe);
  const byTime = new Map();

  for (const c of candles) {
    const time = toLightweightChartTime(c.timestamp, intraday);
    if (time === null) continue;
    byTime.set(time, {
      time,
      open: Number(c.open),
      high: Number(c.high),
      low: Number(c.low),
      close: Number(c.close),
      volume: Number(c.volume || 0),
      rawTimestamp: c.timestamp,
    });
  }

  return Array.from(byTime.values()).sort((a, b) => {
    if (typeof a.time === 'number' && typeof b.time === 'number') {
      return a.time - b.time;
    }
    return String(a.time).localeCompare(String(b.time));
  });
}

export function normalizeLineSeriesForChart(seriesPoints, timeframe = '1d') {
  if (!Array.isArray(seriesPoints)) return [];
  const intraday = isIntradayTimeframe(timeframe);
  const byTime = new Map();

  for (const pt of seriesPoints) {
    if (pt.value === null || pt.value === undefined) continue;
    const time = toLightweightChartTime(pt.timestamp, intraday);
    if (time === null) continue;
    byTime.set(time, { time, value: Number(pt.value) });
  }

  return Array.from(byTime.values()).sort((a, b) => {
    if (typeof a.time === 'number' && typeof b.time === 'number') {
      return a.time - b.time;
    }
    return String(a.time).localeCompare(String(b.time));
  });
}

/**
 * Exact candlestick geometry formulas (Section 4) for crosshair hover display.
 */
export function computeCandleAnatomy(candle) {
  if (!candle) return null;
  const open = Number(candle.open);
  const high = Number(candle.high);
  const low = Number(candle.low);
  const close = Number(candle.close);
  if ([open, high, low, close].some(Number.isNaN)) return null;

  const range = high - low;
  const body = Math.abs(close - open);
  const upperWick = high - Math.max(open, close);
  const lowerWick = Math.min(open, close) - low;

  return {
    open,
    high,
    low,
    close,
    volume: candle.volume ?? null,
    timestamp: candle.rawTimestamp || String(candle.time || ''),
    range,
    body,
    upperWick,
    lowerWick,
    sentiment: close > open ? 'BULLISH' : close < open ? 'BEARISH' : 'DOJI',
  };
}
