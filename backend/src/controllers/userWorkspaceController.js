const Watchlist = require('../models/Watchlist');
const LearningProgress = require('../models/LearningProgress');
const StockAnalysis = require('../models/StockAnalysis');
const { sendSuccess } = require('../utils/apiResponse');

async function getWatchlist(req, res, next) {
  try {
    const items = await Watchlist.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { count: items.length, items });
  } catch (error) {
    return next(error);
  }
}

async function addToWatchlist(req, res, next) {
  try {
    const { symbol, companyName, exchange } = req.body || {};
    if (!symbol || !companyName || !exchange) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'symbol, companyName, and exchange are required.',
      });
    }
    const item = await Watchlist.findOneAndUpdate(
      {
        userId: req.user.id,
        symbol: String(symbol).trim().toUpperCase(),
        exchange: String(exchange).trim().toUpperCase(),
      },
      {
        companyName: String(companyName).trim(),
      },
      { upsert: true, new: true, runValidators: true }
    );
    return sendSuccess(res, item, 201);
  } catch (error) {
    return next(error);
  }
}

async function removeFromWatchlist(req, res, next) {
  try {
    const symbol = String(req.params.symbol || '').trim().toUpperCase();
    await Watchlist.deleteMany({ userId: req.user.id, symbol });
    return sendSuccess(res, { removedSymbol: symbol });
  } catch (error) {
    return next(error);
  }
}

async function getLearningProgress(req, res, next) {
  try {
    let progress = await LearningProgress.findOne({ userId: req.user.id }).lean();
    if (!progress) {
      progress = { userId: req.user.id, completedLessons: [], quizScores: [] };
    }
    return sendSuccess(res, progress);
  } catch (error) {
    return next(error);
  }
}

async function updateLearningProgress(req, res, next) {
  try {
    const { lessonId, completed = true, quizScore } = req.body || {};
    let progress = await LearningProgress.findOne({ userId: req.user.id });
    if (!progress) {
      progress = new LearningProgress({ userId: req.user.id, completedLessons: [], quizScores: [] });
    }

    if (lessonId) {
      const idStr = String(lessonId).trim();
      if (completed && !progress.completedLessons.includes(idStr)) {
        progress.completedLessons.push(idStr);
      } else if (!completed) {
        progress.completedLessons = progress.completedLessons.filter((l) => l !== idStr);
      }
    }

    if (quizScore && quizScore.quizId) {
      progress.quizScores.push({
        quizId: String(quizScore.quizId),
        score: Number(quizScore.score || 0),
        maxScore: Number(quizScore.maxScore || 1),
      });
    }

    await progress.save();
    return sendSuccess(res, progress);
  } catch (error) {
    return next(error);
  }
}

async function listSavedAnalyses(req, res, next) {
  try {
    const analyses = await StockAnalysis.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();
    return sendSuccess(res, { count: analyses.length, analyses });
  } catch (error) {
    return next(error);
  }
}

async function saveAnalysisSnapshot(req, res, next) {
  try {
    const { symbol, timeframe, indicatorValues, supportZones, resistanceZones, analysisNotes } = req.body || {};
    if (!symbol || !timeframe) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'symbol and timeframe are required.',
      });
    }
    const created = await StockAnalysis.create({
      userId: req.user.id,
      symbol: String(symbol).trim().toUpperCase(),
      timeframe,
      indicatorValues: indicatorValues || {},
      supportZones: Array.isArray(supportZones) ? supportZones : [],
      resistanceZones: Array.isArray(resistanceZones) ? resistanceZones : [],
      analysisNotes: String(analysisNotes || '').trim(),
    });
    return sendSuccess(res, created, 201);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  getLearningProgress,
  updateLearningProgress,
  listSavedAnalyses,
  saveAnalysisSnapshot,
};
