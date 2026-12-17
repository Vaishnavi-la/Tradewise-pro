import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const TOKEN_STORAGE_KEY = 'tradewise_auth_token';

apiClient.interceptors.request.use((config) => {
  try {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // ignore storage errors in non-browser environments
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.errorCode;
    if (status === 401 && (code === 'INVALID_TOKEN' || code === 'TOKEN_EXPIRED')) {
      try {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent('tradewise:auth-expired'));
      } catch {
        // ignore in non-browser environments
      }
    }
    return Promise.reject(error);
  }
);

export async function fetchSystemHealth() {
  const response = await apiClient.get('/health');
  return response.data;
}

export async function fetchSystemArchitecture() {
  const response = await apiClient.get('/system/architecture');
  return response.data;
}

export async function fetchMarketProviderStatus() {
  const response = await apiClient.get('/stocks/providers/status');
  return response.data;
}

export async function fetchDirectoryStats() {
  const response = await apiClient.get('/stocks/directory/stats');
  return response.data;
}

export async function syncExchangeDirectory(exchange) {
  const response = await apiClient.post('/stocks/directory/sync', { exchange });
  return response.data;
}

export async function searchStocks(q = '', exchange = '') {
  const response = await apiClient.get('/stocks/search', {
    params: { q, exchange: exchange === 'ALL' ? '' : exchange },
  });
  return response.data;
}

export async function fetchStockQuote(symbol, exchange = '') {
  const response = await apiClient.get(`/stocks/${encodeURIComponent(symbol)}/quote`, {
    params: exchange ? { exchange } : {},
  });
  return response.data;
}

export async function fetchStockHistory(symbol, timeframe = '1d', exchange = '', limit = 200) {
  const response = await apiClient.get(`/stocks/${encodeURIComponent(symbol)}/history`, {
    params: {
      timeframe,
      limit,
      ...(exchange ? { exchange } : {}),
    },
  });
  return response.data;
}

// Phase 2 Java Calculation Engine endpoints via Express proxy
export async function analyzeCandlesticks(candles) {
  const response = await apiClient.post('/analysis/candlesticks', { candles });
  return response.data;
}

export async function analyzeEma(candles, periods = [20, 50]) {
  const response = await apiClient.post('/analysis/ema', { candles, periods });
  return response.data;
}

export async function analyzeSingleEma(candles, period = 20) {
  const response = await apiClient.post('/analysis/ema', { candles, period });
  return response.data;
}

export async function analyzeSma(candles, period = 20) {
  const response = await apiClient.post('/analysis/sma', { candles, period });
  return response.data;
}

export async function analyzeVolume(
  candles,
  lookbackPeriod = 20,
  includeVolumeProfile = false,
  spikeThreshold = 1.5
) {
  const response = await apiClient.post('/analysis/volume', {
    candles,
    lookbackPeriod,
    spikeThreshold,
    includeVolumeProfile,
  });
  return response.data;
}

export async function analyzeSupportResistance(candles, swingLookback = 3, clusterTolerancePercent = 0.75) {
  const response = await apiClient.post('/analysis/support-resistance', {
    candles,
    swingLookback,
    clusterTolerancePercent,
  });
  return response.data;
}

export async function analyzePivotPoints(previousHigh, previousLow, previousClose) {
  const response = await apiClient.post('/analysis/pivot-points', {
    previousHigh,
    previousLow,
    previousClose,
  });
  return response.data;
}

export async function analyzeRsi(candles, period = 14) {
  const response = await apiClient.post('/analysis/rsi', { candles, period });
  return response.data;
}

export async function analyzeMacd(candles, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const response = await apiClient.post('/analysis/macd', {
    candles,
    fastPeriod,
    slowPeriod,
    signalPeriod,
  });
  return response.data;
}

export async function analyzeBollinger(candles, period = 20, stdDevMultiplier = 2) {
  const response = await apiClient.post('/analysis/bollinger', {
    candles,
    period,
    stdDevMultiplier,
  });
  return response.data;
}

export async function analyzeAtr(candles, period = 14) {
  const response = await apiClient.post('/analysis/atr', { candles, period });
  return response.data;
}

export async function analyzeStochastic(candles, kPeriod = 14, dPeriod = 3) {
  const response = await apiClient.post('/analysis/stochastic', { candles, kPeriod, dPeriod });
  return response.data;
}

export async function analyzeVwap(candles) {
  const response = await apiClient.post('/analysis/vwap', { candles });
  return response.data;
}

export async function analyzeAdx(candles, period = 14) {
  const response = await apiClient.post('/analysis/adx', { candles, period });
  return response.data;
}

// Phase 6 Trade Planning & Risk Calculators (Java Spring Boot via Express proxy)
export async function calcEntry(payload) {
  const response = await apiClient.post('/calculator/entry', payload);
  return response.data;
}

export async function calcStopLoss(payload) {
  const response = await apiClient.post('/calculator/stop-loss', payload);
  return response.data;
}

export async function calcTarget(payload) {
  const response = await apiClient.post('/calculator/target', payload);
  return response.data;
}

export async function calcPositionSize(payload) {
  const response = await apiClient.post('/calculator/position-size', payload);
  return response.data;
}

export async function calcRiskReward(payload) {
  const response = await apiClient.post('/calculator/risk-reward', payload);
  return response.data;
}

export async function calcGap(payload) {
  const response = await apiClient.post('/calculator/gap', payload);
  return response.data;
}

export async function calcSlippage(payload) {
  const response = await apiClient.post('/calculator/slippage', payload);
  return response.data;
}

export async function calcTradingCost(payload) {
  const response = await apiClient.post('/calculator/trading-cost', payload);
  return response.data;
}

export async function calcExpectancy(payload) {
  const response = await apiClient.post('/calculator/expectancy', payload);
  return response.data;
}

// Phase 7 Company Fundamentals & Complete 18-Section Analysis Report
export async function fetchCompanyFundamentals(symbol, exchange = '') {
  const response = await apiClient.get(`/company/${encodeURIComponent(symbol)}/fundamentals`, {
    params: exchange ? { exchange } : {},
  });
  return response.data;
}

export async function fetchCompleteAnalysisReport(symbol, params = {}) {
  const response = await apiClient.get(`/company/${encodeURIComponent(symbol)}/report`, {
    params,
  });
  return response.data;
}

// Phase 8 Virtual Paper Trading & Trading Journal
export async function fetchVirtualTrades(params = {}) {
  const response = await apiClient.get('/virtual-trades', { params });
  return response.data;
}

export async function createVirtualTrade(payload) {
  const response = await apiClient.post('/virtual-trades', payload);
  return response.data;
}

export async function updateVirtualTrade(id, payload) {
  const response = await apiClient.patch(`/virtual-trades/${encodeURIComponent(id)}`, payload);
  return response.data;
}

export async function deleteVirtualTrade(id) {
  const response = await apiClient.delete(`/virtual-trades/${encodeURIComponent(id)}`);
  return response.data;
}

export async function fetchJournalEntries(params = {}) {
  const response = await apiClient.get('/journal', { params });
  return response.data;
}

export async function createJournalEntry(payload) {
  const response = await apiClient.post('/journal', payload);
  return response.data;
}

export async function updateJournalEntry(id, payload) {
  const response = await apiClient.patch(`/journal/${encodeURIComponent(id)}`, payload);
  return response.data;
}

export async function deleteJournalEntry(id) {
  const response = await apiClient.delete(`/journal/${encodeURIComponent(id)}`);
  return response.data;
}

export async function downloadJournalCsv(params = {}) {
  const response = await apiClient.get('/journal/export/csv', {
    params,
    responseType: 'blob',
  });
  return response.data;
}

// Phase 9 JWT Authentication & User Workspace
export async function registerUser(payload) {
  const response = await apiClient.post('/auth/register', payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await apiClient.post('/auth/login', payload);
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response.data;
}

export async function changeUserPassword(payload) {
  const response = await apiClient.patch('/auth/password', payload);
  return response.data;
}

export async function exportUserAccountData() {
  const response = await apiClient.get('/auth/export');
  return response.data;
}

export async function deleteUserAccount(password) {
  const response = await apiClient.delete('/auth/account', { data: { password } });
  return response.data;
}

export async function fetchLearningProgress() {
  const response = await apiClient.get('/user/learning-progress');
  return response.data;
}

export async function saveLearningProgress(payload) {
  const response = await apiClient.post('/user/learning-progress', payload);
  return response.data;
}

// In-App Market Data Provider Settings (BYOK) & TradeWise Pro Client API Keys
export async function fetchMarketDataSettings() {
  const response = await apiClient.get('/settings/market-data');
  return response.data;
}

export async function saveMarketDataSettings(payload) {
  const response = await apiClient.post('/settings/market-data', payload);
  return response.data;
}

export async function testMarketDataSettings(payload = {}) {
  const response = await apiClient.post('/settings/market-data/test', payload);
  return response.data;
}

export async function clearMarketDataSettings() {
  const response = await apiClient.delete('/settings/market-data');
  return response.data;
}

export async function fetchApiKeys() {
  const response = await apiClient.get('/api-keys');
  return response.data;
}

export async function createApiKey(payload) {
  const response = await apiClient.post('/api-keys', payload);
  return response.data;
}

export async function revokeApiKey(id) {
  const response = await apiClient.patch(`/api-keys/${encodeURIComponent(id)}/revoke`);
  return response.data;
}

export async function deleteApiKey(id) {
  const response = await apiClient.delete(`/api-keys/${encodeURIComponent(id)}`);
  return response.data;
}

export async function verifyApiKey(apiKey) {
  const response = await apiClient.post('/api-keys/verify', { apiKey });
  return response.data;
}
