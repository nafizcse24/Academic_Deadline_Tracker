const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  getQuestionsByTask,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
} = require('../controllers/questionController');

// ─── Student + Admin ──────────────────────────────────────────────────────────
// GET questions for a specific task
router.get('/task/:taskId', protect, getQuestionsByTask);
// GET a single question
router.get('/:id', protect, getQuestion);

// ─── Admin Only ───────────────────────────────────────────────────────────────
router.post('/', protect, requireAdmin, createQuestion);
router.put('/task/:taskId/reorder', protect, requireAdmin, reorderQuestions);
router.put('/:id', protect, requireAdmin, updateQuestion);
router.delete('/:id', protect, requireAdmin, deleteQuestion);

module.exports = router;
