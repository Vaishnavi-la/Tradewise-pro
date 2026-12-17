const mongoose = require('mongoose');

const watchlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    symbol: {
      type: String,
      required: [true, 'Stock symbol is required'],
      uppercase: true,
      trim: true,
      maxlength: 30,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: 200,
    },
    exchange: {
      type: String,
      required: [true, 'Exchange is required'],
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

watchlistSchema.index({ userId: 1, symbol: 1, exchange: 1 }, { unique: true });

module.exports = mongoose.model('Watchlist', watchlistSchema);
