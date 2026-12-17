const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Watchlist = require('../models/Watchlist');
const StockAnalysis = require('../models/StockAnalysis');
const VirtualTrade = require('../models/VirtualTrade');
const Journal = require('../models/Journal');
const LearningProgress = require('../models/LearningProgress');
const ApiKey = require('../models/ApiKey');
const ProviderConfig = require('../models/ProviderConfig');
const env = require('../config/env');
const { sendSuccess } = require('../utils/apiResponse');

const BCRYPT_ROUNDS = 12;

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function issueJwt(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Name must be at least 2 characters.',
      });
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Please provide a valid email address.',
      });
    }
    const pwdErr = validatePasswordStrength(password);
    if (pwdErr) {
      return res.status(400).json({
        success: false,
        errorCode: 'WEAK_PASSWORD',
        message: pwdErr,
      });
    }

    const existing = await User.findOne({ email: cleanEmail }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        errorCode: 'EMAIL_ALREADY_REGISTERED',
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash,
    });

    await LearningProgress.create({
      userId: user._id,
      completedLessons: [],
      quizScores: [],
    }).catch(() => null);

    const token = issueJwt(user);
    return sendSuccess(
      res,
      {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const token = issueJwt(user);
    return sendSuccess(res, {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'Authenticated user no longer exists.',
      });
    }
    return sendSuccess(res, {
      id: user._id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    });
  } catch (error) {
    return next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Current password is required.',
      });
    }

    const pwdErr = validatePasswordStrength(newPassword);
    if (pwdErr) {
      return res.status(400).json({
        success: false,
        errorCode: 'WEAK_PASSWORD',
        message: pwdErr,
      });
    }

    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'Authenticated user no longer exists.',
      });
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await user.save();

    return sendSuccess(res, {
      updated: true,
      message: 'Your password has been updated securely.',
    });
  } catch (error) {
    return next(error);
  }
}

async function exportAccountData(req, res, next) {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'Authenticated user no longer exists.',
      });
    }

    const [watchlist, analyses, virtualTrades, journalEntries, learningProgress, apiKeys] =
      await Promise.all([
        Watchlist.find({ userId }).lean(),
        StockAnalysis.find({ userId }).lean(),
        VirtualTrade.find({ userId }).lean(),
        Journal.find({ userId }).lean(),
        LearningProgress.findOne({ userId }).lean(),
        ApiKey.find({ userId }).select('-keyHash').lean(),
      ]);

    return sendSuccess(res, {
      exportedAt: new Date().toISOString(),
      platform: 'TradeWise Pro',
      profile: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
      watchlist,
      analyses,
      virtualTrades,
      journalEntries,
      learningProgress: learningProgress || null,
      apiKeys,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteAccount(req, res, next) {
  try {
    const { password } = req.body || {};
    if (typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Please enter your account password to confirm permanent account deletion.',
      });
    }

    const userId = req.user.id;
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        success: false,
        errorCode: 'USER_NOT_FOUND',
        message: 'Account not found.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Password confirmation failed. Account was not deleted.',
      });
    }

    // Cascade-delete all personal workspace records (Apple Guideline 5.1.1(v) & Google Play Data Deletion)
    await Promise.all([
      Watchlist.deleteMany({ userId }),
      StockAnalysis.deleteMany({ userId }),
      VirtualTrade.deleteMany({ userId }),
      Journal.deleteMany({ userId }),
      LearningProgress.deleteMany({ userId }),
      ApiKey.deleteMany({ userId }),
      ProviderConfig.deleteMany({ scopeKey: String(userId) }),
    ]);

    await User.deleteOne({ _id: userId });

    return sendSuccess(res, {
      deleted: true,
      message: 'Your account and all associated TradeWise Pro data have been permanently deleted.',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  me,
  changePassword,
  exportAccountData,
  deleteAccount,
  validatePasswordStrength,
  issueJwt,
};
