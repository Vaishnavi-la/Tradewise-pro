const express = require('express');
const { createJavaProxyHandler } = require('../controllers/calculationProxyController');

const router = express.Router();

// All mathematical indicator and S/R calculations delegate exclusively to the Java Spring Boot microservice
router.post('/ema', createJavaProxyHandler('/api/internal/analysis/ema'));
router.post('/sma', createJavaProxyHandler('/api/internal/analysis/sma'));
router.post('/rsi', createJavaProxyHandler('/api/internal/analysis/rsi'));
router.post('/macd', createJavaProxyHandler('/api/internal/analysis/macd'));
router.post('/bollinger', createJavaProxyHandler('/api/internal/analysis/bollinger'));
router.post('/atr', createJavaProxyHandler('/api/internal/analysis/atr'));
router.post('/volume', createJavaProxyHandler('/api/internal/analysis/volume'));
router.post('/stochastic', createJavaProxyHandler('/api/internal/analysis/stochastic'));
router.post('/vwap', createJavaProxyHandler('/api/internal/analysis/vwap'));
router.post('/adx', createJavaProxyHandler('/api/internal/analysis/adx'));
router.post('/candlesticks', createJavaProxyHandler('/api/internal/analysis/candlesticks'));
router.post('/support-resistance', createJavaProxyHandler('/api/internal/analysis/support-resistance'));
router.post('/pivot-points', createJavaProxyHandler('/api/internal/analysis/pivot-points'));

module.exports = router;
