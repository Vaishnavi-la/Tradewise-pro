const axios = require('axios');
const env = require('../config/env');

const javaClient = axios.create({
  baseURL: env.javaEngineUrl,
  timeout: env.javaEngineTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/**
 * Queries the internal Java Spring Boot calculation microservice health endpoint.
 * Never exposes internal service URLs or credentials to the frontend.
 */
async function checkJavaEngineHealth() {
  const startedAt = Date.now();
  try {
    const response = await javaClient.get('/api/internal/health');
    const latencyMs = Date.now() - startedAt;
    const payload = response.data && response.data.data ? response.data.data : null;

    return {
      status: payload && payload.status === 'UP' ? 'UP' : 'DEGRADED',
      service: payload ? payload.service : 'tradewise-java-calculation-engine',
      version: payload ? payload.version : null,
      phase: payload ? payload.phase : null,
      plannedModuleCount: payload && Array.isArray(payload.plannedModules)
        ? payload.plannedModules.length
        : 0,
      latencyMs,
    };
  } catch (error) {
    return {
      status: 'UNREACHABLE',
      service: 'tradewise-java-calculation-engine',
      latencyMs: Date.now() - startedAt,
      error: error.code || error.message || 'Connection failed',
    };
  }
}

/**
 * Generic internal POST helper to delegate mathematical calculations to the Java engine.
 * Used across Phases 2-6 so Express never duplicates mathematical logic.
 */
async function postCalculation(internalPath, payload) {
  try {
    const response = await javaClient.post(internalPath, payload);
    return response.data;
  } catch (error) {
    if (error.response && error.response.data) {
      const err = new Error(error.response.data.message || 'Java calculation engine rejected the request');
      err.statusCode = error.response.status || 400;
      err.errorCode = error.response.data.errorCode || 'CALCULATION_ERROR';
      err.details = error.response.data.fieldErrors || null;
      throw err;
    }
    const err = new Error('Calculation engine is currently unavailable');
    err.statusCode = 503;
    err.errorCode = 'JAVA_ENGINE_UNAVAILABLE';
    throw err;
  }
}

module.exports = {
  checkJavaEngineHealth,
  postCalculation,
};
