const {
  getProviderStatus,
  searchStocks,
  getStockQuote,
  getStockHistory,
} = require('../services/marketData/marketDataService');
const {
  getDirectoryStats,
  syncExchangeRegistry,
} = require('../services/marketData/directorySyncService');
const { sendSuccess } = require('../utils/apiResponse');

function providerStatus(req, res) {
  return sendSuccess(res, getProviderStatus());
}

async function directoryStats(req, res, next) {
  try {
    const data = await getDirectoryStats();
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

async function syncDirectory(req, res, next) {
  try {
    const exchange = req.body?.exchange || req.query.exchange || 'NSE';
    const data = await syncExchangeRegistry(exchange);
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

async function search(req, res, next) {
  try {
    const q = req.query.q || '';
    const exchange = req.query.exchange || '';
    const data = await searchStocks(q, exchange);
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

async function quote(req, res, next) {
  try {
    const { symbol } = req.params;
    const exchange = req.query.exchange || '';
    const data = await getStockQuote(symbol, exchange);
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

async function history(req, res, next) {
  try {
    const { symbol } = req.params;
    const timeframe = req.query.timeframe || '1d';
    const exchange = req.query.exchange || '';
    const limit = req.query.limit || 200;
    const data = await getStockHistory(symbol, timeframe, exchange, limit);
    return sendSuccess(res, data);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  providerStatus,
  directoryStats,
  syncDirectory,
  search,
  quote,
  history,
};
