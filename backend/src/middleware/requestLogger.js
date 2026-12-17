const morgan = require('morgan');
const env = require('../config/env');

const requestLogger = env.nodeEnv === 'test'
  ? (req, res, next) => next()
  : morgan(':method :url :status :res[content-length] - :response-time ms');

module.exports = { requestLogger };
