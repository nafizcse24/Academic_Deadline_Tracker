const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  logout,
  createAdminUser,
} = require('../controllers/authController');
const { protect, requireSuperAdmin } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');

// Public endpoints with brute force & spam protection
router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);

// Private endpoints (requires valid JWT token)
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

// Super-Admin only server-side endpoint (consistent with /api/users/admin)
router.post('/admin', protect, requireSuperAdmin, createAdminUser);

module.exports = router;
