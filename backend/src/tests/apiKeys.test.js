const mongoose = require('mongoose');
const request = require('supertest');
const createApp = require('../app');
const ApiKey = require('../models/ApiKey');
const ProviderConfig = require('../models/ProviderConfig');
const {
  encryptSecret,
  decryptSecret,
  maskApiKey,
  generateTradeWiseApiKey,
  hashApiKey,
} = require('../utils/cryptoUtils');
const {
  setRuntimeProviderOverride,
  clearRuntimeProviderOverride,
} = require('../services/marketData/runtimeConfigService');
const { getProviderStatus } = require('../services/marketData/marketDataService');

describe('In-App Market Data BYOK Encryption & TradeWise Client API Keys', () => {
  const app = createApp();

  afterEach(() => {
    clearRuntimeProviderOverride();
  });

  test('AES-256-GCM encrypts and decrypts secrets with unique random IVs', () => {
    const secret = 'AV_SECRET_KEY_987654321';
    const enc1 = encryptSecret(secret);
    const enc2 = encryptSecret(secret);

    expect(enc1).not.toBe(secret);
    expect(enc1).not.toBe(enc2); // distinct IV per encryption
    expect(decryptSecret(enc1)).toBe(secret);
    expect(decryptSecret(enc2)).toBe(secret);
    expect(maskApiKey(secret)).toBe('••••4321');
  });

  test('generateTradeWiseApiKey creates prefixed random keys and SHA-256 hashes', () => {
    const first = generateTradeWiseApiKey();
    const second = generateTradeWiseApiKey();

    expect(first.rawKey).toMatch(/^twp_live_[a-f0-9]{8}_/);
    expect(first.keyPrefix).toMatch(/^twp_live_[a-f0-9]{8}$/);
    expect(first.keyHash).toBe(hashApiKey(first.rawKey));
    expect(first.rawKey).not.toBe(second.rawKey);
  });

  test('Mongoose models hide keyHash and encryptedApiKey from JSON serialization', () => {
    const userId = new mongoose.Types.ObjectId();
    const apiKeyDoc = new ApiKey({
      userId,
      name: 'Client Bot',
      keyPrefix: 'twp_live_12345678',
      keyHash: 'abcdef0123456789',
      scopes: ['stocks:read', 'calculators:run'],
    });
    expect(apiKeyDoc.validateSync()).toBeUndefined();
    expect(apiKeyDoc.toJSON().keyHash).toBeUndefined();

    const providerDoc = new ProviderConfig({
      userId,
      providerId: 'alphavantage',
      encryptedApiKey: 'iv:tag:cipher',
      maskedKey: '••••1234',
    });
    expect(providerDoc.validateSync()).toBeUndefined();
    expect(providerDoc.toJSON().encryptedApiKey).toBeUndefined();
  });

  test('Runtime provider override activates immediately and clears cleanly', () => {
    expect(getProviderStatus().configured).toBe(false);

    setRuntimeProviderOverride({
      providerId: 'alphavantage',
      apiKey: 'TEST_AV_KEY_1234',
    });

    const active = getProviderStatus();
    expect(active.configured).toBe(true);
    expect(active.providerName).toBe('Alpha Vantage');
    expect(active.configSource).toBe('UI_ENCRYPTED');
    expect(active.maskedKey).toBe('••••1234');

    clearRuntimeProviderOverride();
    expect(getProviderStatus().configured).toBe(false);
  });

  test('GET /api/settings/market-data returns status cleanly even when MongoDB is disconnected', async () => {
    const res = await request(app).get('/api/settings/market-data');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.activeStatus.configured).toBe(false);
  });
});
