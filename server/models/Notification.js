const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a notification title'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Please provide a notification message'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: [
          // Canonical Types
          'new_assignment',
          'deadline_changed',
          'exam_announcement',
          'class_notice',
          'system_announcement',
          // Legacy Compatibility
          'task_created',
          'task_updated',
          'deadline_reminder',
          'announcement',
          'system',
        ],
        message: '{VALUE} is not a valid notification type',
      },
      default: 'system_announcement',
    },
    targetType: {
      type: String,
      enum: ['all', 'selected'],
      default: 'all',
    },
    recipients: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    // Single recipient backwards-compatibility
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Scheduling: if scheduledFor > now, announcement is scheduled for future release
    scheduledFor: {
      type: Date,
      default: null,
    },
    // Admin disable/enable toggle
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    relatedTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicTask',
      default: null,
    },
    relatedCourse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
    // Per-student read receipt tracking
    readBy: [
      {
        student: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        readAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    // Legacy single-recipient read state
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// High efficiency compound indexes
notificationSchema.index({ isActive: 1, scheduledFor: 1, targetType: 1, createdAt: -1 });
notificationSchema.index({ recipients: 1, isActive: 1 });
notificationSchema.index({ recipient: 1, isActive: 1 });
notificationSchema.index({ 'readBy.student': 1 });
notificationSchema.index({ relatedTask: 1 });
notificationSchema.index({ relatedCourse: 1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;

