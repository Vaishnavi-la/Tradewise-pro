const express = require('express');
const { fundamentals, report } = require('../controllers/companyController');

const router = express.Router();

router.get('/:symbol/fundamentals', fundamentals);
router.get('/:symbol/report', report);

module.exports = router;
