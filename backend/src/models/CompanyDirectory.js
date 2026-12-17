const mongoose = require('mongoose');

/**
 * Indexed registry of publicly listed National (NSE, BSE) and International
 * (NASDAQ, NYSE, LSE, XETRA, TSE, HKEX, TSX, ASX, etc.) companies synced from authorised providers.
 * Stores official exchange listing metadata only — zero fabricated prices or financials.
 */
const companyDirectorySchema = new mongoose.Schema(
  {
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    exchange: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    country: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    sector: {
      type: String,
      trim: true,
      default: null,
    },
    instrumentType: {
      type: String,
      trim: true,
      default: 'Common Stock',
    },
    micCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    source: {
      type: String,
      trim: true,
      default: 'Authorised Exchange Registry',
    },
    syncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

companyDirectorySchema.index({ symbol: 1, exchange: 1 }, { unique: true });
companyDirectorySchema.index({ companyName: 'text', symbol: 'text' });

module.exports = mongoose.model('CompanyDirectory', companyDirectorySchema);
