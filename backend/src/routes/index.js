const express = require('express');
const systemRoutes = require('./systemRoutes');
const authRoutes = require('./authRoutes');
const userWorkspaceRoutes = require('./userWorkspaceRoutes');
const stockRoutes = require('./stockRoutes');
const analysisRoutes = require('./analysisRoutes');
const calculatorRoutes = require('./calculatorRoutes');
const companyRoutes = require('./companyRoutes');
const virtualTradeRoutes = require('./virtualTradeRoutes');
const journalRoutes = require('./journalRoutes');
const apiKeyRoutes = require('./apiKeyRoutes');
const settingsRoutes = require('./settingsRoutes');

const router = express.Router();

// All Phase 1–9 active API routes
router.use('/', systemRoutes);
router.use('/auth', authRoutes);
router.use('/user', userWorkspaceRoutes);
router.use('/stocks', stockRoutes);
router.use('/analysis', analysisRoutes);
router.use('/calculator', calculatorRoutes);
router.use('/company', companyRoutes);
router.use('/virtual-trades', virtualTradeRoutes);
router.use('/journal', journalRoutes);
router.use('/api-keys', apiKeyRoutes);
router.use('/settings', settingsRoutes);

module.exports = router;
