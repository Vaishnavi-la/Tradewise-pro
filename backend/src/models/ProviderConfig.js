const mongoose = require('mongoose');

const providerConfigSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    providerId: {
      type: String,
      enum: ['twelvedata', 'alphavantage', 'unconfigured'],
      default: 'unconfigured',
    },
    encryptedApiKey: {
      type: String,
      default: null,
      select: false,
    },
    maskedKey: {
      type: String,
      default: null,
    },
    baseUrl: {
      type: String,
      trim: true,
      default: '',
    },
    lastTestedAt: {
      type: Date,
      default: null,
    },
    lastTestStatus: {
      type: String,
      enum: ['UNTESTED', 'PASSED', 'FAILED'],
      default: 'UNTESTED',
    },
    lastTestMessage: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.encryptedApiKey;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('ProviderConfig', providerConfigSchema);
