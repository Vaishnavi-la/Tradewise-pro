const mongoose = require('mongoose');
const ApiKey = require('../models/ApiKey');
const ProviderConfig = require('../models/ProviderConfig');
const {
  encryptSecret,
  maskApiKey,
  generateTradeWiseApiKey,
} = require('../utils/cryptoUtils');
const {
  setRuntimeProviderOverride,
  clearRuntimeProviderOverride,
} = require('../services/marketData/runtimeConfigService');
const { getProviderStatus } = require('../services/marketData/marketDataService');
const TwelveDataProvider = require('../services/marketData/twelveDataProvider');
const AlphaVantageProvider = require('../services/marketData/alphaVantageProvider');
const { authenticateClientApiKey } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../utils/apiResponse');

const ALLOWED_PROVIDERS = ['alphavantage', 'twelvedata'];

// ---------------------------------------------------------------------------
// 1. TradeWise Pro Client API Keys (Generate / List / Verify / Revoke / Delete)
// ---------------------------------------------------------------------------

async function listApiKeys(req, res, next) {
  try {
    const keys = await ApiKey.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, {
      count: keys.length,
      availableScopes: ApiKey.VALID_SCOPES,
      keys,
    });
  } catch (error) {
    return next(error);
  }
}

async function createApiKey(req, res, next) {
  try {
    const { name, scopes, expiresInDays } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'API key name must be at least 2 characters.',
      });
    }

    const requestedScopes = Array.isArray(scopes) && scopes.length > 0
      ? scopes.filter((s) => ApiKey.VALID_SCOPES.includes(s))
      : ['stocks:read', 'analysis:run', 'calculators:run'];

    if (requestedScopes.length === 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_SCOPES',
        message: `Select at least one valid scope: ${ApiKey.VALID_SCOPES.join(', ')}.`,
      });
    }

    let expiresAt = null;
    if (expiresInDays !== undefined && expiresInDays !== null && expiresInDays !== '' && expiresInDays !== 'never') {
      const days = Number(expiresInDays);
      if (!Number.isFinite(days) || days < 1 || days > 3650) {
        return res.status(400).json({
          success: false,
          errorCode: 'INVALID_EXPIRY',
          message: 'expiresInDays must be between 1 and 3650 days (or "never").',
        });
      }
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }

    const { rawKey, keyPrefix, keyHash } = generateTradeWiseApiKey();

    const created = await ApiKey.create({
      userId: req.user.id,
      name: String(name).trim(),
      keyPrefix,
      keyHash,
      scopes: requestedScopes,
      expiresAt,
      status: 'ACTIVE',
    });

    return sendSuccess(
      res,
      {
        apiKey: rawKey,
        oneTimeNotice:
          'Copy and store this API key securely now. For your security, only its SHA-256 hash is stored and the full key will never be shown again.',
        keyRecord: created.toJSON(),
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

async function revokeApiKey(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, errorCode: 'INVALID_ID', message: 'Invalid API key ID.' });
    }
    const key = await ApiKey.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { status: 'REVOKED' },
      { new: true }
    );
    if (!key) {
      return res.status(404).json({ success: false, errorCode: 'API_KEY_NOT_FOUND', message: 'API key not found.' });
    }
    return sendSuccess(res, key.toJSON());
  } catch (error) {
    return next(error);
  }
}

async function deleteApiKey(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, errorCode: 'INVALID_ID', message: 'Invalid API key ID.' });
    }
    const deleted = await ApiKey.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, errorCode: 'API_KEY_NOT_FOUND', message: 'API key not found.' });
    }
    return sendSuccess(res, { deletedId: id });
  } catch (error) {
    return next(error);
  }
}

async function verifyApiKey(req, res, next) {
  try {
    const candidate = req.headers['x-api-key'] || req.body?.apiKey;
    if (!candidate || typeof candidate !== 'string') {
      return res.status(400).json({
        success: false,
        errorCode: 'MISSING_API_KEY',
        message: 'Provide an API key in the X-API-Key header or request body.',
      });
    }
    const record = await authenticateClientApiKey(candidate.trim());
    return sendSuccess(res, {
      valid: true,
      name: record.name,
      keyPrefix: record.keyPrefix,
      scopes: record.scopes,
      usageCount: record.usageCount,
      lastUsedAt: record.lastUsedAt,
      expiresAt: record.expiresAt,
    });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// 2. In-App Market Data Provider Configuration (BYOK Encrypted at Rest)
// ---------------------------------------------------------------------------

async function getMarketDataSettings(req, res, next) {
  try {
    const status = getProviderStatus();
    let savedDoc = null;
    if (mongoose.connection.readyState === 1) {
      savedDoc = await ProviderConfig.findOne({ userId: req.user.id }).lean();
    }
    return sendSuccess(res, {
      activeStatus: status,
      savedConfig: savedDoc
        ? {
            providerId: savedDoc.providerId,
            maskedKey: savedDoc.maskedKey,
            baseUrl: savedDoc.baseUrl || '',
            lastTestedAt: savedDoc.lastTestedAt,
            lastTestStatus: savedDoc.lastTestStatus,
            lastTestMessage: savedDoc.lastTestMessage,
            updatedAt: savedDoc.updatedAt,
          }
        : null,
    });
  } catch (error) {
    return next(error);
  }
}

async function saveMarketDataSettings(req, res, next) {
  try {
    const { providerId, apiKey, baseUrl = '' } = req.body || {};
    const cleanProvider = String(providerId || '').trim().toLowerCase();
    const cleanKey = String(apiKey || '').trim();

    if (!ALLOWED_PROVIDERS.includes(cleanProvider)) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_PROVIDER',
        message: `providerId must be one of: ${ALLOWED_PROVIDERS.join(', ')}.`,
      });
    }
    if (!cleanKey || cleanKey.length < 6) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_API_KEY',
        message: 'Please enter a valid authorised market-data API key.',
      });
    }

    const encryptedApiKey = encryptSecret(cleanKey);
    const maskedKey = maskApiKey(cleanKey);

    const saved = await ProviderConfig.findOneAndUpdate(
      { userId: req.user.id },
      {
        providerId: cleanProvider,
        encryptedApiKey,
        maskedKey,
        baseUrl: String(baseUrl || '').trim(),
        lastTestStatus: 'UNTESTED',
        lastTestMessage: '',
      },
      { upsert: true, new: true, runValidators: true }
    );

    setRuntimeProviderOverride({
      providerId: cleanProvider,
      apiKey: cleanKey,
      baseUrl: saved.baseUrl,
      maskedKey,
    });

    return sendSuccess(res, {
      message: `${cleanProvider === 'alphavantage' ? 'Alpha Vantage' : 'Twelve Data'} key encrypted and activated immediately.`,
      activeStatus: getProviderStatus(),
      savedConfig: saved.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

async function testMarketDataSettings(req, res, next) {
  try {
    const { providerId, apiKey, baseUrl = '', testSymbol = 'TCS', testExchange = 'BSE' } = req.body || {};

    let targetProviderId = String(providerId || '').trim().toLowerCase();
    let targetKey = String(apiKey || '').trim();
    let targetBaseUrl = String(baseUrl || '').trim();

    if (!targetKey && mongoose.connection.readyState === 1) {
      const saved = await ProviderConfig.findOne({ userId: req.user.id }).select('+encryptedApiKey');
      if (saved && saved.encryptedApiKey) {
        const { decryptSecret } = require('../utils/cryptoUtils');
        targetProviderId = targetProviderId || saved.providerId;
        targetKey = decryptSecret(saved.encryptedApiKey) || '';
        targetBaseUrl = targetBaseUrl || saved.baseUrl || '';
      }
    }

    if (!ALLOWED_PROVIDERS.includes(targetProviderId) || !targetKey) {
      return res.status(400).json({
        success: false,
        errorCode: 'MISSING_PROVIDER_KEY',
        message: 'Select a provider and enter (or save) an API key before testing.',
      });
    }

    const provider =
      targetProviderId === 'twelvedata'
        ? new TwelveDataProvider({ apiKey: targetKey, baseUrl: targetBaseUrl, timeoutMs: 10000 })
        : new AlphaVantageProvider({ apiKey: targetKey, baseUrl: targetBaseUrl, timeoutMs: 10000 });

    let testPassed = false;
    let testMessage = '';
    let sample = null;

    try {
      sample = await provider.getQuote(testSymbol, testExchange);
      testPassed = true;
      testMessage = `Successfully retrieved ${sample.symbol} (${sample.dataFreshness}) from ${provider.name}: ${sample.lastPrice}`;
    } catch (err) {
      // Fallback probe with symbol search if a specific exchange isn't on the user's tier
      try {
        const matches = await provider.searchSymbols('Apple', 'NASDAQ');
        if (matches.length > 0) {
          testPassed = true;
          testMessage = `Connected to ${provider.name} API (verified via symbol search). Note: ${err.message}`;
        } else {
          testMessage = err.message || 'Connection test failed.';
        }
      } catch (searchErr) {
        testMessage = err.message || searchErr.message || 'Connection test failed.';
      }
    }

    if (mongoose.connection.readyState === 1) {
      await ProviderConfig.findOneAndUpdate(
        { userId: req.user.id },
        {
          lastTestedAt: new Date(),
          lastTestStatus: testPassed ? 'PASSED' : 'FAILED',
          lastTestMessage: testMessage,
        }
      ).catch(() => null);
    }

    return sendSuccess(res, {
      passed: testPassed,
      provider: provider.name,
      message: testMessage,
      sampleQuote: sample
        ? {
            symbol: sample.symbol,
            exchange: sample.exchange,
            lastPrice: sample.lastPrice,
            dataFreshness: sample.dataFreshness,
          }
        : null,
    });
  } catch (error) {
    return next(error);
  }
}

async function clearMarketDataSettings(req, res, next) {
  try {
    await ProviderConfig.deleteOne({ userId: req.user.id });
    clearRuntimeProviderOverride();
    return sendSuccess(res, {
      message: 'Saved market-data provider key removed.',
      activeStatus: getProviderStatus(),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listApiKeys,
  createApiKey,
  revokeApiKey,
  deleteApiKey,
  verifyApiKey,
  getMarketDataSettings,
  saveMarketDataSettings,
  testMarketDataSettings,
  clearMarketDataSettings,
};
