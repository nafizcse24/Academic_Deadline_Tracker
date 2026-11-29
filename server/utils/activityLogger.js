const AdminActivityLog = require('../models/AdminActivityLog');

/**
 * Standard administrative actions recorded in audit logs
 */
const ADMIN_ACTIONS = {
  TASK_CREATED: 'Task created',
  TASK_EDITED: 'Task edited',
  TASK_DELETED: 'Task deleted',
  DEADLINE_CHANGED: 'Deadline changed',
  QUESTION_CREATED: 'Question created',
  QUESTION_EDITED: 'Question edited',
  QUESTION_DELETED: 'Question deleted',
  COURSE_CREATED: 'Course created',
  COURSE_EDITED: 'Course edited',
  COURSE_DEACTIVATED: 'Course deactivated',
  COURSE_ACTIVATED: 'Course activated',
  USER_STATUS_CHANGED: 'User status changed',
  ANNOUNCEMENT_CREATED: 'Announcement created',
};

/**
 * Safely logs an administrative action to MongoDB Atlas
 *
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.adminId - ID of administrator performing the action
 * @param {string} params.action - Canonical action description
 * @param {string} params.targetType - Type of entity modified ('Task', 'Course', 'Question', 'User', 'Announcement')
 * @param {string|mongoose.Types.ObjectId} [params.targetId] - ID of modified record
 * @param {string} params.description - Human-readable summary of the action
 * @param {Date} [params.timestamp] - Exact occurrence timestamp
 * @param {Object} [params.details] - Additional contextual details
 * @param {string} [params.ipAddress] - IP address of the request
 * @param {string} [params.userAgent] - User agent of the request
 * @returns {Promise<AdminActivityLog|null>}
 */
const logAdminAction = async ({
  adminId,
  action,
  targetType,
  targetId = null,
  description = '',
  timestamp = new Date(),
  details = {},
  ipAddress = '',
  userAgent = '',
}) => {
  try {
    if (!adminId || !action || !targetType) {
      console.warn('logAdminAction missing required parameter:', { adminId, action, targetType });
      return null;
    }

    const logEntry = await AdminActivityLog.create({
      adminId,
      admin: adminId,
      action,
      targetType,
      entityType: targetType,
      targetId,
      entityId: targetId,
      description,
      timestamp,
      details,
      ipAddress,
      userAgent,
    });

    return logEntry;
  } catch (err) {
    // Audit log failures must not fail the primary business operation
    console.error('Failed to record administrative activity log:', err.message);
    return null;
  }
};

module.exports = {
  ADMIN_ACTIONS,
  logAdminAction,
};
