const mongoose = require('mongoose');

const priceZoneSchema = new mongoose.Schema(
  {
    lowerBound: { type: Number, required: true, min: 0 },
    upperBound: { type: Number, required: true, min: 0 },
    touches: { type: Number, default: 0, min: 0 },
    label: { type: String, trim: true },
    manualOverride: { type: Boolean, default: false },
  },
  { _id: false }
);

const stockAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    symbol: {
      type: String,
      required: [true, 'Symbol is required'],
      uppercase: true,
      trim: true,
    },
    timeframe: {
      type: String,
      required: [true, 'Timeframe is required'],
      enum: ['15m', '30m', '1h', '4h', '1d', '1w', '1M'],
    },
    indicatorValues: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
    supportZones: {
      type: [priceZoneSchema],
      default: [],
    },
    resistanceZones: {
      type: [priceZoneSchema],
      default: [],
    },
    analysisNotes: {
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

stockAnalysisSchema.index({ userId: 1, symbol: 1, createdAt: -1 });

module.exports = mongoose.model('StockAnalysis', stockAnalysisSchema);
