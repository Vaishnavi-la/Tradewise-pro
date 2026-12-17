const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { requestLogger } = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

function buildAllowedOrigins(configuredOrigin) {
  const nativeMobileOrigins = [
    'capacitor://localhost',
    'ionic://localhost',
    'https://localhost',
    'http://localhost',
    'http://localhost:5173',
  ];

  const configuredList = Array.isArray(configuredOrigin)
    ? configuredOrigin
    : String(configuredOrigin || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

  return new Set([...configuredList, ...nativeMobileOrigins]);
}

function createApp() {
  const app = express();
  const allowedOrigins = buildAllowedOrigins(env.corsOrigin);

  // Required behind cloud reverse proxies (Render, Railway, Cloudflare, AWS ALB, Nginx)
  // so express-rate-limit and request logs read real client IPs from X-Forwarded-For
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server requests, curl, and native mobile webviews without Origin header
        if (!origin || allowedOrigins.has('*') || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not permitted by CORS policy.`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(requestLogger);
  app.use('/api', apiRateLimiter);

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
