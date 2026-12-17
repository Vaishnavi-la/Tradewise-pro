const mongoose = require('mongoose');

const journalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    tradeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VirtualTrade',
      default: null,
      index: true,
    },
    symbol: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    companyName: {
      type: String,
      trim: true,
      default: null,
    },
    exchange: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    timeframe: {
      type: String,
      enum: ['15m', '30m', '1h', '4h', '1d', '1w', '1M', null],
      default: null,
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    observations: {
      type: String,
      required: [true, 'Observations are required'],
      trim: true,
      maxlength: 5000,
    },
    reasoning: {
      type: String,
      required: [true, 'Trade reasoning is required'],
      trim: true,
      maxlength: 5000,
    },
    outcome: {
      type: String,
      enum: ['PENDING', 'TARGET_HIT', 'STOP_HIT', 'MANUAL_EXIT', 'NO_TRADE'],
      default: 'PENDING',
    },
    lessonsLearned: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

journalSchema.index({ userId: 1, createdAt: -1 });
journalSchema.index({ userId: 1, symbol: 1 });

module.exports = mongoose.model('Journal', journalSchema);
