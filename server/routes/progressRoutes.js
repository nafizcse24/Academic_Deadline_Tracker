const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  updateTaskProgress,
  getTaskProgress,
  getMyProgressSummary,
} = require('../controllers/progressController');

// All personal progress routes require authentication
router.use(protect);

// GET /api/progress - Summary of all task progress for the student
router.get('/', getMyProgressSummary);

// GET /api/progress/:taskId - Get progress for specific task
router.get('/:taskId', getTaskProgress);

// PUT /api/progress/:taskId - Update personal progress for specific task
router.put('/:taskId', updateTaskProgress);
router.patch('/:taskId', updateTaskProgress);

module.exports = router;
