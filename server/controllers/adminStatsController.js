const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const AcademicTask = require('../models/AcademicTask');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const AdminActivityLog = require('../models/AdminActivityLog');

// Type label & styling metadata mapping
const TYPE_CONFIG = {
  assignment: { label: 'Assignments', color: '#3b82f6', bg: 'bg-blue-500' },
  homework: { label: 'Homework', color: '#06b6d4', bg: 'bg-cyan-500' },
  lab_report: { label: 'Lab Reports', color: '#10b981', bg: 'bg-emerald-500' },
  ct: { label: 'Class Tests (CT)', color: '#f59e0b', bg: 'bg-amber-500' },
  exam: { label: 'Exams & Quizzes', color: '#ef4444', bg: 'bg-red-500' },
  project: { label: 'Projects', color: '#8b5cf6', bg: 'bg-purple-500' },
  presentation: { label: 'Presentations', color: '#ec4899', bg: 'bg-pink-500' },
  other: { label: 'Other', color: '#6b7280', bg: 'bg-gray-500' },
};

// ─── GET /api/admin/stats ────────────────────────────────────────────────────
// Aggregated real-time metrics & chart data for admin statistics dashboard
const getDashboardStats = async (req, res) => {
  try {
    const now = new Date();

    // Run parallel high-efficiency MongoDB aggregations
    const [
      userStatsResult,
      totalCourses,
      activeCourses,
      taskStatsResult,
      progressStatsResult,
      activityByActionResult,
      recentActivityLogs,
    ] = await Promise.all([
      // 1. Student stats aggregation
      User.aggregate([
        { $match: { role: 'student' } },
        {
          $group: {
            _id: null,
            totalStudents: { $sum: 1 },
            activeStudents: {
              $sum: { $cond: [{ $ifNull: ['$isActive', true] }, 1, 0] },
            },
          },
        },
      ]),

      // 2. Course counts
      Course.countDocuments(),
      Course.countDocuments({ isActive: true }),

      // 3. Academic Tasks multi-facet aggregation
      AcademicTask.aggregate([
        {
          $facet: {
            totalTasks: [{ $count: 'count' }],
            byType: [{ $group: { _id: '$type', count: { $sum: 1 } } }],
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
            overdue: [
              {
                $match: {
                  status: 'published',
                  deadline: { $lt: now },
                },
              },
              { $count: 'count' },
            ],
            upcomingDeadlines: [
              {
                $match: {
                  status: 'published',
                  deadline: { $gte: now },
                },
              },
              { $count: 'count' },
            ],
            byCourse: [
              {
                $group: {
                  _id: '$course',
                  count: { $sum: 1 },
                  publishedCount: {
                    $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
                  },
                },
              },
              {
                $lookup: {
                  from: 'courses',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'courseDetails',
                },
              },
              { $unwind: { path: '$courseDetails', preserveNullAndEmptyArrays: true } },
              {
                $project: {
                  courseId: '$_id',
                  courseCode: {
                    $ifNull: ['$courseDetails.courseCode', '$courseDetails.code', 'General'],
                  },
                  courseName: {
                    $ifNull: ['$courseDetails.courseName', '$courseDetails.title', 'General Tasks'],
                  },
                  count: 1,
                  publishedCount: 1,
                },
              },
              { $sort: { count: -1 } },
              { $limit: 10 },
            ],
            upcomingList: [
              {
                $match: {
                  status: 'published',
                  deadline: { $gte: now },
                },
              },
              { $sort: { deadline: 1 } },
              { $limit: 6 },
              {
                $lookup: {
                  from: 'courses',
                  localField: 'course',
                  foreignField: '_id',
                  as: 'courseInfo',
                },
              },
              { $unwind: { path: '$courseInfo', preserveNullAndEmptyArrays: true } },
              {
                $project: {
                  title: 1,
                  type: 1,
                  priority: 1,
                  deadline: 1,
                  startDate: 1,
                  location: 1,
                  courseCode: { $ifNull: ['$courseInfo.courseCode', '$courseInfo.code', 'General'] },
                  courseName: { $ifNull: ['$courseInfo.courseName', '$courseInfo.title', ''] },
                },
              },
            ],
            creationTrend: [
              {
                $match: {
                  createdAt: { $gte: new Date(now.getTime() - 30 * 86400000) },
                },
              },
              {
                $group: {
                  _id: {
                    $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
                  },
                  count: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),

      // 4. Student task personal progress aggregation
      StudentTaskProgress.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),

      // 5. User activity logs by action
      AdminActivityLog.aggregate([
        {
          $group: {
            _id: '$action',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),

      // 6. Recent 6 activity log records
      AdminActivityLog.find()
        .populate('adminId', 'name email username role')
        .populate('admin', 'name email username role')
        .sort({ timestamp: -1, createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    // ─── Extract and format metrics ───────────────────────────────────────────
    const userStats = userStatsResult[0] || { totalStudents: 0, activeStudents: 0 };
    const taskFacet = (taskStatsResult[0] && taskStatsResult[0]) || {};

    const totalAcademicTasks = taskFacet.totalTasks?.[0]?.count || 0;
    const overdueTasks = taskFacet.overdue?.[0]?.count || 0;
    const upcomingDeadlines = taskFacet.upcomingDeadlines?.[0]?.count || 0;

    // Type counts map
    const typeCountMap = {};
    (taskFacet.byType || []).forEach((item) => {
      typeCountMap[item._id] = item.count;
    });

    const assignments = typeCountMap['assignment'] || 0;
    const homework = typeCountMap['homework'] || 0;
    const labReports = typeCountMap['lab_report'] || 0;
    const cts = typeCountMap['ct'] || 0;
    const exams = typeCountMap['exam'] || 0;
    const projects = typeCountMap['project'] || 0;
    const presentations = typeCountMap['presentation'] || 0;
    const otherTasks = typeCountMap['other'] || 0;

    // Progress counts map
    const progressMap = {};
    let totalProgressEntries = 0;
    (progressStatsResult || []).forEach((item) => {
      progressMap[item._id] = item.count;
      totalProgressEntries += item.count;
    });

    const completedStudentTasks = progressMap['Completed'] || 0;
    const inProgressStudentTasks = progressMap['In Progress'] || 0;
    const notStartedStudentTasks = progressMap['Not Started'] || 0;

    const completionRate =
      totalProgressEntries > 0
        ? Math.round((completedStudentTasks / totalProgressEntries) * 100)
        : 0;

    // ─── Chart Data Construction ──────────────────────────────────────────────
    // 1. Tasks by Type Chart Data
    const tasksByType = Object.keys(TYPE_CONFIG).map((typeKey) => {
      const count = typeCountMap[typeKey] || 0;
      const pct = totalAcademicTasks > 0 ? Math.round((count / totalAcademicTasks) * 100) : 0;
      return {
        type: typeKey,
        label: TYPE_CONFIG[typeKey].label,
        count,
        pct,
        color: TYPE_CONFIG[typeKey].color,
        bg: TYPE_CONFIG[typeKey].bg,
      };
    }).filter((t) => t.count > 0);

    // 2. Tasks by Course Chart Data
    const tasksByCourse = (taskFacet.byCourse || []).map((c) => ({
      courseId: c.courseId,
      courseCode: c.courseCode,
      courseName: c.courseName,
      count: c.count,
      publishedCount: c.publishedCount,
      pct: totalAcademicTasks > 0 ? Math.round((c.count / totalAcademicTasks) * 100) : 0,
    }));

    // 3. Upcoming Deadlines with countdown info
    const upcomingDeadlinesList = (taskFacet.upcomingList || []).map((t) => {
      const deadlineDate = new Date(t.deadline);
      const diffMs = deadlineDate.getTime() - now.getTime();
      const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
      const diffDays = Math.floor(diffHours / 24);
      return {
        _id: t._id,
        title: t.title,
        courseCode: t.courseCode,
        courseName: t.courseName,
        type: t.type,
        typeLabel: TYPE_CONFIG[t.type]?.label || t.type,
        priority: t.priority,
        deadline: t.deadline,
        startDate: t.startDate,
        location: t.location || '',
        diffHours,
        diffDays,
      };
    });

    // 4. Completion Statistics
    const completionStatistics = {
      completed: completedStudentTasks,
      inProgress: inProgressStudentTasks,
      notStarted: notStartedStudentTasks,
      totalEntries: totalProgressEntries,
      completionRate,
    };

    // 5. User Activity Breakdown
    const userActivity = {
      byAction: activityByActionResult.map((a) => ({
        action: a._id,
        count: a.count,
      })),
      recentLogs: recentActivityLogs.map((log) => ({
        ...log,
        admin: log.adminId || log.admin,
      })),
    };

    // 6. Task Creation Trends (last 30 days)
    const taskCreationTrends = taskFacet.creationTrend || [];

    // Send full aggregated statistics payload
    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        summary: {
          totalStudents: userStats.totalStudents,
          activeStudents: userStats.activeStudents,
          totalCourses,
          activeCourses,
          totalAcademicTasks,
          assignments,
          homework,
          labReports,
          cts,
          exams,
          projects,
          presentations,
          otherTasks,
          completedStudentTasks,
          overdueTasks,
          upcomingDeadlines,
        },
        charts: {
          tasksByType,
          tasksByCourse,
          upcomingDeadlines: upcomingDeadlinesList,
          completionStatistics,
          userActivity,
          taskCreationTrends,
        },
      },
    });
  } catch (error) {
    console.error('Error computing dashboard statistics aggregation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute admin statistics',
      error: error.message,
    });
  }
};

module.exports = {
  getDashboardStats,
};
