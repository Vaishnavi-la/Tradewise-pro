const mongoose = require('mongoose');

function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      errorCode: 'DATABASE_UNAVAILABLE',
      message: 'MongoDB is currently disconnected. Start MongoDB to store and retrieve paper trades and journal entries.',
      timestamp: new Date().toISOString(),
    });
  }
  return next();
}

module.exports = { requireDatabase };
