const axios = require('axios');

const SUPPORTED_TIMEFRAMES = {
  '15m': { fn: 'TIME_SERIES_INTRADAY', interval: '15min', key: 'Time Series (15min)' },
  '30m': { fn: 'TIME_SERIES_INTRADAY', interval: '30min', key: 'Time Series (30min)' },
  '1h': { fn: 'TIME_SERIES_INTRADAY', interval: '60min', key: 'Time Series (60min)' },
  '1d': { fn: 'TIME_SERIES_DAILY', key: 'Time Series (Daily)' },
  '1w': { fn: 'TIME_SERIES_WEEKLY', key: 'Weekly Time Series' },
  '1M': { fn: 'TIME_SERIES_MONTHLY', key: 'Monthly Time Series' },
};

function toNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val).replace('%', '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatAlphaVantageSymbol(symbol, exchange) {
  const clean = String(symbol || '').trim().toUpperCase();
  if (clean.includes('.')) return clean;
  if (exchange === 'BSE') return `${clean}.BSE`;
  if (exchange === 'NSE') return `${clean}.BSE`; // Alpha Vantage Indian coverage uses .BSE
  return clean;
}

class AlphaVantageProvider {
  constructor({ apiKey, baseUrl, timeoutMs }) {
    this.name = 'Alpha Vantage';
    this.id = 'alphavantage';
    this.apiKey = apiKey;
    this.http = axios.create({
      baseURL: (baseUrl || 'https://www.alphavantage.co').replace(/\/+$/, ''),
      timeout: timeoutMs || 10000,
    });
  }

  getSupportedTimeframes() {
    return Object.keys(SUPPORTED_TIMEFRAMES);
  }

  async searchSymbols(query) {
    const { data } = await this.http.get('/query', {
      params: {
        function: 'SYMBOL_SEARCH',
        keywords: query,
        apikey: this.apiKey,
      },
    });
    this.assertNoProviderError(data);

    const rows = Array.isArray(data.bestMatches) ? data.bestMatches : [];
    return rows.map((row) => ({
      symbol: String(row['1. symbol'] || '').toUpperCase(),
      companyName: row['2. name'] || row['1. symbol'],
      exchange: row['4. region'] === 'India/Bombay' ? 'BSE' : String(row['4. region'] || 'GLOBAL').toUpperCase(),
      country: row['4. region'] || null,
      currency: row['8. currency'] || null,
      sector: row['3. type'] || null,
      source: this.name,
    }));
  }

  async getQuote(symbol, exchange) {
    const providerSymbol = formatAlphaVantageSymbol(symbol, exchange);
    const { data } = await this.http.get('/query', {
      params: {
        function: 'GLOBAL_QUOTE',
        symbol: providerSymbol,
        apikey: this.apiKey,
      },
    });
    this.assertNoProviderError(data);

    const q = data['Global Quote'];
    const lastPrice = toNumberOrNull(q?.['05. price']);
    if (!q || lastPrice === null) {
      const err = new Error(`No quote returned by ${this.name} for ${providerSymbol}`);
      err.statusCode = 404;
      err.errorCode = 'SYMBOL_NOT_FOUND';
      throw err;
    }

    return {
      symbol: String(symbol).toUpperCase(),
      companyName: symbol,
      exchange: String(exchange || '').toUpperCase() || null,
      currency: exchange === 'NSE' || exchange === 'BSE' ? 'INR' : 'USD',
      lastPrice,
      previousClose: toNumberOrNull(q['08. previous close']),
      open: toNumberOrNull(q['02. open']),
      dayHigh: toNumberOrNull(q['03. high']),
      dayLow: toNumberOrNull(q['04. low']),
      volume: toNumberOrNull(q['06. volume']),
      change: toNumberOrNull(q['09. change']),
      percentChange: toNumberOrNull(q['10. change percent']),
      dataSource: this.name,
      lastUpdated: q['07. latest trading day'] || new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      dataFreshness: 'DELAYED',
      freshnessNote: 'Alpha Vantage Global Quote provides delayed or end-of-day data depending on exchange and subscription tier.',
      supportedTimeframes: this.getSupportedTimeframes(),
    };
  }

  async getHistory(symbol, timeframe, exchange, limit = 200) {
    const spec = SUPPORTED_TIMEFRAMES[timeframe];
    if (!spec) {
      const err = new Error(
        `Timeframe '${timeframe}' is not supported by ${this.name}. Supported timeframes: ${this.getSupportedTimeframes().join(', ')}.`
      );
      err.statusCode = 400;
      err.errorCode = 'UNSUPPORTED_TIMEFRAME';
      throw err;
    }

    const providerSymbol = formatAlphaVantageSymbol(symbol, exchange);
    const params = {
      function: spec.fn,
      symbol: providerSymbol,
      apikey: this.apiKey,
    };
    if (spec.interval) {
      params.interval = spec.interval;
    }
    if (timeframe === '1d') {
      params.outputsize = Number(limit) > 100 ? 'full' : 'compact';
    }

    const { data } = await this.http.get('/query', { params });
    this.assertNoProviderError(data);

    const seriesObj = data[spec.key];
    if (!seriesObj || typeof seriesObj !== 'object') {
      const err = new Error(`No ${timeframe} candles available from ${this.name} for ${providerSymbol}.`);
      err.statusCode = 404;
      err.errorCode = 'NO_HISTORICAL_DATA';
      throw err;
    }

    const maxCount = Math.min(Math.max(Number(limit) || 200, 10), 500);
    const candles = Object.entries(seriesObj)
      .map(([timestamp, values]) => ({
        timestamp,
        open: toNumberOrNull(values['1. open']),
        high: toNumberOrNull(values['2. high']),
        low: toNumberOrNull(values['3. low']),
        close: toNumberOrNull(values['4. close']),
        volume: toNumberOrNull(values['5. volume']) ?? 0,
      }))
      .filter((c) => c.open !== null && c.high !== null && c.low !== null && c.close !== null)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      .slice(-maxCount);

    return {
      symbol: String(symbol).toUpperCase(),
      exchange: String(exchange || '').toUpperCase() || null,
      currency: exchange === 'NSE' || exchange === 'BSE' ? 'INR' : 'USD',
      timeframe,
      dataSource: this.name,
      dataFreshness: 'HISTORICAL',
      lastUpdated: candles[candles.length - 1]?.timestamp || null,
      fetchedAt: new Date().toISOString(),
      candleCount: candles.length,
      supportedTimeframes: this.getSupportedTimeframes(),
      candles,
    };
  }

  assertNoProviderError(data) {
    if (!data) {
      const err = new Error(`${this.name} returned an empty response.`);
      err.statusCode = 502;
      err.errorCode = 'MARKET_DATA_PROVIDER_ERROR';
      throw err;
    }
    if (data.Note || data.Information) {
      const err = new Error(data.Note || data.Information);
      err.statusCode = 429;
      err.errorCode = 'PROVIDER_RATE_LIMITED';
      throw err;
    }
    if (data['Error Message']) {
      const err = new Error(data['Error Message']);
      err.statusCode = 404;
      err.errorCode = 'SYMBOL_NOT_FOUND';
      throw err;
    }
  }
}

module.exports = AlphaVantageProvider;
