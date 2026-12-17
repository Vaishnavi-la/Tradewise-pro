const axios = require('axios');

const SUPPORTED_TIMEFRAMES = {
  '15m': '15min',
  '30m': '30min',
  '1h': '1h',
  '4h': '4h',
  '1d': '1day',
  '1w': '1week',
  '1M': '1month',
};

function toNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

class TwelveDataProvider {
  constructor({ apiKey, baseUrl, timeoutMs }) {
    this.name = 'Twelve Data';
    this.id = 'twelvedata';
    this.apiKey = apiKey;
    this.http = axios.create({
      baseURL: (baseUrl || 'https://api.twelvedata.com').replace(/\/+$/, ''),
      timeout: timeoutMs || 10000,
    });
  }

  getSupportedTimeframes() {
    return Object.keys(SUPPORTED_TIMEFRAMES);
  }

  async searchSymbols(query, exchange) {
    const params = {
      symbol: query,
      apikey: this.apiKey,
      outputsize: 20,
    };
    if (exchange && exchange !== 'ALL') {
      params.exchange = exchange;
    }

    const { data } = await this.http.get('/symbol_search', { params });
    this.assertNoProviderError(data);

    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map((row) => ({
      symbol: String(row.symbol || '').toUpperCase(),
      companyName: row.instrument_name || row.symbol,
      exchange: String(row.exchange || '').toUpperCase(),
      country: row.country || null,
      currency: row.currency || null,
      sector: row.instrument_type || null,
      source: this.name,
    }));
  }

  async getQuote(symbol, exchange) {
    const params = {
      symbol,
      apikey: this.apiKey,
    };
    if (exchange) {
      params.exchange = exchange;
    }

    const { data } = await this.http.get('/quote', { params });
    this.assertNoProviderError(data);

    const lastPrice = toNumberOrNull(data.close);
    if (lastPrice === null) {
      const err = new Error(`No quote price returned by ${this.name} for ${symbol}`);
      err.statusCode = 404;
      err.errorCode = 'SYMBOL_NOT_FOUND';
      throw err;
    }

    const isMarketOpen = Boolean(data.is_market_open);
    const dataFreshness = isMarketOpen ? 'DELAYED' : 'HISTORICAL';

    return {
      symbol: String(data.symbol || symbol).toUpperCase(),
      companyName: data.name || symbol,
      exchange: String(data.exchange || exchange || '').toUpperCase(),
      currency: data.currency || null,
      lastPrice,
      previousClose: toNumberOrNull(data.previous_close),
      open: toNumberOrNull(data.open),
      dayHigh: toNumberOrNull(data.high),
      dayLow: toNumberOrNull(data.low),
      volume: toNumberOrNull(data.volume),
      change: toNumberOrNull(data.change),
      percentChange: toNumberOrNull(data.percent_change),
      dataSource: this.name,
      lastUpdated: data.datetime || new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      dataFreshness,
      freshnessNote:
        dataFreshness === 'DELAYED'
          ? 'Quote fetched from Twelve Data REST API; standard plans may carry exchange delay. Never assumed zero-latency live.'
          : 'Market is currently closed; values reflect the latest completed session.',
      supportedTimeframes: this.getSupportedTimeframes(),
    };
  }

  async getHistory(symbol, timeframe, exchange, limit = 200) {
    const interval = SUPPORTED_TIMEFRAMES[timeframe];
    if (!interval) {
      const err = new Error(`Timeframe '${timeframe}' is not supported by ${this.name}.`);
      err.statusCode = 400;
      err.errorCode = 'UNSUPPORTED_TIMEFRAME';
      throw err;
    }

    const params = {
      symbol,
      interval,
      outputsize: Math.min(Math.max(Number(limit) || 200, 10), 500),
      apikey: this.apiKey,
    };
    if (exchange) {
      params.exchange = exchange;
    }

    const { data } = await this.http.get('/time_series', { params });
    this.assertNoProviderError(data);

    const rawValues = Array.isArray(data.values) ? data.values : [];
    if (rawValues.length === 0) {
      const err = new Error(`No historical candles available from ${this.name} for ${symbol}.`);
      err.statusCode = 404;
      err.errorCode = 'NO_HISTORICAL_DATA';
      throw err;
    }

    // Twelve Data returns newest-first; normalize to strictly ascending chronological order for indicators & charts
    const candles = rawValues
      .map((row) => ({
        timestamp: row.datetime,
        open: toNumberOrNull(row.open),
        high: toNumberOrNull(row.high),
        low: toNumberOrNull(row.low),
        close: toNumberOrNull(row.close),
        volume: toNumberOrNull(row.volume) ?? 0,
      }))
      .filter((c) => c.open !== null && c.high !== null && c.low !== null && c.close !== null)
      .reverse();

    return {
      symbol: String(data.meta?.symbol || symbol).toUpperCase(),
      exchange: String(data.meta?.exchange || exchange || '').toUpperCase(),
      currency: data.meta?.currency || null,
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
    if (!data || data.status === 'error') {
      const code = Number(data?.code || 502);
      const err = new Error(data?.message || `${this.name} API returned an error.`);
      if (code === 429) {
        err.statusCode = 429;
        err.errorCode = 'PROVIDER_RATE_LIMITED';
      } else if (code === 404 || /not found|invalid symbol/i.test(err.message)) {
        err.statusCode = 404;
        err.errorCode = 'SYMBOL_NOT_FOUND';
      } else if (code === 401 || code === 403) {
        err.statusCode = 502;
        err.errorCode = 'PROVIDER_AUTH_FAILED';
      } else {
        err.statusCode = 502;
        err.errorCode = 'MARKET_DATA_PROVIDER_ERROR';
      }
      throw err;
    }
  }
}

module.exports = TwelveDataProvider;
