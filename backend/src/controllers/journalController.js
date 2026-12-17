const mongoose = require('mongoose');
const Journal = require('../models/Journal');
const { sendSuccess } = require('../utils/apiResponse');
const { buildCsv } = require('../utils/csvUtils');

function buildJournalFilter(userId, query = {}) {
  const filter = { userId };
  if (query.symbol) {
    filter.symbol = String(query.symbol).trim().toUpperCase();
  }
  if (query.outcome && ['PENDING', 'TARGET_HIT', 'STOP_HIT', 'MANUAL_EXIT', 'NO_TRADE'].includes(query.outcome.toUpperCase())) {
    filter.outcome = query.outcome.toUpperCase();
  }
  if (query.timeframe && ['15m', '30m', '1h', '4h', '1d', '1w', '1M'].includes(query.timeframe)) {
    filter.timeframe = query.timeframe;
  }
  if (query.q && String(query.q).trim()) {
    const escaped = String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { symbol: regex },
      { companyName: regex },
      { observations: regex },
      { reasoning: regex },
      { lessonsLearned: regex },
    ];
  }
  return filter;
}

async function listJournalEntries(req, res, next) {
  try {
    const filter = buildJournalFilter(req.user.id, req.query);
    const entries = await Journal.find(filter).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { count: entries.length, entries });
  } catch (error) {
    return next(error);
  }
}

async function createJournalEntry(req, res, next) {
  try {
    const {
      tradeId = null,
      companyName = null,
      symbol = null,
      exchange = null,
      timeframe = null,
      snapshot = null,
      observations,
      reasoning,
      outcome = 'PENDING',
      lessonsLearned = '',
    } = req.body || {};

    if (!observations || !String(observations).trim() || !reasoning || !String(reasoning).trim()) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Both observations and reasoning are required for a journal entry.',
      });
    }

    const entry = await Journal.create({
      userId: req.user.id,
      tradeId: tradeId && mongoose.Types.ObjectId.isValid(tradeId) ? tradeId : null,
      companyName: companyName ? String(companyName).trim() : null,
      symbol: symbol ? String(symbol).trim().toUpperCase() : null,
      exchange: exchange ? String(exchange).trim().toUpperCase() : null,
      timeframe: timeframe || null,
      snapshot: snapshot && typeof snapshot === 'object' ? snapshot : null,
      observations: String(observations).trim(),
      reasoning: String(reasoning).trim(),
      outcome: String(outcome || 'PENDING').toUpperCase(),
      lessonsLearned: String(lessonsLearned || '').trim(),
    });

    return sendSuccess(res, entry, 201);
  } catch (error) {
    if (error.name === 'ValidationError') {
      error.statusCode = 400;
      error.errorCode = 'VALIDATION_ERROR';
    }
    return next(error);
  }
}

async function updateJournalEntry(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, errorCode: 'INVALID_ID', message: 'Invalid journal ID.' });
    }

    const entry = await Journal.findOne({ _id: id, userId: req.user.id });
    if (!entry) {
      return res.status(404).json({ success: false, errorCode: 'JOURNAL_NOT_FOUND', message: 'Journal entry not found.' });
    }

    const updatable = ['companyName', 'symbol', 'exchange', 'timeframe', 'snapshot', 'observations', 'reasoning', 'outcome', 'lessonsLearned'];
    for (const field of updatable) {
      if (req.body && req.body[field] !== undefined) {
        entry[field] = req.body[field];
      }
    }

    await entry.save();
    return sendSuccess(res, entry);
  } catch (error) {
    if (error.name === 'ValidationError') {
      error.statusCode = 400;
      error.errorCode = 'VALIDATION_ERROR';
    }
    return next(error);
  }
}

async function deleteJournalEntry(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, errorCode: 'INVALID_ID', message: 'Invalid journal ID.' });
    }
    const deleted = await Journal.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, errorCode: 'JOURNAL_NOT_FOUND', message: 'Journal entry not found.' });
    }
    return sendSuccess(res, { deletedId: id });
  } catch (error) {
    return next(error);
  }
}

async function exportJournalCsv(req, res, next) {
  try {
    const filter = buildJournalFilter(req.user.id, req.query);
    const entries = await Journal.find(filter).sort({ createdAt: -1 }).lean();

    const headers = [
      { label: 'Date', accessor: (r) => (r.createdAt ? new Date(r.createdAt).toISOString() : '') },
      { label: 'Company', key: 'companyName' },
      { label: 'Symbol', key: 'symbol' },
      { label: 'Exchange', key: 'exchange' },
      { label: 'Timeframe', key: 'timeframe' },
      { label: 'EMA20', accessor: (r) => r.snapshot?.ema20 ?? '' },
      { label: 'EMA50', accessor: (r) => r.snapshot?.ema50 ?? '' },
      { label: 'SMA20', accessor: (r) => r.snapshot?.sma20 ?? '' },
      { label: 'SMA50', accessor: (r) => r.snapshot?.sma50 ?? '' },
      { label: 'Support', accessor: (r) => r.snapshot?.supportLevels ?? '' },
      { label: 'Resistance', accessor: (r) => r.snapshot?.resistanceLevels ?? '' },
      { label: 'Volume', accessor: (r) => r.snapshot?.volumeAnalysis ?? '' },
      { label: 'RSI', accessor: (r) => r.snapshot?.rsi ?? '' },
      { label: 'MACD', accessor: (r) => r.snapshot?.macd ?? '' },
      { label: 'Entry', accessor: (r) => r.snapshot?.entry ?? '' },
      { label: 'StopLoss', accessor: (r) => r.snapshot?.stopLoss ?? '' },
      { label: 'Target', accessor: (r) => r.snapshot?.target ?? '' },
      { label: 'Quantity', accessor: (r) => r.snapshot?.quantity ?? '' },
      { label: 'RiskReward', accessor: (r) => r.snapshot?.riskReward ?? '' },
      { label: 'Outcome', key: 'outcome' },
      { label: 'Observations', key: 'observations' },
      { label: 'Reasoning', key: 'reasoning' },
      { label: 'LessonsLearned', key: 'lessonsLearned' },
    ];

    const csv = buildCsv(headers, entries);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tradewise-pro-journal.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listJournalEntries,
  createJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
  exportJournalCsv,
};
