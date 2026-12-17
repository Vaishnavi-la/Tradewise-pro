const createApp = require('./app');
const env = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { hydrateRuntimeProviderFromDb } = require('./services/marketData/runtimeConfigService');

async function startServer() {
  if (env.nodeEnv === 'production' && env.jwtSecret.includes('dev_only')) {
    console.error('[Security] Refusing to start in production with default development JWT_SECRET.');
    process.exit(1);
  }

  const app = createApp();

  // Attempt MongoDB connection on startup without crashing health diagnostics if MongoDB is offline
  const dbConn = await connectDatabase();
  if (dbConn.connected) {
    await hydrateRuntimeProviderFromDb();
  }

  const server = app.listen(env.port, () => {
    console.log(`[TradeWise Pro API] Listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const gracefulShutdown = async (signal) => {
    console.log(`[TradeWise Pro API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer();
