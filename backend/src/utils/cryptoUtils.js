const crypto = require('crypto');
const env = require('../config/env');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  const secret = process.env.API_KEY_ENCRYPTION_SECRET || env.jwtSecret;
  return crypto.createHash('sha256').update(String(secret)).digest();
}

function encryptSecret(plaintext) {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(payload) {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

function maskApiKey(rawKey) {
  if (!rawKey) return null;
  const str = String(rawKey).trim();
  if (str.length <= 4) return '****';
  return `••••${str.slice(-4)}`;
}

/**
 * Generates a cryptographically strong TradeWise Pro client API key.
 * Format: twp_live_<8hex>_<32bytes-base64url>
 * Only the SHA-256 hash and safe prefix are persisted; raw key is revealed once.
 */
function generateTradeWiseApiKey() {
  const prefixId = crypto.randomBytes(4).toString('hex');
  const secretPart = crypto.randomBytes(24).toString('base64url');
  const rawKey = `twp_live_${prefixId}_${secretPart}`;
  const keyPrefix = `twp_live_${prefixId}`;
  const keyHash = hashApiKey(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey || '')).digest('hex');
}

module.exports = {
  encryptSecret,
  decryptSecret,
  maskApiKey,
  generateTradeWiseApiKey,
  hashApiKey,
};
