const mongoose = require('mongoose');
const env = require('./env');

const READY_STATE_LABELS = {
  0: 'DISCONNECTED',
  1: 'CONNECTED',
  2: 'CONNECTING',
  3: 'DISCONNECTING',
};

async function connectDatabase() {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    console.log(`[MongoDB] Connected to database: ${mongoose.connection.name}`);
  });

  mongoose.connection.on('error', (err) => {
    console.error(`[MongoDB] Connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected from database');
  });

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return { connected: true, state: getDatabaseStatus() };
  } catch (error) {
    console.error(`[MongoDB] Initial connection failed: ${error.message}`);
    return { connected: false, error: error.message, state: getDatabaseStatus() };
  }
}

function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || 'UNKNOWN',
    database: readyState === 1 ? mongoose.connection.name : null,
  };
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  getDatabaseStatus,
  disconnectDatabase,
};
