const express = require('express');
const { requireDatabase } = require('../middleware/requireDb');
const { resolveUserContext } = require('../middleware/authMiddleware');
const {
  listJournalEntries,
  createJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
  exportJournalCsv,
} = require('../controllers/journalController');

const router = express.Router();

router.use(resolveUserContext, requireDatabase);

router.get('/', listJournalEntries);
router.get('/export/csv', exportJournalCsv);
router.post('/', createJournalEntry);
router.patch('/:id', updateJournalEntry);
router.delete('/:id', deleteJournalEntry);

module.exports = router;
