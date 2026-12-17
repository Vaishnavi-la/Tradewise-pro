const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const env = require('../config/env');
const ApiKey = require('../models/ApiKey');
const { hashApiKey } = require('../utils/cryptoUtils');

const LOCAL_WORKSPACE_USER_ID = new mongoose.Types.ObjectId('000000000000000000000001');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

function extractApiKey(req) {
  const raw = req.headers['x-api-key'];
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim();
  }
  return null;
}

async function authenticateClientApiKey(rawKey) {
  if (mongoose.connection.readyState !== 1) {
    const err = new Error('MongoDB is unavailable for API key verification.');
    err.statusCode = 503;
    err.errorCode = 'DATABASE_UNAVAILABLE';
    throw err;
  }

  const keyHash = hashApiKey(rawKey);
  const record = await ApiKey.findOne({ keyHash }).select('+keyHash');
  if (!record || record.status !== 'ACTIVE') {
    const err = new Error('API key is invalid or has been revoked.');
    err.statusCode = 401;
    err.errorCode = 'INVALID_API_KEY';
    throw err;
  }
  if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
    const err = new Error('API key has expired.');
    err.statusCode = 401;
    err.errorCode = 'API_KEY_EXPIRED';
    throw err;
  }

  record.usageCount = (record.usageCount || 0) + 1;
  record.lastUsedAt = new Date();
  await record.save();

  return record;
}

/**
 * Verifies Bearer JWT or X-API-Key; rejects unauthenticated calls with 401.
 */
async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = {
        id: decoded.sub || decoded.userId,
        email: decoded.email,
        name: decoded.name,
        authMethod: 'JWT',
      };
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Authentication token is invalid or expired.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  const rawApiKey = extractApiKey(req);
  if (rawApiKey) {
    try {
      const record = await authenticateClientApiKey(rawApiKey);
      req.user = {
        id: record.userId,
        authMethod: 'API_KEY',
        apiKeyId: record._id,
        apiKeyName: record.name,
        scopes: record.scopes,
      };
      return next();
    } catch (err) {
      return res.status(err.statusCode || 401).json({
        success: false,
        errorCode: err.errorCode || 'INVALID_API_KEY',
        message: err.message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  return res.status(401).json({
    success: false,
    errorCode: 'UNAUTHORIZED',
    message: 'Authentication token (Bearer JWT) or X-API-Key header is required.',
    timestamp: new Date().toISOString(),
  });
}

/**
 * Resolves authenticated user from Bearer JWT or X-API-Key if provided,
 * or falls back to the local workspace ID for interactive local exploration.
 */
async function resolveUserContext(req, res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = {
        id: decoded.sub || decoded.userId,
        email: decoded.email,
        name: decoded.name,
        authenticated: true,
        authMethod: 'JWT',
      };
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Provided authentication token is invalid or expired.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  const rawApiKey = extractApiKey(req);
  if (rawApiKey) {
    try {
      const record = await authenticateClientApiKey(rawApiKey);
      req.user = {
        id: record.userId,
        authenticated: true,
        authMethod: 'API_KEY',
        apiKeyId: record._id,
        apiKeyName: record.name,
        scopes: record.scopes,
      };
      return next();
    } catch (err) {
      return res.status(err.statusCode || 401).json({
        success: false,
        errorCode: err.errorCode || 'INVALID_API_KEY',
        message: err.message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  req.user = {
    id: LOCAL_WORKSPACE_USER_ID,
    authenticated: false,
    authMethod: 'LOCAL_WORKSPACE',
  };
  return next();
}

module.exports = {
  LOCAL_WORKSPACE_USER_ID,
  requireAuth,
  resolveUserContext,
  authenticateClientApiKey,
};
