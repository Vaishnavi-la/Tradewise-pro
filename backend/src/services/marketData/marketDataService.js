const env = require('../../config/env');
const { marketDataCache } = require('./cacheService');
const { searchLocalDirectory, findInDirectory } = require('./symbolDirectory');
const { searchIndexedDirectory } = require('./directorySyncService');
const { getEffectiveMarketDataConfig } = require('./runtimeConfigService');
const TwelveDataProvider = require('./twelveDataProvider');
const AlphaVantageProvider = require('./alphaVantageProvider');

const ALLOWED_TIMEFRAMES = ['15m', '30m', '1h', '4h', '1d', '1w', '1M'];

const CACHE_TTLS = {
  search: 10 * 60 * 1000,
  quote: 30 * 1000,
  intradayHistory: 2 * 60 * 1000,
  eodHistory: 15 * 60 * 1000,
};

function createActiveProvider(config = env) {
  const effective = getEffectiveMarketDataConfig(config);
  const providerId = (effective.marketDataProvider || 'unconfigured').toLowerCase();
  const apiKey = effective.marketDataApiKey || '';

  if (!apiKey || providerId === 'unconfigured') {
    return null;
  }

  if (providerId === 'twelvedata') {
    return new TwelveDataProvider({
      apiKey,
      baseUrl: effective.marketDataBaseUrl,
      timeoutMs: effective.marketDataTimeoutMs,
    });
  }

  if (providerId === 'alphavantage') {
    return new AlphaVantageProvider({
      apiKey,
      baseUrl: effective.marketDataBaseUrl,
      timeoutMs: effective.marketDataTimeoutMs,
    });
  }

  return null;
}

function getProviderStatus(config = env) {
  const effective = getEffectiveMarketDataConfig(config);
  const provider = createActiveProvider(effective);
  if (!provider) {
    return {
      configured: false,
      providerId: 'unconfigured',
      providerName: null,
      configSource: 'UNCONFIGURED',
      maskedKey: null,
      supportedExchanges: ['NSE', 'BSE', 'NASDAQ', 'NYSE'],
      supportedTimeframes: [],
      message:
        'No authorised market-data API key is configured. Add one in Settings → Market Data Provider (or backend/.env). TradeWise Pro never fabricates stock prices.',
    };
  }
  return {
    configured: true,
    providerId: provider.id,
    providerName: provider.name,
    configSource: effective.configSource || 'ENV',
    maskedKey: effective.maskedKey || null,
    supportedExchanges: provider.id === 'twelvedata'
      ? ['NSE', 'BSE', 'NASDAQ', 'NYSE']
      : ['BSE', 'NASDAQ', 'NYSE'],
    supportedTimeframes: provider.getSupportedTimeframes(),
    message: `Connected to authorised provider: ${provider.name}.`,
  };
}

function requireProvider(config = env) {
  const provider = createActiveProvider(config);
  if (!provider) {
    const err = new Error(
      'Market data provider is not configured. Open Settings → Market Data Provider to add your authorised Alpha Vantage or Twelve Data API key (or set it in .env). Prices are never invented.'
    );
    err.statusCode = 503;
    err.errorCode = 'MARKET_DATA_PROVIDER_NOT_CONFIGURED';
    throw err;
  }
  return provider;
}

async function searchStocks(query, exchange = '', config = env) {
  const cleanQuery = String(query || '').trim();
  const cleanExchange = String(exchange || '').trim().toUpperCase();
  const cacheKey = `search:${cleanQuery.toLowerCase()}:${cleanExchange}`;
  const cached = marketDataCache.get(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  // Combine verified quick-start directory + synced MongoDB exchange registry + live provider search
  const localMatches = searchLocalDirectory(cleanQuery, cleanExchange);
  const indexedMatches = await searchIndexedDirectory(cleanQuery, cleanExchange, 40);
  const provider = createActiveProvider(config);

  let providerMatches = [];
  let providerWarning = null;

  if (provider && cleanQuery.length >= 2) {
    try {
      providerMatches = await provider.searchSymbols(cleanQuery, cleanExchange);
    } catch (error) {
      providerWarning = `Live provider search unavailable (${error.message}); showing synced & verified directory matches.`;
    }
  }

  // Deduplicate by symbol + exchange
  const seen = new Set();
  const merged = [];
  for (const item of [...localMatches, ...indexedMatches, ...providerMatches]) {
    const key = `${item.symbol}:${item.exchange}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }

  const payload = {
    query: cleanQuery,
    exchangeFilter: cleanExchange || 'ALL',
    providerConfigured: Boolean(provider),
    providerName: provider ? provider.name : null,
    warning: providerWarning,
    count: merged.length,
    results: merged,
    fromCache: false,
  };

  marketDataCache.set(cacheKey, payload, CACHE_TTLS.search);
  return payload;
}

async function getStockQuote(symbol, exchange = '', config = env) {
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!cleanSymbol || !/^[A-Z0-9._-]{1,20}$/.test(cleanSymbol)) {
    const err = new Error('Invalid stock symbol format.');
    err.statusCode = 400;
    err.errorCode = 'INVALID_SYMBOL';
    throw err;
  }

  const dirMeta = findInDirectory(cleanSymbol, exchange);
  const resolvedExchange = String(exchange || dirMeta?.exchange || '').trim().toUpperCase();
  const cacheKey = `quote:${cleanSymbol}:${resolvedExchange}`;
  const cached = marketDataCache.get(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  const provider = requireProvider(config);

  try {
    const quote = await provider.getQuote(cleanSymbol, resolvedExchange);
    const enriched = {
      ...quote,
      companyName:
        quote.companyName && quote.companyName !== cleanSymbol
          ? quote.companyName
          : dirMeta?.companyName || cleanSymbol,
      sector: dirMeta?.sector || null,
      country: dirMeta?.country || null,
      currency: quote.currency || dirMeta?.currency || null,
      fromCache: false,
    };
    marketDataCache.set(cacheKey, enriched, CACHE_TTLS.quote);
    return enriched;
  } catch (quoteError) {
    // Graceful degradation: if quote fails due to plan/live restriction (not invalid symbol), try historical daily candle labeled HISTORICAL
    if (quoteError.errorCode === 'SYMBOL_NOT_FOUND' || quoteError.statusCode === 404) {
      throw quoteError;
    }
    try {
      const history = await provider.getHistory(cleanSymbol, '1d', resolvedExchange, 5);
      const latest = history.candles[history.candles.length - 1];
      const prev = history.candles.length >= 2 ? history.candles[history.candles.length - 2] : null;
      const change = prev ? Number((latest.close - prev.close).toFixed(4)) : null;
      const pctChange =
        prev && prev.close > 0 ? Number((((latest.close - prev.close) / prev.close) * 100).toFixed(4)) : null;

      const fallbackQuote = {
        symbol: cleanSymbol,
        companyName: dirMeta?.companyName || cleanSymbol,
        exchange: resolvedExchange || history.exchange || null,
        currency: history.currency || dirMeta?.currency || null,
        sector: dirMeta?.sector || null,
        lastPrice: latest.close,
        previousClose: prev ? prev.close : null,
        open: latest.open,
        dayHigh: latest.high,
        dayLow: latest.low,
        volume: latest.volume,
        change,
        percentChange: pctChange,
        dataSource: history.dataSource,
        lastUpdated: latest.timestamp,
        fetchedAt: new Date().toISOString(),
        dataFreshness: 'HISTORICAL',
        freshnessNote:
          'Live/delayed quote was unavailable from the provider; displaying latest completed historical daily candle instead.',
        supportedTimeframes: history.supportedTimeframes,
        fromCache: false,
      };
      marketDataCache.set(cacheKey, fallbackQuote, CACHE_TTLS.quote);
      return fallbackQuote;
    } catch {
      throw quoteError;
    }
  }
}

async function getStockHistory(symbol, timeframe = '1d', exchange = '', limit = 200, config = env) {
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!cleanSymbol || !/^[A-Z0-9._-]{1,20}$/.test(cleanSymbol)) {
    const err = new Error('Invalid stock symbol format.');
    err.statusCode = 400;
    err.errorCode = 'INVALID_SYMBOL';
    throw err;
  }

  if (!ALLOWED_TIMEFRAMES.includes(timeframe)) {
    const err = new Error(
      `Invalid timeframe '${timeframe}'. Supported timeframes: ${ALLOWED_TIMEFRAMES.join(', ')}.`
    );
    err.statusCode = 400;
    err.errorCode = 'INVALID_TIMEFRAME';
    throw err;
  }

  const dirMeta = findInDirectory(cleanSymbol, exchange);
  const resolvedExchange = String(exchange || dirMeta?.exchange || '').trim().toUpperCase();
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 10), 500);
  const cacheKey = `history:${cleanSymbol}:${resolvedExchange}:${timeframe}:${safeLimit}`;
  const cached = marketDataCache.get(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  const provider = requireProvider(config);
  const history = await provider.getHistory(cleanSymbol, timeframe, resolvedExchange, safeLimit);

  const enriched = {
    ...history,
    companyName: dirMeta?.companyName || cleanSymbol,
    currency: history.currency || dirMeta?.currency || null,
    fromCache: false,
  };

  const isIntraday = ['15m', '30m', '1h', '4h'].includes(timeframe);
  marketDataCache.set(
    cacheKey,
    enriched,
    isIntraday ? CACHE_TTLS.intradayHistory : CACHE_TTLS.eodHistory
  );
  return enriched;
}

module.exports = {
  ALLOWED_TIMEFRAMES,
  getProviderStatus,
  searchStocks,
  getStockQuote,
  getStockHistory,
  marketDataCache,
};
