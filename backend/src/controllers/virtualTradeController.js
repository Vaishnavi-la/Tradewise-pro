const mongoose = require('mongoose');
const VirtualTrade = require('../models/VirtualTrade');
const { postCalculation } = require('../services/javaEngineClient');
const { sendSuccess } = require('../utils/apiResponse');

function computeSimulatedPnl(direction, entryPrice, exitPrice, quantity) {
  if (exitPrice === null || exitPrice === undefined) return null;
  const diff = direction === 'SHORT' ? entryPrice - exitPrice : exitPrice - entryPrice;
  return Number((diff * quantity).toFixed(4));
}

function enrichTradeComparison(tradeDoc) {
  const t = typeof tradeDoc.toObject === 'function' ? tradeDoc.toObject() : tradeDoc;
  const isLong = (t.direction || 'LONG') === 'LONG';
  const plannedRiskPerShare = isLong ? t.entryPrice - t.stopLoss : t.stopLoss - t.entryPrice;
  const plannedRewardPerShare = isLong ? t.target - t.entryPrice : t.entryPrice - t.target;
  const plannedRiskTotal = Number((plannedRiskPerShare * t.quantity).toFixed(2));
  const plannedRewardTotal = Number((plannedRewardPerShare * t.quantity).toFixed(2));
  const plannedRR = plannedRiskPerShare > 0
    ? Number((plannedRewardPerShare / plannedRiskPerShare).toFixed(2))
    : null;

  return {
    ...t,
    dataFreshness: 'SIMULATED',
    plannedComparison: {
      plannedRiskTotal,
      plannedRewardTotal,
      plannedRiskRewardRatio: plannedRR,
      actualSimulatedProfitLoss: t.simulatedProfitLoss,
      varianceFromTarget:
        t.simulatedProfitLoss !== null && t.simulatedProfitLoss !== undefined
          ? Number((t.simulatedProfitLoss - plannedRewardTotal).toFixed(2))
          : null,
    },
  };
}

function validateTradePriceOrder(direction, entryPrice, stopLoss, target) {
  const isLong = direction === 'LONG';
  if (isLong && stopLoss >= entryPrice) {
    return 'For a LONG simulated trade, stop-loss must be below entry price.';
  }
  if (isLong && target <= entryPrice) {
    return 'For a LONG simulated trade, target must be above entry price.';
  }
  if (!isLong && stopLoss <= entryPrice) {
    return 'For a SHORT simulated trade, stop-loss must be above entry price.';
  }
  if (!isLong && target >= entryPrice) {
    return 'For a SHORT simulated trade, target must be below entry price.';
  }
  return null;
}

async function listVirtualTrades(req, res, next) {
  try {
    const filter = { userId: req.user.id };
    if (req.query.status && ['OPEN', 'CLOSED', 'CANCELLED'].includes(req.query.status.toUpperCase())) {
      filter.status = req.query.status.toUpperCase();
    }
    if (req.query.symbol) {
      filter.symbol = String(req.query.symbol).trim().toUpperCase();
    }

    const trades = await VirtualTrade.find(filter).sort({ createdAt: -1 }).lean();
    const enriched = trades.map(enrichTradeComparison);

    const closedPnls = trades
      .filter((t) => t.status === 'CLOSED' && t.simulatedProfitLoss !== null && t.simulatedProfitLoss !== undefined)
      .map((t) => t.simulatedProfitLoss);

    let expectancy = null;
    let expectancyNote = null;
    if (closedPnls.length > 0) {
      try {
        const expResp = await postCalculation('/api/internal/calculator/expectancy', {
          tradeProfitLosses: closedPnls,
        });
        expectancy = expResp.data;
      } catch (err) {
        expectancyNote = `Java expectancy service unavailable (${err.message}).`;
      }
    }

    return sendSuccess(res, {
      dataFreshness: 'SIMULATED',
      notice: 'Paper-trading ledger only. No real brokerage orders are ever executed.',
      counts: {
        total: trades.length,
        open: trades.filter((t) => t.status === 'OPEN').length,
        closed: trades.filter((t) => t.status === 'CLOSED').length,
        cancelled: trades.filter((t) => t.status === 'CANCELLED').length,
      },
      expectancy,
      expectancyNote,
      trades: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

async function createVirtualTrade(req, res, next) {
  try {
    const {
      symbol,
      direction = 'LONG',
      entryPrice,
      stopLoss,
      target,
      quantity,
      reasoning = '',
    } = req.body || {};

    const dir = String(direction).toUpperCase();
    if (!['LONG', 'SHORT'].includes(dir)) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DIRECTION',
        message: 'direction must be LONG or SHORT.',
      });
    }

    const entry = Number(entryPrice);
    const stop = Number(stopLoss);
    const tgt = Number(target);
    const qty = Number(quantity);

    if (!symbol || !Number.isFinite(entry) || !Number.isFinite(stop) || !Number.isFinite(tgt) || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Valid symbol, entryPrice, stopLoss, target, and integer quantity (>= 1) are required.',
      });
    }

    const orderErr = validateTradePriceOrder(dir, entry, stop, tgt);
    if (orderErr) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TRADE_LEVELS',
        message: orderErr,
      });
    }

    const trade = await VirtualTrade.create({
      userId: req.user.id,
      symbol: String(symbol).trim().toUpperCase(),
      direction: dir,
      entryPrice: entry,
      stopLoss: stop,
      target: tgt,
      quantity: qty,
      status: 'OPEN',
      reasoning: String(reasoning || '').trim(),
    });

    return sendSuccess(res, enrichTradeComparison(trade), 201);
  } catch (error) {
    if (error.name === 'ValidationError') {
      error.statusCode = 400;
      error.errorCode = 'VALIDATION_ERROR';
    }
    return next(error);
  }
}

async function updateVirtualTrade(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_ID',
        message: 'Invalid virtual trade ID.',
      });
    }

    const trade = await VirtualTrade.findOne({ _id: id, userId: req.user.id });
    if (!trade) {
      return res.status(404).json({
        success: false,
        errorCode: 'TRADE_NOT_FOUND',
        message: 'Simulated trade not found.',
      });
    }

    const { stopLoss, target, exitPrice, status, reasoning } = req.body || {};
    if (stopLoss !== undefined) trade.stopLoss = Number(stopLoss);
    if (target !== undefined) trade.target = Number(target);
    if (reasoning !== undefined) trade.reasoning = String(reasoning).trim();

    const orderErr = validateTradePriceOrder(trade.direction, trade.entryPrice, trade.stopLoss, trade.target);
    if (orderErr) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TRADE_LEVELS',
        message: orderErr,
      });
    }

    if (exitPrice !== undefined && exitPrice !== null && exitPrice !== '') {
      const exitNum = Number(exitPrice);
      if (!Number.isFinite(exitNum) || exitNum <= 0) {
        return res.status(400).json({
          success: false,
          errorCode: 'INVALID_EXIT_PRICE',
          message: 'Exit price must be positive.',
        });
      }
      trade.exitPrice = exitNum;
      trade.status = 'CLOSED';
      trade.simulatedProfitLoss = computeSimulatedPnl(trade.direction, trade.entryPrice, exitNum, trade.quantity);
    } else if (status && ['OPEN', 'CLOSED', 'CANCELLED'].includes(String(status).toUpperCase())) {
      const nextStatus = String(status).toUpperCase();
      if (nextStatus === 'CLOSED' && !trade.exitPrice) {
        return res.status(400).json({
          success: false,
          errorCode: 'MISSING_EXIT_PRICE',
          message: 'Provide exitPrice when closing a simulated trade.',
        });
      }
      trade.status = nextStatus;
      if (nextStatus !== 'CLOSED') {
        trade.exitPrice = null;
        trade.simulatedProfitLoss = null;
      }
    }

    await trade.save();
    return sendSuccess(res, enrichTradeComparison(trade));
  } catch (error) {
    return next(error);
  }
}

async function deleteVirtualTrade(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, errorCode: 'INVALID_ID', message: 'Invalid virtual trade ID.' });
    }
    const deleted = await VirtualTrade.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, errorCode: 'TRADE_NOT_FOUND', message: 'Simulated trade not found.' });
    }
    return sendSuccess(res, { deletedId: id });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listVirtualTrades,
  createVirtualTrade,
  updateVirtualTrade,
  deleteVirtualTrade,
  computeSimulatedPnl,
};
