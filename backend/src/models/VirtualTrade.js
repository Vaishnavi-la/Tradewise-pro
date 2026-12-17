const mongoose = require('mongoose');

const virtualTradeSchema = new mongoose.Schema(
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
    direction: {
      type: String,
      enum: ['LONG', 'SHORT'],
      default: 'LONG',
    },
    entryPrice: {
      type: Number,
      required: [true, 'Entry price is required'],
      min: [0.0001, 'Entry price must be positive'],
    },
    stopLoss: {
      type: Number,
      required: [true, 'Stop-loss price is required'],
      min: [0.0001, 'Stop-loss price must be positive'],
    },
    target: {
      type: Number,
      required: [true, 'Target price is required'],
      min: [0.0001, 'Target price must be positive'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1 share'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number of shares',
      },
    },
    exitPrice: {
      type: Number,
      default: null,
      min: [0.0001, 'Exit price must be positive'],
    },
    status: {
      type: String,
      enum: ['OPEN', 'CLOSED', 'CANCELLED'],
      default: 'OPEN',
      index: true,
    },
    simulatedProfitLoss: {
      type: Number,
      default: null,
    },
    reasoning: {
      type: String,
      trim: true,
      maxlength: 2000,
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

virtualTradeSchema.index({ userId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('VirtualTrade', virtualTradeSchema);
