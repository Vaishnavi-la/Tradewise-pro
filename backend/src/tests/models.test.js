const mongoose = require('mongoose');
const User = require('../models/User');
const Watchlist = require('../models/Watchlist');
const StockAnalysis = require('../models/StockAnalysis');
const VirtualTrade = require('../models/VirtualTrade');
const Journal = require('../models/Journal');
const LearningProgress = require('../models/LearningProgress');

describe('Phase 1 Mongoose Schema Validation', () => {
  const validObjectId = new mongoose.Types.ObjectId();

  test('User schema validates email and hides passwordHash in JSON output', () => {
    const user = new User({
      name: 'Aarav Sharma',
      email: 'AARAV@Example.com',
      passwordHash: '$2a$12$hashedpasswordplaceholder',
    });

    expect(user.validateSync()).toBeUndefined();
    expect(user.email).toBe('aarav@example.com');
    const serialized = user.toJSON();
    expect(serialized.passwordHash).toBeUndefined();
  });

  test('User schema rejects invalid email', () => {
    const invalidUser = new User({
      name: 'Aarav',
      email: 'not-an-email',
      passwordHash: 'hash',
    });

    const err = invalidUser.validateSync();
    expect(err).toBeDefined();
    expect(err.errors.email).toBeDefined();
  });

  test('Watchlist schema uppercases symbol and exchange', () => {
    const item = new Watchlist({
      userId: validObjectId,
      symbol: 'infy',
      companyName: 'Infosys Limited',
      exchange: 'nse',
    });

    expect(item.validateSync()).toBeUndefined();
    expect(item.symbol).toBe('INFY');
    expect(item.exchange).toBe('NSE');
  });

  test('StockAnalysis schema enforces supported timeframes', () => {
    const valid = new StockAnalysis({
      userId: validObjectId,
      symbol: 'TCS',
      timeframe: '1d',
      supportZones: [{ lowerBound: 3800, upperBound: 3825, touches: 3 }],
    });
    expect(valid.validateSync()).toBeUndefined();

    const invalid = new StockAnalysis({
      userId: validObjectId,
      symbol: 'TCS',
      timeframe: '2m',
    });
    expect(invalid.validateSync().errors.timeframe).toBeDefined();
  });

  test('VirtualTrade schema rejects non-integer or zero share quantity', () => {
    const fractional = new VirtualTrade({
      userId: validObjectId,
      symbol: 'RELIANCE',
      entryPrice: 2900,
      stopLoss: 2820,
      target: 3060,
      quantity: 2.5,
    });
    expect(fractional.validateSync().errors.quantity).toBeDefined();

    const valid = new VirtualTrade({
      userId: validObjectId,
      symbol: 'RELIANCE',
      entryPrice: 2900,
      stopLoss: 2820,
      target: 3060,
      quantity: 10,
    });
    expect(valid.validateSync()).toBeUndefined();
  });

  test('Journal and LearningProgress schemas validate cleanly', () => {
    const entry = new Journal({
      userId: validObjectId,
      observations: 'Price retested rising EMA 20 with moderate volume.',
      reasoning: 'Practicing pullback planning with 2R hypothetical target.',
    });
    expect(entry.validateSync()).toBeUndefined();

    const progress = new LearningProgress({
      userId: validObjectId,
      completedLessons: ['intro-candlesticks', 'position-sizing-basics'],
      quizScores: [{ quizId: 'risk-101', score: 4, maxScore: 5 }],
    });
    expect(progress.validateSync()).toBeUndefined();
  });
});
