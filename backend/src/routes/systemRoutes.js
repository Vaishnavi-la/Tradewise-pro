const express = require('express');
const { getHealth, getArchitecture } = require('../controllers/systemController');

const router = express.Router();

router.get('/health', getHealth);
router.get('/system/architecture', getArchitecture);

module.exports = router;
