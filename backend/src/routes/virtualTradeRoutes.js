const express = require('express');
const { requireDatabase } = require('../middleware/requireDb');
const { resolveUserContext } = require('../middleware/authMiddleware');
const {
  listVirtualTrades,
  createVirtualTrade,
  updateVirtualTrade,
  deleteVirtualTrade,
} = require('../controllers/virtualTradeController');

const router = express.Router();

router.use(resolveUserContext, requireDatabase);

router.get('/', listVirtualTrades);
router.post('/', createVirtualTrade);
router.patch('/:id', updateVirtualTrade);
router.delete('/:id', deleteVirtualTrade);

module.exports = router;
