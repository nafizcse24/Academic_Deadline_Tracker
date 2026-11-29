const mongoose = require('mongoose');

const adminActivityLogSchema = new mongoose.Schema(
  {
    // The administrator who performed the action
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin user ID is required'],
    },
    // Backward-compatible reference
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    // Administrative action performed
    // Canonical actions:
    // 'Task created', 'Task edited', 'Task deleted', 'Deadline changed',
    // 'Question created', 'Question edited', 'Question deleted',
    // 'Course created', 'Course edited', 'Course deactivated',
    // 'User status changed', 'Announcement created'
    action: {
      type: String,
      required: [true, 'Action name is required'],
      trim: true,
    },

    // Target entity type (e.g. Task, Course, Question, User, Announcement)
    targetType: {
      type: String,
      required: [true, 'Target type is required'],
      trim: true,
    },
    // Backward-compatible entity type reference
    entityType: {
      type: String,
      trim: true,
    },

    // Identifier of the targeted record
    targetId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    // Backward-compatible entity ID reference
    entityId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Human-readable narrative describing the action
    description: {
      type: String,
      trim: true,
      default: '',
    },

    // Precise action occurrence timestamp
    timestamp: {
      type: Date,
      default: Date.now,
    },

    // Optional metadata / before-after diff details
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // Audit forensics
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Pre-validate hook to keep adminId/admin, targetType/entityType, targetId/entityId, timestamp/createdAt in sync
adminActivityLogSchema.pre('validate', function () {
  // Sync adminId and admin
  if (this.adminId && !this.admin) {
    this.admin = this.adminId;
  } else if (this.admin && !this.adminId) {
    this.adminId = this.admin;
  }

  // Sync targetType and entityType
  if (this.targetType && !this.entityType) {
    this.entityType = this.targetType;
  } else if (this.entityType && !this.targetType) {
    this.targetType = this.entityType;
  }

  // Sync targetId and entityId
  if (this.targetId !== undefined && this.entityId === undefined) {
    this.entityId = this.targetId;
  } else if (this.entityId !== undefined && this.targetId === undefined) {
    this.targetId = this.entityId;
  }

  // Sync timestamp and createdAt
  if (!this.timestamp) {
    this.timestamp = this.createdAt || new Date();
  }
});

// Indexes for high-performance administrative queries
adminActivityLogSchema.index({ adminId: 1, timestamp: -1 });
adminActivityLogSchema.index({ admin: 1, createdAt: -1 });
adminActivityLogSchema.index({ targetType: 1, targetId: 1 });
adminActivityLogSchema.index({ action: 1 });
adminActivityLogSchema.index({ timestamp: -1 });
adminActivityLogSchema.index({ createdAt: -1 });

const AdminActivityLog = mongoose.model(
  'AdminActivityLog',
  adminActivityLogSchema
);

module.exports = AdminActivityLog;
