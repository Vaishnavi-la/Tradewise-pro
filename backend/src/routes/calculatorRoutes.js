const express = require('express');
const { createJavaProxyHandler } = require('../controllers/calculationProxyController');

const router = express.Router();

// All trade risk, sizing, gap, slippage, and expectancy math delegates exclusively to Java
router.post('/entry', createJavaProxyHandler('/api/internal/calculator/entry'));
router.post('/stop-loss', createJavaProxyHandler('/api/internal/calculator/stop-loss'));
router.post('/target', createJavaProxyHandler('/api/internal/calculator/target'));
router.post('/position-size', createJavaProxyHandler('/api/internal/calculator/position-size'));
router.post('/risk-reward', createJavaProxyHandler('/api/internal/calculator/risk-reward'));
router.post('/gap', createJavaProxyHandler('/api/internal/calculator/gap'));
router.post('/slippage', createJavaProxyHandler('/api/internal/calculator/slippage'));
router.post('/expectancy', createJavaProxyHandler('/api/internal/calculator/expectancy'));
router.post('/trading-cost', createJavaProxyHandler('/api/internal/calculator/trading-cost'));

module.exports = router;
