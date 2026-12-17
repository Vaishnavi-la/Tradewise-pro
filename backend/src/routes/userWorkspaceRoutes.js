const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireDatabase } = require('../middleware/requireDb');
const {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  getLearningProgress,
  updateLearningProgress,
  listSavedAnalyses,
  saveAnalysisSnapshot,
} = require('../controllers/userWorkspaceController');

const router = express.Router();

router.use(requireAuth, requireDatabase);

router.get('/watchlist', getWatchlist);
router.post('/watchlist', addToWatchlist);
router.delete('/watchlist/:symbol', removeFromWatchlist);

router.get('/learning-progress', getLearningProgress);
router.post('/learning-progress', updateLearningProgress);

router.get('/analyses', listSavedAnalyses);
router.post('/analyses', saveAnalysisSnapshot);

module.exports = router;
