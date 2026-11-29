const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  getAdminAnalytics,
  getStudentAnalytics,
} = require('../controllers/analyticsController');

// ─── GET /api/analytics/admin (Admin Only) ───────────────────────────────────
// System-wide statistics via MongoDB aggregation pipelines
router.get('/admin', protect, requireAdmin, getAdminAnalytics);

// ─── GET /api/analytics/student (Private Student Personal Analytics) ─────────
// Strictly isolated to the authenticated student's own records (req.user._id)
router.get('/student', protect, getStudentAnalytics);

module.exports = router;
