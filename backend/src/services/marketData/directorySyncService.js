const axios = require('axios');
const mongoose = require('mongoose');
const CompanyDirectory = require('../../models/CompanyDirectory');
const { getEffectiveMarketDataConfig } = require('./runtimeConfigService');

const SUPPORTED_GLOBAL_EXCHANGES = [
  { code: 'NSE', name: 'National Stock Exchange of India', country: 'India', region: 'National (India)' },
  { code: 'BSE', name: 'Bombay Stock Exchange', country: 'India', region: 'National (India)' },
  { code: 'NASDAQ', name: 'NASDAQ Stock Market', country: 'United States', region: 'International' },
  { code: 'NYSE', name: 'New York Stock Exchange', country: 'United States', region: 'International' },
  { code: 'LSE', name: 'London Stock Exchange', country: 'United Kingdom', region: 'International' },
  { code: 'XETRA', name: 'Deutsche Börse XETRA', country: 'Germany', region: 'International' },
  { code: 'TSE', name: 'Tokyo Stock Exchange', country: 'Japan', region: 'International' },
  { code: 'HKEX', name: 'Hong Kong Stock Exchange', country: 'Hong Kong', region: 'International' },
  { code: 'TSX', name: 'Toronto Stock Exchange', country: 'Canada', region: 'International' },
  { code: 'ASX', name: 'Australian Securities Exchange', country: 'Australia', region: 'International' },
];

async function searchIndexedDirectory(query, exchange = '', limit = 30) {
  if (mongoose.connection.readyState !== 1) return [];
  const cleanQ = String(query || '').trim();
  const cleanExch = String(exchange || '').trim().toUpperCase();

  const filter = {};
  if (cleanExch && cleanExch !== 'ALL') {
    filter.exchange = cleanExch;
  }
  if (cleanQ) {
    const escaped = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ symbol: regex }, { companyName: regex }];
  }

  try {
    const rows = await CompanyDirectory.find(filter)
      .sort({ symbol: 1 })
      .limit(limit)
      .lean();
    return rows.map((r) => ({
      symbol: r.symbol,
      companyName: r.companyName,
      exchange: r.exchange,
      country: r.country,
      currency: r.currency,
      sector: r.sector || r.instrumentType,
      source: r.source || 'Synced Exchange Registry',
    }));
  } catch {
    return [];
  }
}

async function getDirectoryStats() {
  if (mongoose.connection.readyState !== 1) {
    return {
      totalIndexed: 0,
      byExchange: [],
      supportedExchanges: SUPPORTED_GLOBAL_EXCHANGES,
    };
  }
  const byExchange = await CompanyDirectory.aggregate([
    { $group: { _id: '$exchange', count: { $sum: 1 }, country: { $first: '$country' } } },
    { $sort: { count: -1 } },
  ]);
  const totalIndexed = byExchange.reduce((acc, row) => acc + row.count, 0);
  return {
    totalIndexed,
    byExchange: byExchange.map((r) => ({ exchange: r._id, country: r.country, count: r.count })),
    supportedExchanges: SUPPORTED_GLOBAL_EXCHANGES,
  };
}

/**
 * Syncs ALL registered listed equities for a given national or international exchange
 * from Twelve Data's official /stocks reference endpoint into MongoDB CompanyDirectory.
 */
async function syncExchangeRegistry(exchange = 'NSE', config) {
  if (mongoose.connection.readyState !== 1) {
    const err = new Error('MongoDB must be connected to store the synced exchange registry.');
    err.statusCode = 503;
    err.errorCode = 'DATABASE_UNAVAILABLE';
    throw err;
  }

  const cleanExch = String(exchange || '').trim().toUpperCase();
  if (!cleanExch) {
    const err = new Error('Please specify an exchange code (e.g. NSE, BSE, NASDAQ, NYSE, LSE).');
    err.statusCode = 400;
    err.errorCode = 'INVALID_EXCHANGE';
    throw err;
  }

  const effective = getEffectiveMarketDataConfig(config);
  const baseUrl = (effective.marketDataBaseUrl || 'https://api.twelvedata.com').replace(/\/+$/, '');

  // Twelve Data's /stocks reference directory endpoint returns full exchange listings
  const params = { exchange: cleanExch };
  if (effective.marketDataProvider === 'twelvedata' && effective.marketDataApiKey) {
    params.apikey = effective.marketDataApiKey;
  }

  const { data } = await axios.get(`${baseUrl}/stocks`, {
    params,
    timeout: 20000,
  });

  if (data?.status === 'error') {
    const err = new Error(data.message || `Unable to sync ${cleanExch} registry from provider.`);
    err.statusCode = 502;
    err.errorCode = 'REGISTRY_SYNC_FAILED';
    throw err;
  }

  const rows = Array.isArray(data?.data) ? data.data : [];
  if (rows.length === 0) {
    const err = new Error(`No registered equities returned for exchange '${cleanExch}'.`);
    err.statusCode = 404;
    err.errorCode = 'NO_EXCHANGE_LISTINGS';
    throw err;
  }

  const now = new Date();
  const ops = rows
    .filter((r) => r.symbol && r.name)
    .map((r) => ({
      updateOne: {
        filter: {
          symbol: String(r.symbol).trim().toUpperCase(),
          exchange: String(r.exchange || cleanExch).trim().toUpperCase(),
        },
        update: {
          $set: {
            companyName: String(r.name).trim(),
            country: r.country || null,
            currency: r.currency ? String(r.currency).toUpperCase() : null,
            instrumentType: r.type || 'Common Stock',
            micCode: r.mic_code || null,
            source: 'Twelve Data Official Exchange Registry',
            syncedAt: now,
          },
        },
        upsert: true,
      },
    }));

  // Batch writes in chunks of 1000 for memory efficiency
  let upsertedCount = 0;
  for (let i = 0; i < ops.length; i += 1000) {
    const chunk = ops.slice(i, i + 1000);
    const res = await CompanyDirectory.bulkWrite(chunk, { ordered: false });
    upsertedCount += (res.upsertedCount || 0) + (res.modifiedCount || 0) + (res.matchedCount || 0);
  }

  return {
    exchange: cleanExch,
    fetchedListings: rows.length,
    indexedListings: upsertedCount,
    syncedAt: now.toISOString(),
  };
}

module.exports = {
  SUPPORTED_GLOBAL_EXCHANGES,
  searchIndexedDirectory,
  getDirectoryStats,
  syncExchangeRegistry,
};
