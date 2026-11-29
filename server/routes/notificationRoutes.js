const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  createNotification,
  toggleNotificationStatus,
  deleteNotification,
} = require('../controllers/notificationController');

// ─── Authenticated Users (Students & Admins) ─────────────────────────────────
router.get('/', protect, getNotifications);
router.get('/unread-count', protect, getUnreadCount);
router.patch('/mark-all-read', protect, markAllAsRead);
router.patch('/:id/read', protect, markAsRead);

// ─── Admin Only ───────────────────────────────────────────────────────────────
router.post('/', protect, requireAdmin, createNotification);
router.patch('/:id/toggle', protect, requireAdmin, toggleNotificationStatus);
router.delete('/:id', protect, requireAdmin, deleteNotification);

module.exports = router;

