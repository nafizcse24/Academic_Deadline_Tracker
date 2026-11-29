const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const { getLogs, getLogStats, getLog } = require('../controllers/adminLogController');

// ─── Admin Only — every route strictly enforces protect → requireAdmin ─────────
// Students are blocked immediately with 403 Forbidden
router.get('/', protect, requireAdmin, getLogs);
router.get('/stats/summary', protect, requireAdmin, getLogStats);
router.get('/:id', protect, requireAdmin, getLog);

module.exports = router;
