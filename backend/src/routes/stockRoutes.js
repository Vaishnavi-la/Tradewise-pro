const express = require('express');
const {
  providerStatus,
  directoryStats,
  syncDirectory,
  search,
  quote,
  history,
} = require('../controllers/stockController');

const router = express.Router();

router.get('/providers/status', providerStatus);
router.get('/directory/stats', directoryStats);
router.post('/directory/sync', syncDirectory);
router.get('/search', search);
router.get('/:symbol/quote', quote);
router.get('/:symbol/history', history);

module.exports = router;
