const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function normalizeServiceUrl(rawUrl, fallback) {
  const value = String(rawUrl || fallback).trim().replace(/\/+$/, '');
  if (!value) return fallback;
  return /^https?:\/\//i.test(value) ? value : `http://${value}`;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || process.env.BACKEND_PORT || 5000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/tradewise_pro',
  javaEngineUrl: normalizeServiceUrl(process.env.JAVA_ENGINE_URL, 'http://localhost:8081'),
  javaEngineTimeoutMs: Number(process.env.JAVA_ENGINE_TIMEOUT_MS || 8000),
  jwtSecret: process.env.JWT_SECRET || 'dev_only_replace_before_production_tradewise',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  marketDataProvider: (process.env.MARKET_DATA_PROVIDER || 'unconfigured').toLowerCase(),
  marketDataApiKey: process.env.MARKET_DATA_API_KEY || '',
  marketDataBaseUrl: process.env.MARKET_DATA_BASE_URL || '',
  marketDataTimeoutMs: Number(process.env.MARKET_DATA_TIMEOUT_MS || 10000),
};

module.exports = env;
