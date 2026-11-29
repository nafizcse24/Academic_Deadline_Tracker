const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  getCourses,
  getCourse,
  createCourse,
  updateCourse,
  toggleCourseActive,
  deleteCourse,
} = require('../controllers/courseController');

// ─── Student + Admin (Students only view active courses) ─────────────────────
router.get('/', protect, getCourses);
router.get('/:id', protect, getCourse);

// ─── Admin Only ───────────────────────────────────────────────────────────────
router.post('/', protect, requireAdmin, createCourse);
router.put('/:id', protect, requireAdmin, updateCourse);
router.patch('/:id/toggle-active', protect, requireAdmin, toggleCourseActive);
router.delete('/:id', protect, requireAdmin, deleteCourse);

module.exports = router;
