const express = require('express');
const router = express.Router();
const { getDashboardStats } = require('../controllers/adminStatsController');
const { protect, requireAdmin } = require('../middleware/auth');

// All statistics endpoints are strictly protected for administrators and super admins
router.use(protect);
router.use(requireAdmin);

// @route   GET /api/admin/stats
// @desc    Get comprehensive aggregated admin dashboard statistics
// @access  Admin, Super Admin
router.get('/', getDashboardStats);
router.get('/dashboard', getDashboardStats);

module.exports = router;
