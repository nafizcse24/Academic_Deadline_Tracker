const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const AcademicTask = require('../models/AcademicTask');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const AdminActivityLog = require('../models/AdminActivityLog');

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

// ─── GET /api/analytics/admin  (Admin Only) ──────────────────────────────────
// Returns system-wide academic analytics computed via MongoDB aggregation pipelines
const getAdminAnalytics = async (req, res) => {
  try {
    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDaysAgo = new Date(now.getTime() - 7 * oneDay);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * oneDay);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * oneDay);

    const [
      taskAggregations,
      courseStats,
      progressAggregations,
      studentAggregations,
      completionVelocityResult,
      dailyActivityTrendResult,
    ] = await Promise.all([
      // 1. Task Multi-Facet Aggregation (Distribution, Overdue, Upcoming, Trends)
      AcademicTask.aggregate([
        {
          $facet: {
            totalCount: [{ $count: 'count' }],
            publishedCount: [
              { $match: { status: 'published' } },
              { $count: 'count' },
            ],
            byType: [
              {
                $group: {
                  _id: '$type',
                  total: { $sum: 1 },
                  published: {
                    $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
                  },
                },
              },
            ],
            byPriority: [
              {
                $group: {
                  _id: '$priority',
                  count: { $sum: 1 },
                },
              },
            ],
            byStatus: [
              {
                $group: {
                  _id: '$status',
                  count: { $sum: 1 },
                },
              },
            ],
            byCourse: [
              {
                $group: {
                  _id: '$course',
                  totalTasks: { $sum: 1 },
                  publishedTasks: {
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
                  courseCode: { $ifNull: ['$courseDetails.courseCode', '$courseDetails.code', 'General'] },
                  courseName: { $ifNull: ['$courseDetails.courseName', '$courseDetails.title', 'General Tasks'] },
                  isActive: { $ifNull: ['$courseDetails.isActive', true] },
                  totalTasks: 1,
                  publishedTasks: 1,
                },
              },
              { $sort: { totalTasks: -1 } },
            ],
            overdueCount: [
              {
                $match: {
                  status: 'published',
                  deadline: { $lt: now },
                },
              },
              { $count: 'count' },
            ],
            overdueByType: [
              {
                $match: {
                  status: 'published',
                  deadline: { $lt: now },
                },
              },
              { $group: { _id: '$type', count: { $sum: 1 } } },
            ],
            upcomingTotal: [
              {
                $match: {
                  status: 'published',
                  deadline: { $gte: now },
                },
              },
              { $count: 'count' },
            ],
            upcomingNext24h: [
              {
                $match: {
                  status: 'published',
                  deadline: {
                    $gte: now,
                    $lte: new Date(now.getTime() + oneDay),
                  },
                },
              },
              { $count: 'count' },
            ],
            upcomingNext3d: [
              {
                $match: {
                  status: 'published',
                  deadline: {
                    $gt: new Date(now.getTime() + oneDay),
                    $lte: new Date(now.getTime() + 3 * oneDay),
                  },
                },
              },
              { $count: 'count' },
            ],
            upcomingNext7d: [
              {
                $match: {
                  status: 'published',
                  deadline: {
                    $gt: new Date(now.getTime() + 3 * oneDay),
                    $lte: new Date(now.getTime() + 7 * oneDay),
                  },
                },
              },
              { $count: 'count' },
            ],
            upcomingLater: [
              {
                $match: {
                  status: 'published',
                  deadline: {
                    $gt: new Date(now.getTime() + 7 * oneDay),
                  },
                },
              },
              { $count: 'count' },
            ],
            upcomingList: [
              {
                $match: {
                  status: 'published',
                  deadline: { $gte: now },
                },
              },
              { $sort: { deadline: 1 } },
              { $limit: 8 },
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
                  courseCode: { $ifNull: ['$courseInfo.courseCode', '$courseInfo.code', 'General'] },
                  courseName: { $ifNull: ['$courseInfo.courseName', '$courseInfo.title', ''] },
                },
              },
            ],
            creationTrends: [
              {
                $match: {
                  createdAt: { $gte: thirtyDaysAgo },
                },
              },
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                  count: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),

      // 2. Course Statistics
      Promise.all([
        Course.countDocuments(),
        Course.countDocuments({ isActive: true }),
        Course.countDocuments({ isActive: false }),
      ]),

      // 3. Student Task Progress Aggregation
      StudentTaskProgress.aggregate([
        {
          $lookup: {
            from: 'academictasks',
            localField: 'task',
            foreignField: '_id',
            as: 'taskDoc',
          },
        },
        { $unwind: { path: '$taskDoc', preserveNullAndEmptyArrays: true } },
        {
          $facet: {
            overallStatus: [
              {
                $group: {
                  _id: '$status',
                  count: { $sum: 1 },
                },
              },
            ],
            byTaskType: [
              {
                $group: {
                  _id: {
                    type: { $ifNull: ['$taskDoc.type', 'other'] },
                    status: '$status',
                  },
                  count: { $sum: 1 },
                },
              },
            ],
          },
        },
      ]),

      // 4. Student User Statistics (Privacy Safe - Counts only)
      User.aggregate([
        { $match: { role: 'student' } },
        {
          $group: {
            _id: null,
            totalStudents: { $sum: 1 },
            activeStudents: {
              $sum: { $cond: [{ $ifNull: ['$isActive', true] }, 1, 0] },
            },
            inactiveStudents: {
              $sum: { $cond: [{ $ifNull: ['$isActive', true] }, 0, 1] },
            },
          },
        },
      ]),

      // 5. Student Progress Velocity (Completions in last 7d vs 30d)
      StudentTaskProgress.aggregate([
        {
          $match: {
            status: 'Completed',
            completedAt: { $gte: thirtyDaysAgo },
          },
        },
        {
          $group: {
            _id: null,
            completedLast30d: { $sum: 1 },
            completedLast7d: {
              $sum: { $cond: [{ $gte: ['$completedAt', sevenDaysAgo] }, 1, 0] },
            },
          },
        },
      ]),

      // 6. Daily Completion Activity Trend for Last 14 Days
      StudentTaskProgress.aggregate([
        {
          $match: {
            status: 'Completed',
            completedAt: { $gte: fourteenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // ─── Format Task Metrics ──────────────────────────────────────────────────
    const taskFacet = taskAggregations[0] || {};
    const totalAcademicTasks = taskFacet.totalCount?.[0]?.count || 0;
    const totalPublishedTasks = taskFacet.publishedCount?.[0]?.count || 0;

    // Task Distribution by Type
    const tasksByType = Object.keys(TYPE_CONFIG).map((typeKey) => {
      const match = (taskFacet.byType || []).find((t) => t._id === typeKey);
      const count = match ? match.total : 0;
      const published = match ? match.published : 0;
      const pct = totalAcademicTasks > 0 ? Math.round((count / totalAcademicTasks) * 100) : 0;
      return {
        type: typeKey,
        label: TYPE_CONFIG[typeKey].label,
        count,
        published,
        pct,
        color: TYPE_CONFIG[typeKey].color,
        bg: TYPE_CONFIG[typeKey].bg,
      };
    });

    // Task Distribution by Priority
    const priorityCounts = { high: 0, medium: 0, low: 0 };
    (taskFacet.byPriority || []).forEach((p) => {
      if (p._id && priorityCounts[p._id] !== undefined) {
        priorityCounts[p._id] = p.count;
      }
    });

    const tasksByPriority = [
      { priority: 'high', label: 'High Priority', count: priorityCounts.high, color: '#ef4444' },
      { priority: 'medium', label: 'Medium Priority', count: priorityCounts.medium, color: '#f59e0b' },
      { priority: 'low', label: 'Low Priority', count: priorityCounts.low, color: '#0ea5e9' },
    ].map((p) => ({
      ...p,
      pct: totalAcademicTasks > 0 ? Math.round((p.count / totalAcademicTasks) * 100) : 0,
    }));

    // Task Distribution by Status
    const statusCounts = { published: 0, draft: 0, archived: 0 };
    (taskFacet.byStatus || []).forEach((s) => {
      if (s._id && statusCounts[s._id] !== undefined) {
        statusCounts[s._id] = s.count;
      }
    });

    // ─── Format Course Metrics ────────────────────────────────────────────────
    const [totalCourses, activeCourses, inactiveCourses] = courseStats;
    const tasksByCourse = (taskFacet.byCourse || []).map((c) => ({
      courseId: c.courseId,
      courseCode: c.courseCode,
      courseName: c.courseName,
      isActive: c.isActive,
      totalTasks: c.totalTasks,
      publishedTasks: c.publishedTasks,
      pct: totalAcademicTasks > 0 ? Math.round((c.totalTasks / totalAcademicTasks) * 100) : 0,
    }));

    const avgTasksPerCourse = totalCourses > 0 ? +(totalAcademicTasks / totalCourses).toFixed(1) : 0;

    // ─── Format Task Completion Metrics ───────────────────────────────────────
    const progressFacet = progressAggregations[0] || {};
    let completedCount = 0;
    let inProgressCount = 0;
    let notStartedCount = 0;

    (progressFacet.overallStatus || []).forEach((s) => {
      if (s._id === 'Completed') completedCount = s.count;
      else if (s._id === 'In Progress') inProgressCount = s.count;
      else if (s._id === 'Not Started') notStartedCount = s.count;
    });

    const totalProgressEntries = completedCount + inProgressCount + notStartedCount;
    const completionRate =
      totalProgressEntries > 0 ? Math.round((completedCount / totalProgressEntries) * 100) : 0;

    // Completion by Task Type
    const completionByTypeMap = {};
    (progressFacet.byTaskType || []).forEach((item) => {
      const type = item._id.type;
      const status = item._id.status;
      if (!completionByTypeMap[type]) {
        completionByTypeMap[type] = { completed: 0, total: 0 };
      }
      completionByTypeMap[type].total += item.count;
      if (status === 'Completed') {
        completionByTypeMap[type].completed += item.count;
      }
    });

    const completionByType = Object.keys(TYPE_CONFIG).map((typeKey) => {
      const data = completionByTypeMap[typeKey] || { completed: 0, total: 0 };
      const rate = data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;
      return {
        type: typeKey,
        label: TYPE_CONFIG[typeKey].label,
        completed: data.completed,
        total: data.total,
        rate,
        color: TYPE_CONFIG[typeKey].color,
      };
    });

    // ─── Format Overdue Rate Metrics ──────────────────────────────────────────
    const overdueTasksCount = taskFacet.overdueCount?.[0]?.count || 0;
    const overdueRate =
      totalPublishedTasks > 0 ? Math.round((overdueTasksCount / totalPublishedTasks) * 100) : 0;
    const onTimeRate = Math.max(0, 100 - overdueRate);

    const overdueByType = (taskFacet.overdueByType || []).map((t) => ({
      type: t._id,
      label: TYPE_CONFIG[t._id]?.label || t._id,
      count: t.count,
    }));

    // ─── Format Upcoming Deadlines Metrics ────────────────────────────────────
    const upcomingDeadlinesCount = taskFacet.upcomingTotal?.[0]?.count || 0;

    const upcomingBreakdown = {
      total: upcomingDeadlinesCount,
      next24Hours: taskFacet.upcomingNext24h?.[0]?.count || 0,
      next3Days: taskFacet.upcomingNext3d?.[0]?.count || 0,
      next7Days: taskFacet.upcomingNext7d?.[0]?.count || 0,
      later: taskFacet.upcomingLater?.[0]?.count || 0,
    };

    const upcomingList = (taskFacet.upcomingList || []).map((t) => {
      const deadlineDate = new Date(t.deadline);
      const diffMs = deadlineDate.getTime() - now.getTime();
      const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
      const diffDays = Math.floor(diffHours / 24);
      return {
        _id: t._id,
        title: t.title,
        type: t.type,
        typeLabel: TYPE_CONFIG[t.type]?.label || t.type,
        priority: t.priority,
        deadline: t.deadline,
        courseCode: t.courseCode,
        courseName: t.courseName,
        diffHours,
        diffDays,
      };
    });

    // ─── Format Student Activity Metrics (Privacy Protected) ──────────────────
    const studentUserStats = studentAggregations[0] || {
      totalStudents: 0,
      activeStudents: 0,
      inactiveStudents: 0,
    };
    const velocity = completionVelocityResult[0] || { completedLast7d: 0, completedLast30d: 0 };

    const engagementRate =
      studentUserStats.totalStudents > 0
        ? Math.round((studentUserStats.activeStudents / studentUserStats.totalStudents) * 100)
        : 0;

    const studentActivity = {
      totalStudents: studentUserStats.totalStudents,
      activeStudents: studentUserStats.activeStudents,
      inactiveStudents: studentUserStats.inactiveStudents,
      engagementRate,
      completedLast7Days: velocity.completedLast7d,
      completedLast30Days: velocity.completedLast30d,
      dailyActivityTrend: dailyActivityTrendResult.map((d) => ({
        date: d._id,
        count: d.count,
      })),
    };

    // ─── Format Task Creation Trends ──────────────────────────────────────────
    const taskCreationTrends = taskFacet.creationTrends || [];

    // Calculate weekly volume
    const tasksLast7Days = taskCreationTrends
      .filter((t) => new Date(t._id) >= sevenDaysAgo)
      .reduce((sum, t) => sum + t.count, 0);

    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        summary: {
          totalAcademicTasks,
          totalPublishedTasks,
          totalCourses,
          activeCourses,
          inactiveCourses,
          avgTasksPerCourse,
          totalStudents: studentUserStats.totalStudents,
          activeStudents: studentUserStats.activeStudents,
          completedTasks: completedCount,
          completionRate,
          overdueTasksCount,
          overdueRate,
          upcomingDeadlinesCount,
        },
        taskDistribution: {
          byType: tasksByType,
          byPriority: tasksByPriority,
          byStatus: [
            { status: 'published', count: statusCounts.published },
            { status: 'draft', count: statusCounts.draft },
            { status: 'archived', count: statusCounts.archived },
          ],
        },
        courseDistribution: {
          totalCourses,
          activeCourses,
          inactiveCourses,
          avgTasksPerCourse,
          tasksByCourse,
        },
        taskCompletion: {
          totalProgressEntries,
          completedCount,
          inProgressCount,
          notStartedCount,
          completionRate,
          completionByType,
        },
        overdueMetrics: {
          totalPublishedTasks,
          overdueTasksCount,
          overdueRate,
          onTimeRate,
          overdueByType,
        },
        upcomingDeadlines: {
          breakdown: upcomingBreakdown,
          list: upcomingList,
        },
        studentActivity,
        taskCreationTrends: {
          dailyTrends: taskCreationTrends,
          tasksLast7Days,
        },
      },
    });
  } catch (err) {
    console.error('Error computing admin analytics:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute admin analytics',
      error: err.message,
    });
  }
};

// ─── GET /api/analytics/student  (Student Only) ───────────────────────────────
// Returns personal academic analytics strictly isolated to the logged-in student
const getStudentAnalytics = async (req, res) => {
  try {
    const studentId = req.user._id;
    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDaysAgo = new Date(now.getTime() - 7 * oneDay);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * oneDay);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * oneDay);

    // Fetch official published academic tasks and student's personal progress
    const [publishedTasks, studentProgressRecords] = await Promise.all([
      AcademicTask.find({ status: 'published' })
        .populate('course', 'courseCode courseName code title teacher isActive')
        .sort({ deadline: 1 })
        .lean(),
      StudentTaskProgress.find({ student: studentId }).lean(),
    ]);

    const totalPublishedTasks = publishedTasks.length;

    // Create a lookup map of student's progress by taskId
    const progressMap = {};
    studentProgressRecords.forEach((p) => {
      progressMap[p.task.toString()] = p;
    });

    // ─── 1. Personal Task Completion Overview ────────────────────────────────
    let completedCount = 0;
    let inProgressCount = 0;
    let notStartedCount = 0;

    publishedTasks.forEach((t) => {
      const p = progressMap[t._id.toString()];
      const status = p ? p.status : 'Not Started';
      if (status === 'Completed') completedCount++;
      else if (status === 'In Progress') inProgressCount++;
      else notStartedCount++;
    });

    const completionRate =
      totalPublishedTasks > 0 ? Math.round((completedCount / totalPublishedTasks) * 100) : 0;

    // ─── 2. Personal Overdue Tasks ───────────────────────────────────────────
    const personalOverdueTasks = [];
    publishedTasks.forEach((t) => {
      const p = progressMap[t._id.toString()];
      const status = p ? p.status : 'Not Started';
      const isPast = new Date(t.deadline) < now;

      if (isPast && status !== 'Completed') {
        const diffMs = now.getTime() - new Date(t.deadline).getTime();
        const overdueHours = Math.floor(diffMs / (1000 * 60 * 60));
        const overdueDays = Math.floor(overdueHours / 24);

        personalOverdueTasks.push({
          _id: t._id,
          title: t.title,
          type: t.type,
          typeLabel: TYPE_CONFIG[t.type]?.label || t.type,
          priority: t.priority,
          deadline: t.deadline,
          status,
          courseCode: t.course?.courseCode || t.course?.code || 'Course',
          courseName: t.course?.courseName || t.course?.title || '',
          overdueDays,
          overdueHours,
        });
      }
    });

    const personalOverdueCount = personalOverdueTasks.length;
    const personalOverdueRate =
      totalPublishedTasks > 0 ? Math.round((personalOverdueCount / totalPublishedTasks) * 100) : 0;

    // ─── 3. Personal Upcoming Deadlines (Pending tasks only) ──────────────────
    const personalUpcomingTasks = [];
    let next24HoursCount = 0;
    let next3DaysCount = 0;
    let next7DaysCount = 0;

    publishedTasks.forEach((t) => {
      const p = progressMap[t._id.toString()];
      const status = p ? p.status : 'Not Started';
      const deadlineDate = new Date(t.deadline);
      const isFuture = deadlineDate >= now;

      if (isFuture) {
        const diffMs = deadlineDate.getTime() - now.getTime();
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);

        if (status !== 'Completed') {
          if (diffHours <= 24) next24HoursCount++;
          else if (diffHours <= 72) next3DaysCount++;
          else if (diffHours <= 168) next7DaysCount++;

          personalUpcomingTasks.push({
            _id: t._id,
            title: t.title,
            type: t.type,
            typeLabel: TYPE_CONFIG[t.type]?.label || t.type,
            priority: t.priority,
            deadline: t.deadline,
            status,
            courseCode: t.course?.courseCode || t.course?.code || 'Course',
            courseName: t.course?.courseName || t.course?.title || '',
            diffHours,
            diffDays,
          });
        }
      }
    });

    // ─── 4. Personal Course-by-Course Progress ────────────────────────────────
    const courseMap = {};
    publishedTasks.forEach((t) => {
      const cId = t.course?._id?.toString() || 'unknown';
      const code = t.course?.courseCode || t.course?.code || 'General';
      const name = t.course?.courseName || t.course?.title || 'General Course';

      if (!courseMap[cId]) {
        courseMap[cId] = {
          courseId: cId,
          courseCode: code,
          courseName: name,
          total: 0,
          completed: 0,
          inProgress: 0,
          notStarted: 0,
        };
      }

      courseMap[cId].total++;
      const p = progressMap[t._id.toString()];
      const status = p ? p.status : 'Not Started';
      if (status === 'Completed') courseMap[cId].completed++;
      else if (status === 'In Progress') courseMap[cId].inProgress++;
      else courseMap[cId].notStarted++;
    });

    const courseProgress = Object.values(courseMap).map((c) => ({
      ...c,
      completionRate: c.total > 0 ? Math.round((c.completed / c.total) * 100) : 0,
    })).sort((a, b) => b.total - a.total);

    // ─── 5. Personal Tasks by Academic Type ───────────────────────────────────
    const typeMap = {};
    Object.keys(TYPE_CONFIG).forEach((k) => {
      typeMap[k] = { type: k, label: TYPE_CONFIG[k].label, total: 0, completed: 0, color: TYPE_CONFIG[k].color };
    });

    publishedTasks.forEach((t) => {
      const typeKey = t.type || 'other';
      if (typeMap[typeKey]) {
        typeMap[typeKey].total++;
        const p = progressMap[t._id.toString()];
        if (p && p.status === 'Completed') {
          typeMap[typeKey].completed++;
        }
      }
    });

    const personalTasksByType = Object.values(typeMap)
      .filter((t) => t.total > 0)
      .map((t) => ({
        ...t,
        rate: t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0,
      }));

    // ─── 6. Personal Completion Velocity ─────────────────────────────────────
    let completedLast7Days = 0;
    let completedLast30Days = 0;
    const dailyCompletionsMap = {};

    studentProgressRecords.forEach((p) => {
      if (p.status === 'Completed' && p.completedAt) {
        const cDate = new Date(p.completedAt);
        if (cDate >= thirtyDaysAgo) completedLast30Days++;
        if (cDate >= sevenDaysAgo) completedLast7Days++;
        if (cDate >= fourteenDaysAgo) {
          const dateStr = cDate.toISOString().slice(0, 10);
          dailyCompletionsMap[dateStr] = (dailyCompletionsMap[dateStr] || 0) + 1;
        }
      }
    });

    const dailyCompletionTrend = Object.keys(dailyCompletionsMap)
      .sort()
      .map((date) => ({ date, count: dailyCompletionsMap[date] }));

    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        summary: {
          totalPublishedTasks,
          completedCount,
          inProgressCount,
          notStartedCount,
          completionRate,
          personalOverdueCount,
          personalOverdueRate,
          pendingUpcomingCount: personalUpcomingTasks.length,
          completedLast7Days,
          completedLast30Days,
        },
        completionOverview: {
          completed: completedCount,
          inProgress: inProgressCount,
          notStarted: notStartedCount,
          rate: completionRate,
        },
        overdueAlerts: {
          count: personalOverdueCount,
          rate: personalOverdueRate,
          tasks: personalOverdueTasks.slice(0, 5),
        },
        upcomingDeadlines: {
          next24Hours: next24HoursCount,
          next3Days: next3DaysCount,
          next7Days: next7DaysCount,
          tasks: personalUpcomingTasks.slice(0, 6),
        },
        courseProgress,
        tasksByType: personalTasksByType,
        productivityVelocity: {
          completedLast7Days,
          completedLast30Days,
          dailyCompletionTrend,
        },
      },
    });
  } catch (err) {
    console.error('Error computing student personal analytics:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute personal academic analytics',
      error: err.message,
    });
  }
};

module.exports = {
  getAdminAnalytics,
  getStudentAnalytics,
};
