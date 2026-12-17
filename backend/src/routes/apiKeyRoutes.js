const express = require('express');
const { resolveUserContext } = require('../middleware/authMiddleware');
const { requireDatabase } = require('../middleware/requireDb');
const {
  listApiKeys,
  createApiKey,
  revokeApiKey,
  deleteApiKey,
  verifyApiKey,
} = require('../controllers/apiKeyController');

const router = express.Router();

router.post('/verify', requireDatabase, verifyApiKey);

router.use(resolveUserContext, requireDatabase);
router.get('/', listApiKeys);
router.post('/', createApiKey);
router.patch('/:id/revoke', revokeApiKey);
router.delete('/:id', deleteApiKey);

module.exports = router;
