const express = require('express');
const { resolveUserContext } = require('../middleware/authMiddleware');
const { requireDatabase } = require('../middleware/requireDb');
const {
  getMarketDataSettings,
  saveMarketDataSettings,
  testMarketDataSettings,
  clearMarketDataSettings,
} = require('../controllers/apiKeyController');

const router = express.Router();

router.use(resolveUserContext);

router.get('/market-data', getMarketDataSettings);
router.post('/market-data', requireDatabase, saveMarketDataSettings);
router.post('/market-data/test', testMarketDataSettings);
router.delete('/market-data', requireDatabase, clearMarketDataSettings);

module.exports = router;
