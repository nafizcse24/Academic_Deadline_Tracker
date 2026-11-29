const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  getTasks,
  getTask,
  getTaskCreators,
  createTask,
  updateTask,
  deleteTask,
  duplicateTask,
} = require('../controllers/taskController');
const {
  getTaskProgress,
  updateTaskProgress,
} = require('../controllers/progressController');

// ─── Student + Admin ──────────────────────────────────────────────────────────
router.get('/', protect, getTasks);
router.get('/creators', protect, requireAdmin, getTaskCreators);
router.get('/:id', protect, getTask);

// ─── Student Personal Progress Tracking (Students only update their own) ───────
router.get('/:id/progress', protect, getTaskProgress);
router.put('/:id/progress', protect, updateTaskProgress);
router.patch('/:id/progress', protect, updateTaskProgress);

// ─── Admin Only ───────────────────────────────────────────────────────────────
router.post('/', protect, requireAdmin, createTask);
router.post('/:id/duplicate', protect, requireAdmin, duplicateTask);
router.put('/:id', protect, requireAdmin, updateTask);
router.delete('/:id', protect, requireAdmin, deleteTask);

module.exports = router;
