const mongoose = require('mongoose');
const AcademicTask = require('../models/AcademicTask');
const Question = require('../models/Question');
const Course = require('../models/Course');
const User = require('../models/User');
const Notification = require('../models/Notification');
const AdminActivityLog = require('../models/AdminActivityLog');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const { logAdminAction } = require('../utils/activityLogger');

const VALID_TYPES = [
  'assignment',
  'homework',
  'lab_report',
  'ct',
  'exam',
  'project',
  'presentation',
  'other',
];

const VALID_PRIORITIES = ['low', 'medium', 'high'];
const VALID_STATUSES = ['draft', 'published', 'archived'];

// ─── Helper: log admin activity ──────────────────────────────────────────────
const logActivity = async (req, action, entityId, details = {}, description = '') => {
  try {
    await logAdminAction({
      adminId: req.user._id,
      action,
      targetType: 'Task',
      targetId: entityId,
      description: description || details.title || `Task action: ${action}`,
      details,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  } catch (_) {}
};

// ─── GET /api/tasks  (student + admin) ───────────────────────────────────────
const getTasks = async (req, res) => {
  try {
    const filter = {};

    // 1. Role-based Status & Student Personal Progress Filtering
    if (req.user.role === 'student') {
      // Students only view published academic tasks
      filter.status = 'published';

      // Student personal progress status filter ('Not Started', 'In Progress', 'Completed')
      const targetProgressStatus =
        req.query.studentStatus ||
        req.query.progressStatus ||
        (['Not Started', 'In Progress', 'Completed'].includes(req.query.status)
          ? req.query.status
          : null);

      if (targetProgressStatus && targetProgressStatus !== 'all') {
        if (targetProgressStatus === 'Completed' || targetProgressStatus === 'In Progress') {
          const progressDocs = await StudentTaskProgress.find({
            student: req.user._id,
            status: targetProgressStatus,
          })
            .select('task')
            .lean();
          const taskIds = progressDocs.map((p) => p.task);
          filter._id = { $in: taskIds };
        } else if (targetProgressStatus === 'Not Started') {
          // Tasks where progress is explicitly 'Not Started' OR no record exists yet
          const startedOrDoneDocs = await StudentTaskProgress.find({
            student: req.user._id,
            status: { $in: ['In Progress', 'Completed'] },
          })
            .select('task')
            .lean();
          const startedOrDoneIds = startedOrDoneDocs.map((p) => p.task);
          filter._id = { $nin: startedOrDoneIds };
        }
      }
    } else {
      // Admin filter by official task status ('published', 'draft', 'archived')
      if (
        req.query.status &&
        req.query.status !== 'all' &&
        VALID_STATUSES.includes(req.query.status)
      ) {
        filter.status = req.query.status;
      }
    }

    // 2. Filter by task type
    if (req.query.type && req.query.type !== 'all' && VALID_TYPES.includes(req.query.type)) {
      filter.type = req.query.type;
    }

    // 3. Filter by course (accepts ObjectId or course code / courseCode)
    if (req.query.course && req.query.course !== 'all') {
      if (mongoose.Types.ObjectId.isValid(req.query.course)) {
        filter.course = req.query.course;
      } else {
        const foundCourse = await Course.findOne({
          $or: [
            { courseCode: req.query.course.trim().toUpperCase() },
            { code: req.query.course.trim().toUpperCase() },
          ],
        });
        if (foundCourse) {
          filter.course = foundCourse._id;
        } else {
          filter.course = req.query.course;
        }
      }
    }

    // 4. Filter by priority
    if (
      req.query.priority &&
      req.query.priority !== 'all' &&
      VALID_PRIORITIES.includes(req.query.priority)
    ) {
      filter.priority = req.query.priority;
    }

    // 5. Filter by creator (Admin: Filter by creator)
    const creatorParam = req.query.creator || req.query.createdBy;
    if (creatorParam && creatorParam !== 'all') {
      if (mongoose.Types.ObjectId.isValid(creatorParam)) {
        filter.createdBy = creatorParam;
      } else {
        const creatorUser = await User.findOne({
          $or: [
            { email: creatorParam.trim().toLowerCase() },
            { username: creatorParam.trim().toLowerCase() },
          ],
        });
        if (creatorUser) {
          filter.createdBy = creatorUser._id;
        }
      }
    }

    // 6. Filter by deadline (Admin & Student: filter by deadline)
    const deadlineConditions = {};
    const now = new Date();

    if (req.query.deadlineFilter && req.query.deadlineFilter !== 'all') {
      switch (req.query.deadlineFilter) {
        case 'overdue':
          deadlineConditions.$lt = now;
          break;
        case 'today': {
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
          const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
          deadlineConditions.$gte = startOfToday;
          deadlineConditions.$lte = endOfToday;
          break;
        }
        case 'urgent_3_days':
        case 'less_than_3_days':
        case 'in_3_days': {
          const threeDaysLater = new Date(now.getTime() + 3 * 86400000);
          deadlineConditions.$gte = now;
          deadlineConditions.$lte = threeDaysLater;
          break;
        }
        case 'this_week':
        case 'week': {
          const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);
          deadlineConditions.$gte = now;
          deadlineConditions.$lte = sevenDaysLater;
          break;
        }
        case 'next_day':
        case 'tomorrow': {
          const tomorrowEnd = new Date(now.getTime() + 2 * 86400000);
          deadlineConditions.$gte = now;
          deadlineConditions.$lte = tomorrowEnd;
          break;
        }
        case 'next_7_days':
        case 'upcoming_7': {
          const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);
          deadlineConditions.$gte = now;
          deadlineConditions.$lte = sevenDaysLater;
          break;
        }
        case 'next_30_days':
        case 'upcoming_30': {
          const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000);
          deadlineConditions.$gte = now;
          deadlineConditions.$lte = thirtyDaysLater;
          break;
        }
        case 'this_month': {
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          deadlineConditions.$gte = startOfMonth;
          deadlineConditions.$lte = endOfMonth;
          break;
        }
      }
    }

    if (req.query.deadlineFrom) {
      const fromDate = new Date(req.query.deadlineFrom);
      if (!isNaN(fromDate.getTime())) {
        deadlineConditions.$gte = fromDate;
      }
    }

    if (req.query.deadlineTo) {
      const toDate = new Date(req.query.deadlineTo);
      if (!isNaN(toDate.getTime())) {
        deadlineConditions.$lte = toDate;
      }
    }

    if (Object.keys(deadlineConditions).length > 0) {
      filter.deadline = deadlineConditions;
    }

    // 7. Search query (safe regex, multi-word matching, course, type, questions, location)
    if (req.query.search && req.query.search.trim()) {
      const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
      const cleanTerm = req.query.search.trim();
      const escapedTerm = escapeRegex(cleanTerm);
      const phraseRegex = new RegExp(escapedTerm, 'i');

      // Course code flexible regex (e.g. "CSE401" matches "CSE 401" and "CSE 201" matches "CSE201")
      const compact = cleanTerm.replace(/[\s\-]+/g, '');
      const courseCodePattern = escapeRegex(compact)
        .split('')
        .map((char, i, arr) => {
          if (
            i > 0 &&
            ((/[a-zA-Z]/.test(arr[i - 1]) && /[0-9]/.test(char)) ||
              (/[0-9]/.test(arr[i - 1]) && /[a-zA-Z]/.test(char)))
          ) {
            return '[\\s\\-]*' + char;
          }
          return char;
        })
        .join('');
      const flexibleCourseRegex = new RegExp(courseCodePattern, 'i');

      // Multi-word token order-independent regex (e.g. "tree test" matches "Calss Test on tree")
      const tokens = cleanTerm.split(/\s+/).filter(Boolean);
      let anyOrderRegex = null;
      if (tokens.length > 1) {
        const pattern = tokens.map((t) => '(?=.*' + escapeRegex(t) + ')').join('') + '.*';
        anyOrderRegex = new RegExp(pattern, 'i');
      }

      // Query courses matching code, title, instructor, semester
      const matchingCourses = await Course.find({
        $or: [
          { courseCode: { $in: [phraseRegex, flexibleCourseRegex] } },
          { code: { $in: [phraseRegex, flexibleCourseRegex] } },
          { courseName: phraseRegex },
          { title: phraseRegex },
          { teacher: phraseRegex },
          { instructor: phraseRegex },
          { semester: phraseRegex },
          { department: phraseRegex },
          { description: phraseRegex },
        ],
      })
        .select('_id')
        .lean();
      const matchingCourseIds = matchingCourses.map((c) => c._id);

      // Query questions matching search term
      const matchingQuestions = await Question.find({
        $or: [{ title: phraseRegex }, { description: phraseRegex }],
      })
        .select('task')
        .lean();
      const questionTaskIds = matchingQuestions.map((q) => q.task).filter(Boolean);

      // Query creators matching search term
      const matchingCreators = await User.find({
        $or: [{ name: phraseRegex }, { email: phraseRegex }, { username: phraseRegex }],
      })
        .select('_id')
        .lean();
      const matchingCreatorIds = matchingCreators.map((u) => u._id);

      // Map human keywords to academic task types
      const lower = cleanTerm.toLowerCase();
      const typeMatches = [];
      if (lower.includes('class test') || lower === 'ct') typeMatches.push('ct');
      if (lower.includes('lab') || lower.includes('report')) typeMatches.push('lab_report');
      if (lower.includes('homework') || lower === 'hw') typeMatches.push('homework');
      if (lower.includes('assignment')) typeMatches.push('assignment');
      if (lower.includes('exam') || lower.includes('mid') || lower.includes('final')) typeMatches.push('exam');
      if (lower.includes('presentation')) typeMatches.push('presentation');
      if (lower.includes('project')) typeMatches.push('project');

      const searchOr = [
        { title: phraseRegex },
        { description: phraseRegex },
        { location: phraseRegex },
        { type: phraseRegex },
        ...(anyOrderRegex ? [{ title: anyOrderRegex }, { description: anyOrderRegex }] : []),
        ...(typeMatches.length > 0 ? [{ type: { $in: typeMatches } }] : []),
        ...(matchingCourseIds.length > 0 ? [{ course: { $in: matchingCourseIds } }] : []),
        ...(questionTaskIds.length > 0 ? [{ _id: { $in: questionTaskIds } }] : []),
        ...(matchingCreatorIds.length > 0 ? [{ createdBy: { $in: matchingCreatorIds } }] : []),
      ];

      filter.$or = searchOr;
    }

    // 8. Sorting
    const sortField = req.query.sortBy || 'deadline';
    const sortOrder = req.query.order === 'desc' ? -1 : 1;
    const sortOptions = { [sortField]: sortOrder };

    // 9. Total matching tasks count for pagination
    const total = await AcademicTask.countDocuments(filter);

    let query = AcademicTask.find(filter)
      .populate('course', 'courseCode courseName teacher semester code title instructor department isActive')
      .populate('createdBy', 'name email username role')
      .populate('questions')
      .sort(sortOptions);

    let page = null;
    let limit = null;
    let totalPages = 1;

    // Apply pagination if page or limit is provided, or if explicitly requested
    if (req.query.page || req.query.limit) {
      page = Math.max(1, parseInt(req.query.page, 10) || 1);
      limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      totalPages = Math.ceil(total / limit) || 1;
      query = query.skip((page - 1) * limit).limit(limit);
    }

    const tasks = await query;
    let tasksData = tasks.map((t) => t.toObject());

    // Enrich with authenticated user's personal progress (isolated from official task)
    if (req.user && req.user._id) {
      const taskIds = tasks.map((t) => t._id);
      const progressDocs = await StudentTaskProgress.find({
        student: req.user._id,
        task: { $in: taskIds },
      }).lean();

      const progressMap = {};
      progressDocs.forEach((p) => {
        progressMap[p.task.toString()] = {
          status: p.status,
          notes: p.notes,
          completedAt: p.completedAt,
          updatedAt: p.updatedAt,
        };
      });

      tasksData = tasksData.map((t) => ({
        ...t,
        userProgress: progressMap[t._id.toString()] || {
          status: 'Not Started',
          notes: '',
          completedAt: null,
        },
      }));
    }

    const responsePayload = {
      success: true,
      count: tasksData.length,
      total,
      data: tasksData,
    };

    if (page !== null && limit !== null) {
      responsePayload.pagination = {
        page,
        limit,
        totalPages,
        totalTasks: total,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      };
    }

    res.json(responsePayload);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/tasks/creators  (admin only: distinct task authors) ─────────────
const getTaskCreators = async (req, res) => {
  try {
    const creatorIds = await AcademicTask.distinct('createdBy');
    const creators = await User.find({ _id: { $in: creatorIds } })
      .select('name email username role')
      .lean();
    res.json({ success: true, count: creators.length, data: creators });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/tasks/:id  (student + admin) ───────────────────────────────────
const getTask = async (req, res) => {
  try {
    const task = await AcademicTask.findById(req.params.id)
      .populate('course', 'courseCode courseName teacher semester code title instructor department isActive')
      .populate('createdBy', 'name email username')
      .populate('questions');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Students cannot see non-published tasks
    if (req.user.role === 'student' && task.status !== 'published') {
      return res.status(403).json({ success: false, message: 'This task is not available' });
    }

    let taskObj = task.toObject();

    // Enrich with personal progress for this user
    if (req.user && req.user._id) {
      const progress = await StudentTaskProgress.findOne({
        student: req.user._id,
        task: task._id,
      }).lean();

      taskObj.userProgress = progress
        ? {
            status: progress.status,
            notes: progress.notes,
            completedAt: progress.completedAt,
            updatedAt: progress.updatedAt,
          }
        : {
            status: 'Not Started',
            notes: '',
            completedAt: null,
          };
    }

    res.json({ success: true, data: taskObj });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/tasks  (admin only) ───────────────────────────────────────────
const createTask = async (req, res) => {
  try {
    const {
      title,
      type,
      course,
      description,
      priority,
      status,
      startDate,
      deadline,
      location,
      questions,
    } = req.body;

    // Backend validation
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }

    if (!type || !VALID_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid task type. Must be one of: ${VALID_TYPES.join(', ')}`,
      });
    }

    if (!course) {
      return res.status(400).json({ success: false, message: 'Course is required' });
    }

    let courseDoc = null;
    if (mongoose.Types.ObjectId.isValid(course)) {
      courseDoc = await Course.findById(course);
    }
    if (!courseDoc && typeof course === 'string') {
      courseDoc = await Course.findOne({
        $or: [
          { courseCode: course.trim().toUpperCase() },
          { code: course.trim().toUpperCase() },
        ],
      });
    }
    if (!courseDoc) {
      return res.status(400).json({ success: false, message: 'Selected course does not exist' });
    }

    if (!deadline || isNaN(new Date(deadline).getTime())) {
      return res.status(400).json({ success: false, message: 'A valid deadline date is required' });
    }

    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${VALID_PRIORITIES.join(', ')}`,
      });
    }

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${VALID_STATUSES.join(', ')}`,
      });
    }

    // 1. Create the Academic Task
    const task = new AcademicTask({
      title: title.trim(),
      type,
      course: courseDoc._id,
      description: description ? description.trim() : '',
      priority: priority || 'medium',
      status: status || 'published',
      startDate: startDate && !isNaN(new Date(startDate).getTime()) ? new Date(startDate) : new Date(),
      deadline: new Date(deadline),
      location: location ? location.trim() : '',
      createdBy: req.user._id, // Enforce logged-in admin identity
      questions: [],
    });

    await task.save();

    // 2. Handle nested questions if provided
    if (Array.isArray(questions) && questions.length > 0) {
      const questionDocs = [];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (q && q.title && q.title.trim()) {
          const newQ = await Question.create({
            task: task._id,
            questionNumber: q.questionNumber || i + 1,
            title: q.title.trim(),
            description: q.description ? q.description.trim() : '',
            marks: typeof q.marks === 'number' && q.marks >= 0 ? q.marks : 0,
          });
          questionDocs.push(newQ._id);
        }
      }
      task.questions = questionDocs;
      await task.save();
    }

    // Populate for response
    await task.populate([
      { path: 'course', select: 'courseCode courseName teacher semester code title instructor department isActive' },
      { path: 'createdBy', select: 'name email username' },
      { path: 'questions' },
    ]);

    const taskCourseCode = courseDoc.courseCode || courseDoc.code || 'Course';
    await logActivity(
      req,
      'Task created',
      task._id,
      {
        title: task.title,
        type: task.type,
        course: taskCourseCode,
        deadline: task.deadline,
      },
      `Created academic task "${task.title}" (${task.type}) for course ${taskCourseCode}`
    );

    // Optionally create official announcement notification for students
    if (req.body.notifyStudents) {
      const courseCode = courseDoc.courseCode || courseDoc.code || 'Course';
      const isExam = task.type === 'exam' || task.type === 'ct';
      const notifType = isExam ? 'exam_announcement' : 'new_assignment';
      const label = isExam ? (task.type === 'ct' ? 'Class Test' : 'Exam') : 'Assignment';

      await Notification.create({
        title: `New ${label}: ${task.title}`,
        message: `An official ${label.toLowerCase()} has been announced for ${courseCode}. Due on ${new Date(task.deadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`,
        type: notifType,
        targetType: 'all',
        relatedTask: task._id,
        relatedCourse: courseDoc._id,
        isActive: true,
        createdBy: req.user._id,
      }).catch((e) => console.error('Error creating task notification:', e));
    }

    res.status(201).json({ success: true, data: task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/tasks/:id  (admin only) ────────────────────────────────────────
const updateTask = async (req, res) => {
  try {
    const task = await AcademicTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const oldDeadline = task.deadline;

    const {
      title,
      type,
      course,
      description,
      priority,
      status,
      startDate,
      deadline,
      location,
      questions,
    } = req.body;

    // Backend validation for updates
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ success: false, message: 'Title cannot be empty' });
      task.title = title.trim();
    }

    if (type !== undefined) {
      if (!VALID_TYPES.includes(type)) {
        return res.status(400).json({ success: false, message: 'Invalid task type' });
      }
      task.type = type;
    }

    if (course !== undefined) {
      let courseDoc = null;
      if (mongoose.Types.ObjectId.isValid(course)) {
        courseDoc = await Course.findById(course);
      }
      if (!courseDoc && typeof course === 'string') {
        courseDoc = await Course.findOne({
          $or: [
            { courseCode: course.trim().toUpperCase() },
            { code: course.trim().toUpperCase() },
          ],
        });
      }
      if (!courseDoc) {
        return res.status(400).json({ success: false, message: 'Selected course does not exist' });
      }
      task.course = courseDoc._id;
    }

    if (description !== undefined) task.description = description.trim();
    if (priority !== undefined) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({ success: false, message: 'Invalid priority' });
      }
      task.priority = priority;
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }
      task.status = status;
    }

    if (startDate !== undefined) {
      if (!isNaN(new Date(startDate).getTime())) {
        task.startDate = new Date(startDate);
      }
    }

    if (deadline !== undefined) {
      if (isNaN(new Date(deadline).getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid deadline date' });
      }
      task.deadline = new Date(deadline);
    }

    if (location !== undefined) task.location = location.trim();

    // Never alter createdBy
    // Handle question syncing if questions array is provided
    if (Array.isArray(questions)) {
      // Delete existing questions for this task
      await Question.deleteMany({ task: task._id });

      const newQuestionIds = [];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (q && q.title && q.title.trim()) {
          const newQ = await Question.create({
            task: task._id,
            questionNumber: q.questionNumber || i + 1,
            title: q.title.trim(),
            description: q.description ? q.description.trim() : '',
            marks: typeof q.marks === 'number' && q.marks >= 0 ? q.marks : 0,
          });
          newQuestionIds.push(newQ._id);
        }
      }
      task.questions = newQuestionIds;
    }

    await task.save();

    await task.populate([
      { path: 'course', select: 'courseCode courseName teacher semester code title instructor department isActive' },
      { path: 'createdBy', select: 'name email username' },
      { path: 'questions' },
    ]);

    const courseCode = task.course?.courseCode || task.course?.code || 'Course';
    await logActivity(
      req,
      'Task edited',
      task._id,
      { title: task.title, course: courseCode },
      `Updated academic task "${task.title}" (${courseCode})`
    );

    // Check if deadline changed and record 'Deadline changed' log
    const deadlineChanged =
      oldDeadline &&
      task.deadline &&
      new Date(oldDeadline).getTime() !== new Date(task.deadline).getTime();

    if (deadlineChanged) {
      const oldStr = new Date(oldDeadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
      const newStr = new Date(task.deadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
      await logActivity(
        req,
        'Deadline changed',
        task._id,
        {
          title: task.title,
          course: courseCode,
          oldDeadline,
          newDeadline: task.deadline,
        },
        `Deadline for "${task.title}" (${courseCode}) changed from ${oldStr} to ${newStr}`
      );
    }

    if (req.body.notifyStudents || (deadlineChanged && req.body.notifyDeadlineChange)) {
      const oldStr = oldDeadline
        ? new Date(oldDeadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
        : 'N/A';
      const newStr = new Date(task.deadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

      await Notification.create({
        title: `Deadline Changed: ${task.title}`,
        message: `The deadline for ${courseCode} "${task.title}" has been updated from ${oldStr} to ${newStr}.`,
        type: 'deadline_changed',
        targetType: 'all',
        relatedTask: task._id,
        relatedCourse: task.course?._id || task.course,
        isActive: true,
        createdBy: req.user._id,
      }).catch((e) => console.error('Error creating deadline notification:', e));
    }

    res.json({ success: true, data: task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/tasks/:id  (admin only) ─────────────────────────────────────
const deleteTask = async (req, res) => {
  try {
    const task = await AcademicTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Cascade delete associated questions
    await Question.deleteMany({ task: task._id });

    // Delete task
    await AcademicTask.findByIdAndDelete(req.params.id);

    await logActivity(
      req,
      'Task deleted',
      task._id,
      { title: task.title, type: task.type },
      `Deleted academic task "${task.title}" (${task.type})`
    );
    res.json({ success: true, message: 'Task and associated questions deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/tasks/:id/duplicate  (admin only) ─────────────────────────────
const duplicateTask = async (req, res) => {
  try {
    const sourceTask = await AcademicTask.findById(req.params.id).populate('questions');
    if (!sourceTask) {
      return res.status(404).json({ success: false, message: 'Task to duplicate not found' });
    }

    // 1. Create duplicate task
    const newTask = new AcademicTask({
      title: `${sourceTask.title} (Copy)`,
      type: sourceTask.type,
      course: sourceTask.course,
      description: sourceTask.description,
      priority: sourceTask.priority,
      status: 'draft', // Cloned tasks start as draft
      startDate: new Date(),
      deadline: sourceTask.deadline,
      location: sourceTask.location,
      createdBy: req.user._id,
      questions: [],
    });

    await newTask.save();

    // 2. Clone questions
    if (sourceTask.questions && sourceTask.questions.length > 0) {
      const clonedQuestionIds = [];
      for (const q of sourceTask.questions) {
        const clonedQ = await Question.create({
          task: newTask._id,
          questionNumber: q.questionNumber,
          title: q.title,
          description: q.description,
          marks: q.marks,
        });
        clonedQuestionIds.push(clonedQ._id);
      }
      newTask.questions = clonedQuestionIds;
      await newTask.save();
    }

    await newTask.populate([
      { path: 'course', select: 'courseCode courseName teacher semester code title instructor department isActive' },
      { path: 'createdBy', select: 'name email username' },
      { path: 'questions' },
    ]);

    await logActivity(
      req,
      'Task created',
      newTask._id,
      {
        originalId: sourceTask._id,
        title: newTask.title,
      },
      `Duplicated task "${sourceTask.title}" as "${newTask.title}"`
    );

    res.status(201).json({
      success: true,
      message: 'Task duplicated successfully',
      data: newTask,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getTasks,
  getTask,
  getTaskCreators,
  createTask,
  updateTask,
  deleteTask,
  duplicateTask,
};
