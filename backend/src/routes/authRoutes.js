const express = require('express');
const { authRateLimiter } = require('../middleware/rateLimiter');
const { requireDatabase } = require('../middleware/requireDb');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  register,
  login,
  me,
  changePassword,
  exportAccountData,
  deleteAccount,
} = require('../controllers/authController');

const router = express.Router();

router.post('/register', authRateLimiter, requireDatabase, register);
router.post('/login', authRateLimiter, requireDatabase, login);
router.get('/me', requireAuth, requireDatabase, me);
router.patch('/password', authRateLimiter, requireAuth, requireDatabase, changePassword);
router.get('/export', requireAuth, requireDatabase, exportAccountData);
router.delete('/account', authRateLimiter, requireAuth, requireDatabase, deleteAccount);

module.exports = router;
