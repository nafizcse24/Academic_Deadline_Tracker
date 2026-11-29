const mongoose = require('mongoose');
const AdminActivityLog = require('../models/AdminActivityLog');
const { escapeRegex } = require('../utils/sanitize');
require('../models/User');

// ─── GET /api/admin/logs  (admin only) ───────────────────────────────────────
const getLogs = async (req, res) => {
  try {
    const filter = {};

    // 1. Filter by Target Entity Type
    const targetType = req.query.targetType || req.query.entityType;
    if (targetType && targetType !== 'all') {
      const escapedTarget = escapeRegex(String(targetType).trim());
      filter.$or = [
        { targetType: new RegExp(`^${escapedTarget}$`, 'i') },
        { entityType: new RegExp(`^${escapedTarget}$`, 'i') },
      ];
    }

    // 2. Filter by Action
    if (req.query.action && req.query.action !== 'all') {
      if (req.query.action.includes(',')) {
        const actions = req.query.action.split(',').map((a) => a.trim());
        filter.action = { $in: actions };
      } else {
        filter.action = req.query.action.trim();
      }
    }

    // 3. Filter by Admin User
    const adminId = req.query.adminId || req.query.admin;
    if (adminId && adminId !== 'all') {
      if (mongoose.Types.ObjectId.isValid(adminId)) {
        const adminOid = new mongoose.Types.ObjectId(adminId);
        filter.$and = filter.$and || [];
        filter.$and.push({
          $or: [{ adminId: adminOid }, { admin: adminOid }],
        });
      }
    }

    // 4. Date Range Filtering
    if (req.query.startDate || req.query.endDate) {
      filter.timestamp = {};
      if (req.query.startDate) {
        filter.timestamp.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        // If date-only, extend to end of day
        if (req.query.endDate.length <= 10) {
          end.setHours(23, 59, 59, 999);
        }
        filter.timestamp.$lte = end;
      }
    }

    // 5. Keyword Search across Description, Action, and Target Type
    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      const searchConditions = [
        { description: regex },
        { action: regex },
        { targetType: regex },
        { entityType: regex },
      ];

      if (filter.$or) {
        filter.$and = filter.$and || [];
        filter.$and.push({ $or: searchConditions });
      } else {
        filter.$or = searchConditions;
      }
    }

    // Pagination setup
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AdminActivityLog.find(filter)
        .populate('adminId', 'name email username role department avatar')
        .populate('admin', 'name email username role department avatar')
        .sort({ timestamp: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AdminActivityLog.countDocuments(filter),
    ]);

    // Normalize admin and timestamp fields for frontend presentation
    const normalizedLogs = logs.map((log) => ({
      ...log,
      admin: log.adminId || log.admin || null,
      adminId: log.adminId?._id || log.admin?._id || log.adminId || log.admin,
      targetType: log.targetType || log.entityType || 'General',
      targetId: log.targetId || log.entityId || null,
      timestamp: log.timestamp || log.createdAt,
    }));

    res.json({
      success: true,
      count: normalizedLogs.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      limit,
      data: normalizedLogs,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/admin/logs/stats/summary  (admin only) ─────────────────────────
const getLogStats = async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [totalLogs, logsLast24h, actionCounts, targetTypeCounts] = await Promise.all([
      AdminActivityLog.countDocuments(),
      AdminActivityLog.countDocuments({
        $or: [
          { timestamp: { $gte: oneDayAgo } },
          { createdAt: { $gte: oneDayAgo } },
        ],
      }),
      AdminActivityLog.aggregate([
        {
          $group: {
            _id: '$action',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
      AdminActivityLog.aggregate([
        {
          $project: {
            resolvedType: { $ifNull: ['$targetType', '$entityType'] },
          },
        },
        {
          $group: {
            _id: '$resolvedType',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        totalLogs,
        logsLast24h,
        byAction: actionCounts.map((a) => ({ action: a._id || 'Unknown', count: a.count })),
        byTargetType: targetTypeCounts.map((t) => ({ targetType: t._id || 'General', count: t.count })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/admin/logs/:id  (admin only) ───────────────────────────────────
const getLog = async (req, res) => {
  try {
    const log = await AdminActivityLog.findById(req.params.id)
      .populate('adminId', 'name email username role department')
      .populate('admin', 'name email username role department')
      .lean();

    if (!log) {
      return res.status(404).json({ success: false, message: 'Log entry not found' });
    }

    const normalizedLog = {
      ...log,
      admin: log.adminId || log.admin || null,
      adminId: log.adminId?._id || log.admin?._id || log.adminId || log.admin,
      targetType: log.targetType || log.entityType || 'General',
      targetId: log.targetId || log.entityId || null,
      timestamp: log.timestamp || log.createdAt,
    };

    res.json({ success: true, data: normalizedLog });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getLogs,
  getLogStats,
  getLog,
};
