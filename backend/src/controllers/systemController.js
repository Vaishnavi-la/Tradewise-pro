const { getDatabaseStatus } = require('../config/database');
const env = require('../config/env');
const { checkJavaEngineHealth } = require('../services/javaEngineClient');
const { getProviderStatus } = require('../services/marketData/marketDataService');
const { sendSuccess } = require('../utils/apiResponse');

async function getHealth(req, res) {
  const dbStatus = getDatabaseStatus();
  const javaHealth = await checkJavaEngineHealth();
  const providerStatus = getProviderStatus();

  const overallStatus =
    dbStatus.status === 'CONNECTED' && javaHealth.status === 'UP'
      ? 'HEALTHY'
      : 'DEGRADED';

  return sendSuccess(res, {
    service: 'tradewise-pro-backend',
    version: '1.0.0',
    phase: 'Phase 9 — Complete Platform Ready',
    status: overallStatus,
    uptimeSeconds: Math.floor(process.uptime()),
    components: {
      api: { status: 'UP', environment: env.nodeEnv },
      mongodb: dbStatus,
      javaCalculationEngine: javaHealth,
      marketDataProvider: {
        provider: providerStatus.providerName || providerStatus.providerId,
        status: providerStatus.configured ? 'UP' : 'NOT_CONFIGURED',
        supportedTimeframes: providerStatus.supportedTimeframes,
      },
    },
    disclaimer:
      'TradeWise Pro is an educational analysis and paper-trading platform. It never executes real trades or guarantees profits.',
  });
}

function getArchitecture(req, res) {
  return sendSuccess(res, {
    name: 'TradeWise Pro',
    currentPhase: 1,
    architecture: {
      frontend: 'React + Vite + React Router + Axios + TradingView Lightweight Charts + Recharts',
      backend: 'Node.js + Express.js + Mongoose ODM + JWT Authentication',
      calculationService: 'Java 21 + Spring Boot + Bean Validation + JUnit 5 (REST internal service)',
      database: 'MongoDB',
    },
    dataFreshnessPolicy: [
      { label: 'LIVE', description: 'Real-time authorised feed with current exchange timestamp.' },
      { label: 'DELAYED', description: 'Exchange-delayed quote explicitly tagged with delay window.' },
      { label: 'HISTORICAL', description: 'End-of-day or past OHLCV candles retrieved from historical endpoints.' },
      { label: 'SIMULATED', description: 'Paper-trading positions and educational calculator scenarios only.' },
    ],
  });
}

module.exports = {
  getHealth,
  getArchitecture,
};
