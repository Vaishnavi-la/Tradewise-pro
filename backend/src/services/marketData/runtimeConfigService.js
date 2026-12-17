const mongoose = require('mongoose');
const env = require('../../config/env');
const ProviderConfig = require('../../models/ProviderConfig');
const { decryptSecret, maskApiKey } = require('../../utils/cryptoUtils');
const { marketDataCache } = require('./cacheService');

let runtimeOverride = null;

function setRuntimeProviderOverride({ providerId, apiKey, baseUrl = '', maskedKey = null }) {
  if (!providerId || providerId === 'unconfigured' || !apiKey) {
    runtimeOverride = null;
  } else {
    runtimeOverride = {
      marketDataProvider: String(providerId).toLowerCase(),
      marketDataApiKey: String(apiKey),
      marketDataBaseUrl: baseUrl || '',
      maskedKey: maskedKey || maskApiKey(apiKey),
      source: 'UI_ENCRYPTED',
    };
  }
  marketDataCache.clear();
}

function clearRuntimeProviderOverride() {
  runtimeOverride = null;
  marketDataCache.clear();
}

/**
 * Loads the most recently saved encrypted provider config from MongoDB on server startup
 * so UI-configured market-data keys survive container restarts automatically.
 */
async function hydrateRuntimeProviderFromDb() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const doc = await ProviderConfig.findOne({ providerId: { $ne: 'unconfigured' } })
      .sort({ updatedAt: -1 })
      .select('+encryptedApiKey')
      .lean();
    if (!doc || !doc.encryptedApiKey) return;
    const decrypted = decryptSecret(doc.encryptedApiKey);
    if (decrypted) {
      setRuntimeProviderOverride({
        providerId: doc.providerId,
        apiKey: decrypted,
        baseUrl: doc.baseUrl || '',
        maskedKey: doc.maskedKey,
      });
      console.log(`[MarketData] Hydrated encrypted ${doc.providerId} provider key from MongoDB.`);
    }
  } catch (err) {
    console.warn(`[MarketData] Unable to hydrate saved provider config: ${err.message}`);
  }
}

function getEffectiveMarketDataConfig(explicitConfig) {
  if (explicitConfig && explicitConfig !== env) {
    return explicitConfig;
  }
  if (runtimeOverride) {
    return {
      ...env,
      marketDataProvider: runtimeOverride.marketDataProvider,
      marketDataApiKey: runtimeOverride.marketDataApiKey,
      marketDataBaseUrl: runtimeOverride.marketDataBaseUrl || env.marketDataBaseUrl,
      configSource: 'UI_ENCRYPTED',
      maskedKey: runtimeOverride.maskedKey,
    };
  }
  return {
    ...env,
    configSource: env.marketDataApiKey && env.marketDataProvider !== 'unconfigured' ? 'ENV' : 'UNCONFIGURED',
    maskedKey: env.marketDataApiKey ? maskApiKey(env.marketDataApiKey) : null,
  };
}

module.exports = {
  setRuntimeProviderOverride,
  clearRuntimeProviderOverride,
  hydrateRuntimeProviderFromDb,
  getEffectiveMarketDataConfig,
};
