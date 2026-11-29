const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const AcademicTask = require('../models/AcademicTask');
const Course = require('../models/Course');
const AdminActivityLog = require('../models/AdminActivityLog');
const { logAdminAction } = require('../utils/activityLogger');
const { escapeRegex } = require('../utils/sanitize');

// Canonical notification types with metadata
const VALID_TYPES = [
  'new_assignment',
  'deadline_changed',
  'exam_announcement',
  'class_notice',
  'system_announcement',
  // Legacy
  'task_created',
  'task_updated',
  'deadline_reminder',
  'announcement',
  'system',
];

// Helper: Log admin activity safely
const logAdminActivity = async (req, action, entityId, details = {}, description = '') => {
  try {
    await logAdminAction({
      adminId: req.user._id,
      action,
      targetType: 'Announcement',
      targetId: entityId,
      description: description || details.title || `Announcement action: ${action}`,
      details,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  } catch (err) {
    // Activity log failure should not crash main transaction
  }
};

// ─── GET /api/notifications  (student: targeted & published | admin: full management)
const getNotifications = async (req, res) => {
  try {
    const now = new Date();
    const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';

    if (isAdmin) {
      // Admin filter builder
      const filter = {};

      if (req.query.type && req.query.type !== 'all') {
        filter.type = req.query.type;
      }

      if (req.query.status && req.query.status !== 'all') {
        if (req.query.status === 'active') {
          filter.isActive = true;
          filter.$or = [{ scheduledFor: null }, { scheduledFor: { $lte: now } }];
        } else if (req.query.status === 'disabled') {
          filter.isActive = false;
        } else if (req.query.status === 'scheduled') {
          filter.isActive = true;
          filter.scheduledFor = { $gt: now };
        }
      }

      if (req.query.target && req.query.target !== 'all') {
        filter.targetType = req.query.target;
      }

      if (req.query.search && req.query.search.trim()) {
        const queryRegex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
        filter.$or = [{ title: queryRegex }, { message: queryRegex }];
      }

      const notifications = await Notification.find(filter)
        .populate('recipients', 'name email username universityRoll')
        .populate('recipient', 'name email username universityRoll')
        .populate('createdBy', 'name email username role')
        .populate('relatedTask', 'title type deadline')
        .populate('relatedCourse', 'courseCode courseName code title')
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();

      // Decorate with status helpers for admin
      const decorated = notifications.map((n) => {
        const isScheduled = n.scheduledFor && new Date(n.scheduledFor) > now;
        return {
          ...n,
          isScheduled,
          statusLabel: !n.isActive ? 'Disabled' : isScheduled ? 'Scheduled' : 'Active',
          readCount: (n.readBy || []).length,
          totalRecipients: n.targetType === 'all' ? 'All Students' : (n.recipients?.length || (n.recipient ? 1 : 0)),
        };
      });

      return res.json({
        success: true,
        count: decorated.length,
        data: decorated,
      });
    }

    // ─── Student Filter: only active and released announcements targeted to student
    const studentId = req.user._id;
    const baseFilter = {
      isActive: true,
      $or: [
        { scheduledFor: null },
        { scheduledFor: { $lte: now } },
      ],
      $and: [
        {
          $or: [
            { targetType: 'all' },
            { recipients: studentId },
            { recipient: studentId },
          ],
        },
      ],
    };

    if (req.query.type && req.query.type !== 'all') {
      baseFilter.type = req.query.type;
    }

    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      baseFilter.$and.push({
        $or: [{ title: searchRegex }, { message: searchRegex }],
      });
    }

    const rawNotifications = await Notification.find(baseFilter)
      .populate('createdBy', 'name email username role')
      .populate('relatedTask', 'title type deadline priority')
      .populate('relatedCourse', 'courseCode courseName code title')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    // Map per-student read status
    let mapped = rawNotifications.map((n) => {
      const readEntry = (n.readBy || []).find(
        (r) => r.student && r.student.toString() === studentId.toString()
      );
      const isRead = Boolean(
        readEntry || (n.recipient && n.recipient.toString() === studentId.toString() && n.isRead)
      );
      const readAt = readEntry ? readEntry.readAt : n.readAt || null;

      return {
        _id: n._id,
        title: n.title,
        message: n.message,
        type: n.type,
        targetType: n.targetType,
        scheduledFor: n.scheduledFor,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
        createdBy: n.createdBy,
        relatedTask: n.relatedTask,
        relatedCourse: n.relatedCourse,
        isRead,
        readAt,
      };
    });

    // Handle student read/unread tab filtering
    if (req.query.filter === 'unread') {
      mapped = mapped.filter((n) => !n.isRead);
    } else if (req.query.filter === 'read') {
      mapped = mapped.filter((n) => n.isRead);
    }

    const unreadCount = mapped.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      count: mapped.length,
      unreadCount,
      data: mapped,
    });
  } catch (err) {
    console.error('Error fetching notifications:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/notifications/unread-count  (student unread badge) ─────────────
const getUnreadCount = async (req, res) => {
  try {
    const studentId = req.user._id;
    const now = new Date();

    const notifications = await Notification.find({
      isActive: true,
      $or: [{ scheduledFor: null }, { scheduledFor: { $lte: now } }],
      $or: [
        { targetType: 'all' },
        { recipients: studentId },
        { recipient: studentId },
      ],
      'readBy.student': { $ne: studentId },
      isRead: { $ne: true },
    }).select('_id');

    res.json({
      success: true,
      count: notifications.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/notifications/:id/read  (student: mark single notification as read)
const markAsRead = async (req, res) => {
  try {
    const studentId = req.user._id;
    const notif = await Notification.findById(req.params.id);

    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    // Verify student is in audience
    const isTargeted =
      notif.targetType === 'all' ||
      (notif.recipients && notif.recipients.some((r) => r.toString() === studentId.toString())) ||
      (notif.recipient && notif.recipient.toString() === studentId.toString());

    if (!isTargeted) {
      return res.status(403).json({ success: false, message: 'You are not a recipient of this notification' });
    }

    // Check if already marked read in readBy
    const alreadyRead = notif.readBy.some((r) => r.student && r.student.toString() === studentId.toString());
    const now = new Date();

    if (!alreadyRead) {
      notif.readBy.push({ student: studentId, readAt: now });
    }

    if (notif.recipient && notif.recipient.toString() === studentId.toString()) {
      notif.isRead = true;
      notif.readAt = now;
    }

    await notif.save();

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: {
        _id: notif._id,
        isRead: true,
        readAt: now,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/notifications/mark-all-read  (student: mark all visible as read)
const markAllAsRead = async (req, res) => {
  try {
    const studentId = req.user._id;
    const now = new Date();

    const candidateNotifications = await Notification.find({
      isActive: true,
      $or: [{ scheduledFor: null }, { scheduledFor: { $lte: now } }],
      $or: [
        { targetType: 'all' },
        { recipients: studentId },
        { recipient: studentId },
      ],
      'readBy.student': { $ne: studentId },
    });

    const updateOps = candidateNotifications.map((notif) => {
      return Notification.updateOne(
        { _id: notif._id },
        {
          $push: { readBy: { student: studentId, readAt: now } },
          ...(notif.recipient && notif.recipient.toString() === studentId.toString()
            ? { isRead: true, readAt: now }
            : {}),
        }
      );
    });

    await Promise.all(updateOps);

    res.json({
      success: true,
      message: `${candidateNotifications.length} notifications marked as read`,
      count: candidateNotifications.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/notifications  (admin only: create announcement / notice) ─────
const createNotification = async (req, res) => {
  try {
    const {
      title,
      message,
      type,
      targetType = 'all',
      recipients = [],
      recipient,
      scheduledFor,
      relatedTask,
      relatedCourse,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Notification title is required' });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Notification message is required' });
    }

    // Validate type against allowed values
    const chosenType = VALID_TYPES.includes(type) ? type : 'system_announcement';

    // Parse target audience
    let resolvedTargetType = targetType === 'selected' ? 'selected' : 'all';
    let resolvedRecipients = [];

    if (resolvedTargetType === 'selected') {
      // Support array of IDs or comma-delimited strings
      const rawList = Array.isArray(recipients) ? recipients : [recipient].filter(Boolean);
      for (const id of rawList) {
        if (mongoose.Types.ObjectId.isValid(id)) {
          resolvedRecipients.push(id);
        }
      }

      if (resolvedRecipients.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one valid student recipient for targeted delivery.',
        });
      }
    }

    // Parse scheduled date
    let parsedScheduledDate = null;
    if (scheduledFor) {
      const scheduleTime = new Date(scheduledFor);
      if (!isNaN(scheduleTime.getTime())) {
        parsedScheduledDate = scheduleTime;
      }
    }

    // Create the announcement
    const newNotification = await Notification.create({
      title: title.trim(),
      message: message.trim(),
      type: chosenType,
      targetType: resolvedTargetType,
      recipients: resolvedRecipients,
      recipient: resolvedRecipients.length === 1 ? resolvedRecipients[0] : null,
      scheduledFor: parsedScheduledDate,
      isActive: true,
      createdBy: req.user._id,
      relatedTask: relatedTask || null,
      relatedCourse: relatedCourse || null,
    });

    await logAdminActivity(
      req,
      'Announcement created',
      newNotification._id,
      {
        title: newNotification.title,
        type: newNotification.type,
        targetType: resolvedTargetType,
        recipientCount: resolvedTargetType === 'all' ? 'All' : resolvedRecipients.length,
        scheduledFor: parsedScheduledDate,
      },
      `Created announcement "${newNotification.title}" (${newNotification.type}, Target: ${resolvedTargetType})`
    );

    const populated = await Notification.findById(newNotification._id)
      .populate('recipients', 'name email username universityRoll')
      .populate('createdBy', 'name email username role')
      .populate('relatedTask', 'title type deadline')
      .populate('relatedCourse', 'courseCode courseName code title');

    res.status(201).json({
      success: true,
      message:
        resolvedTargetType === 'all'
          ? 'Announcement broadcasted to all students!'
          : `Announcement targeted to ${resolvedRecipients.length} selected student(s)!`,
      data: populated,
    });
  } catch (err) {
    console.error('Error creating notification:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/notifications/:id/toggle  (admin only: disable / enable) ─────
const toggleNotificationStatus = async (req, res) => {
  try {
    const notif = await Notification.findById(req.params.id);
    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    // Toggle active state
    notif.isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !notif.isActive;
    await notif.save();

    const actionName = notif.isActive ? 'Announcement enabled' : 'Announcement disabled';
    await logAdminActivity(
      req,
      actionName,
      notif._id,
      {
        title: notif.title,
        isActive: notif.isActive,
      },
      `${notif.isActive ? 'Enabled' : 'Disabled'} announcement "${notif.title}"`
    );

    res.json({
      success: true,
      message: `Announcement ${notif.isActive ? 'activated' : 'disabled'} successfully`,
      data: notif,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/notifications/:id  (admin only: delete announcement) ────────
const deleteNotification = async (req, res) => {
  try {
    const notif = await Notification.findByIdAndDelete(req.params.id);
    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    await logAdminActivity(
      req,
      'Announcement deleted',
      req.params.id,
      {
        title: notif.title,
        type: notif.type,
      },
      `Deleted announcement "${notif.title}"`
    );

    res.json({ success: true, message: 'Notification deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  createNotification,
  toggleNotificationStatus,
  deleteNotification,
};

