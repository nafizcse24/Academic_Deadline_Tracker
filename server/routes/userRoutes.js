const express = require('express');
const router = express.Router();
const { protect, requireAdmin, requireSuperAdmin } = require('../middleware/auth');
const {
  getUsers,
  getUser,
  createAdmin,
  updateUser,
  toggleUserActive,
  deleteUser,
} = require('../controllers/userController');

// ─── Super Admin Only: Create new administrators ─────────────────────────────
router.post('/admin', protect, requireSuperAdmin, createAdmin);
router.post('/', protect, requireSuperAdmin, createAdmin);

// ─── Admin + Super Admin Access ──────────────────────────────────────────────
router.get('/', protect, requireAdmin, getUsers);
router.get('/:id', protect, requireAdmin, getUser);
router.put('/:id', protect, requireAdmin, updateUser);
router.patch('/:id/toggle-active', protect, requireAdmin, toggleUserActive);
router.patch('/:id/toggle-status', protect, requireAdmin, toggleUserActive);
router.delete('/:id', protect, requireAdmin, deleteUser);

module.exports = router;
