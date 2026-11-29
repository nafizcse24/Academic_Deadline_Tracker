const mongoose = require('mongoose');
const TaskDraft = require('../models/TaskDraft');
const AcademicTask = require('../models/AcademicTask');
const Question = require('../models/Question');
const Course = require('../models/Course');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const AdminActivityLog = require('../models/AdminActivityLog');
const Notification = require('../models/Notification');
const { logAdminAction } = require('../utils/activityLogger');
const { escapeRegex } = require('../utils/sanitize');
const aiService = require('../services/aiService');

// ─── POST /api/ai/parse-document (Admin Only) ─────────────────────────────────
/**
 * @desc    Parse an assignment document/image/text into a structured Draft Task
 * @route   POST /api/ai/parse-document
 * @access  Private (Admin & Super Admin)
 * @security AI does NOT directly create an AcademicTask. It saves a TaskDraft.
 */
const parseDocument = async (req, res) => {
  try {
    const { text, fileBase64, mimeType, fileName, courseId, autoSaveDraft = true } = req.body;

    if (!text && !fileBase64) {
      return res.status(400).json({
        success: false,
        message: 'Please provide either document text or an uploaded file',
      });
    }

    // Retrieve active courses to help AI match the course
    const courses = await Course.find({ isActive: true }).select('_id courseCode courseName code title').lean();

    // Call backend AI service
    const extractedData = await aiService.parseAssignmentDocument({
      text,
      fileBase64,
      mimeType,
      fileName,
      availableCourses: courses,
    });

    // If admin explicitly selected a course in the request, prioritize it
    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      const selectedCourse = courses.find((c) => c._id.toString() === courseId.toString());
      if (selectedCourse) {
        extractedData.course = selectedCourse._id;
        extractedData.courseSuggestion = {
          code: selectedCourse.courseCode || selectedCourse.code || '',
          name: selectedCourse.courseName || selectedCourse.title || '',
        };
      }
    }

    let draft = null;
    if (autoSaveDraft) {
      draft = await TaskDraft.create({
        sourceType: fileBase64 ? (mimeType?.startsWith('image/') ? 'image' : 'document') : 'text',
        sourceName: fileName || 'Uploaded Document',
        sourceText: (text || '').slice(0, 5000),
        extractedData,
        status: 'pending_review',
        createdBy: req.user._id,
      });

      // Populate course info if linked
      if (draft.extractedData.course) {
        draft = await TaskDraft.findById(draft._id).populate('extractedData.course', 'courseCode courseName code title');
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Assignment document successfully parsed by AI into a draft task awaiting admin review',
      data: draft || { extractedData },
    });
  } catch (error) {
    console.error('Error parsing document with AI:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error parsing document with AI',
    });
  }
};

// ─── GET /api/ai/drafts (Admin Only) ──────────────────────────────────────────
/**
 * @desc    Get all AI task drafts awaiting review
 * @route   GET /api/ai/drafts
 * @access  Private (Admin & Super Admin)
 */
const getDrafts = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { 'extractedData.title': regex },
        { 'extractedData.description': regex },
        { sourceName: regex },
      ];
    }

    const drafts = await TaskDraft.find(filter)
      .populate('extractedData.course', 'courseCode courseName code title')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .populate('approvedTask', 'title deadline status')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: drafts.length,
      data: drafts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error fetching AI drafts',
    });
  }
};

// ─── GET /api/ai/drafts/:id (Admin Only) ──────────────────────────────────────
const getDraft = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid draft ID' });
    }

    const draft = await TaskDraft.findById(req.params.id)
      .populate('extractedData.course', 'courseCode courseName code title')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .populate('approvedTask', 'title deadline status');

    if (!draft) {
      return res.status(404).json({ success: false, message: 'Task draft not found' });
    }

    return res.json({ success: true, data: draft });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─── PUT /api/ai/drafts/:id (Admin Only: Review & Edit Draft) ──────────────────
/**
 * @desc    Admin reviews and updates fields on an AI-generated draft
 * @route   PUT /api/ai/drafts/:id
 * @access  Private (Admin & Super Admin)
 */
const updateDraft = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid draft ID' });
    }

    const draft = await TaskDraft.findById(req.params.id);
    if (!draft) {
      return res.status(404).json({ success: false, message: 'Task draft not found' });
    }

    if (draft.status === 'approved') {
      return res.status(400).json({
        success: false,
        message: 'This draft has already been approved and converted to an official academic task',
      });
    }

    const {
      title,
      type,
      course,
      deadline,
      priority,
      description,
      location,
      questions,
      breakdown,
    } = req.body;

    if (title && typeof title === 'string') draft.extractedData.title = title.trim();
    if (type && typeof type === 'string') draft.extractedData.type = type;
    if (course && mongoose.Types.ObjectId.isValid(course)) draft.extractedData.course = course;
    if (deadline) draft.extractedData.deadline = new Date(deadline);
    if (priority) draft.extractedData.priority = priority;
    if (description !== undefined) draft.extractedData.description = String(description).trim();
    if (location !== undefined) draft.extractedData.location = String(location).trim();

    if (Array.isArray(questions)) {
      draft.extractedData.questions = questions.map((q, idx) => ({
        questionNumber: q.questionNumber || idx + 1,
        title: q.title?.trim() || `Question ${idx + 1}`,
        description: q.description?.trim() || '',
        totalMarks: Number(q.totalMarks) || 10,
      }));
    }

    if (Array.isArray(breakdown)) {
      draft.extractedData.breakdown = breakdown.map((b, idx) => ({
        step: b.step || idx + 1,
        title: b.title?.trim() || `Step ${idx + 1}`,
        description: b.description?.trim() || '',
        estimatedHours: Number(b.estimatedHours) || 1,
      }));
    }

    await draft.save();

    const updated = await TaskDraft.findById(draft._id).populate(
      'extractedData.course',
      'courseCode courseName code title'
    );

    return res.json({
      success: true,
      message: 'Draft successfully updated by admin',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─── POST /api/ai/drafts/:id/approve (Admin Only: Approve & Publish) ───────────
/**
 * @desc    CRITICAL WORKFLOW GATEWAY:
 *          Admin reviews and explicitly approves an AI draft, promoting it
 *          into an Official AcademicTask in the system.
 * @route   POST /api/ai/drafts/:id/approve
 * @access  Private (Admin & Super Admin)
 */
const approveDraft = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid draft ID' });
    }

    const draft = await TaskDraft.findById(req.params.id);
    if (!draft) {
      return res.status(404).json({ success: false, message: 'Task draft not found' });
    }

    if (draft.status === 'approved' && draft.approvedTask) {
      return res.status(400).json({
        success: false,
        message: 'This draft has already been approved and published',
        officialTaskId: draft.approvedTask,
      });
    }

    // Determine target course (from request body override or draft)
    const targetCourseId = req.body.course || draft.extractedData.course;
    if (!targetCourseId || !mongoose.Types.ObjectId.isValid(targetCourseId)) {
      return res.status(400).json({
        success: false,
        message: 'Please assign an official Course to this task before approving',
      });
    }

    const course = await Course.findById(targetCourseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'The selected Course was not found in the database',
      });
    }

    // Validate title and deadline
    const taskTitle = (req.body.title || draft.extractedData.title || '').trim();
    if (!taskTitle) {
      return res.status(400).json({ success: false, message: 'Task must have a valid title' });
    }

    const taskDeadline = req.body.deadline ? new Date(req.body.deadline) : draft.extractedData.deadline;
    if (!taskDeadline || isNaN(new Date(taskDeadline).getTime())) {
      return res.status(400).json({ success: false, message: 'Task must have a valid deadline date' });
    }

    // 1. Create the official AcademicTask
    const officialTask = await AcademicTask.create({
      title: taskTitle,
      type: req.body.type || draft.extractedData.type || 'assignment',
      course: course._id,
      description: req.body.description !== undefined ? req.body.description : draft.extractedData.description,
      deadline: taskDeadline,
      priority: req.body.priority || draft.extractedData.priority || 'medium',
      location: req.body.location !== undefined ? req.body.location : (draft.extractedData.location || ''),
      status: 'published', // Now visible to students!
      createdBy: req.user._id,
      questions: [],
    });

    // 2. Create the Question documents in the Question collection
    const questionsToCreate = req.body.questions || draft.extractedData.questions || [];
    const createdQuestionIds = [];

    for (let i = 0; i < questionsToCreate.length; i++) {
      const q = questionsToCreate[i];
      const newQuestion = await Question.create({
        task: officialTask._id,
        questionNumber: q.questionNumber || i + 1,
        title: (q.title || `Question ${i + 1}`).trim(),
        description: (q.description || '').trim(),
        totalMarks: Number(q.totalMarks) || 10,
        createdBy: req.user._id,
      });
      createdQuestionIds.push(newQuestion._id);
    }

    // Link created questions to the official task
    officialTask.questions = createdQuestionIds;
    await officialTask.save();

    // 3. Mark the draft as approved
    draft.status = 'approved';
    draft.approvedTask = officialTask._id;
    draft.approvedBy = req.user._id;
    draft.approvedAt = new Date();
    await draft.save();

    // 4. Log the administrative action in the audit logs
    try {
      await logAdminAction({
        adminId: req.user._id,
        action: 'Task created',
        targetType: 'Task',
        targetId: officialTask._id,
        description: `Approved AI draft and published official task: '${officialTask.title}' (${course.courseCode || course.code}) with ${createdQuestionIds.length} questions`,
        details: {
          draftId: draft._id,
          sourceType: draft.sourceType,
          questionsCount: createdQuestionIds.length,
          deadline: officialTask.deadline,
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (_) {}

    // 5. Optionally create an announcement notification
    if (req.body.notifyStudents !== false) {
      try {
        await Notification.create({
          title: `New ${officialTask.type.replace('_', ' ').toUpperCase()}: ${officialTask.title}`,
          message: `A new ${officialTask.type} for course ${course.courseCode || course.code} has been published. Deadline: ${new Date(officialTask.deadline).toLocaleDateString()}.`,
          type: 'new_assignment',
          targetType: 'all',
          relatedTask: officialTask._id,
          relatedCourse: course._id,
          createdBy: req.user._id,
          isActive: true,
        });
      } catch (_) {}
    }

    // Populate official task for response
    const populatedTask = await AcademicTask.findById(officialTask._id)
      .populate('course', 'courseCode courseName code title')
      .populate('questions')
      .populate('createdBy', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Draft successfully approved and published as an official academic task!',
      data: {
        task: populatedTask,
        draftId: draft._id,
      },
    });
  } catch (error) {
    console.error('Error approving draft task:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error approving and publishing academic task',
    });
  }
};

// ─── DELETE /api/ai/drafts/:id (Admin Only: Reject / Discard Draft) ─────────────
const deleteDraft = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid draft ID' });
    }

    const draft = await TaskDraft.findById(req.params.id);
    if (!draft) {
      return res.status(404).json({ success: false, message: 'Draft not found' });
    }

    await TaskDraft.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: 'Task draft discarded successfully',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─── POST /api/ai/breakdown-task (Admin & Student) ────────────────────────────
/**
 * @desc    Generate an AI step-by-step breakdown & time estimates for a task
 * @route   POST /api/ai/breakdown-task
 * @access  Private (Student & Admin)
 */
const breakdownTask = async (req, res) => {
  try {
    const { taskId, title, type, description, deadline, strategy } = req.body;

    let taskDetails = {
      title: title || 'Academic Task',
      type: type || 'assignment',
      course: null,
      description: description || '',
      deadline: deadline || new Date(),
      questions: [],
    };

    if (taskId && mongoose.Types.ObjectId.isValid(taskId)) {
      const task = await AcademicTask.findById(taskId)
        .populate('questions')
        .populate('course', 'courseCode courseName code title');

      if (task) {
        // If student, ensure task is published
        if (req.user.role === 'student' && task.status !== 'published') {
          return res.status(403).json({ success: false, message: 'Task is not available' });
        }
        taskDetails = {
          title: task.title,
          type: task.type,
          course: task.course,
          description: task.description,
          deadline: task.deadline,
          questions: task.questions || [],
        };
      }
    }

    const breakdown = await aiService.generateTaskBreakdown(taskDetails, strategy);

    return res.json({
      success: true,
      data: breakdown,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─── GET /api/ai/study-plan (Student & Admin: Personalized Study Timetable) ───
/**
 * @desc    Generate personalized AI study plan & daily schedule for student
 * @route   GET /api/ai/study-plan
 * @access  Private (Student & Admin)
 */
const getStudyPlan = async (req, res) => {
  try {
    const studentId = req.user._id;

    // Fetch official published tasks
    const tasks = await AcademicTask.find({ status: 'published' })
      .populate('course', 'courseCode courseName code title')
      .populate('questions', 'title totalMarks')
      .sort({ deadline: 1 })
      .lean();

    // Fetch student's personal progress for each task
    const taskIds = tasks.map((t) => t._id);
    const progressDocs = await StudentTaskProgress.find({
      student: studentId,
      task: { $in: taskIds },
    }).lean();

    const progressMap = {};
    progressDocs.forEach((p) => {
      progressMap[p.task.toString()] = p.status;
    });

    // Decorate tasks with student's personal progress status
    const studentTasks = tasks.map((t) => ({
      ...t,
      progressStatus: progressMap[t._id.toString()] || 'Not Started',
    }));

    const studyPlan = await aiService.generatePersonalizedStudyPlan({
      studentName: req.user.name || 'Student',
      tasks: studentTasks,
      recentProgress: progressDocs,
    });

    return res.json({
      success: true,
      data: studyPlan,
    });
  } catch (error) {
    console.error('Error generating study plan:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error generating study plan',
    });
  }
};

// ─── POST /api/ai/academic-assistant (Student & Admin: Academic Assistant) ────
/**
 * @desc    Ask Academic Assistant for concept explanation, study tips, and guidance
 * @route   POST /api/ai/academic-assistant
 * @access  Private (Student & Admin)
 */
const academicAssistant = async (req, res) => {
  try {
    const { message, context, chatHistory } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a question or topic for the Academic Assistant',
      });
    }

    const response = await aiService.academicAssistantChat({
      message: message.trim(),
      context: context || {},
      chatHistory: Array.isArray(chatHistory) ? chatHistory.slice(-6) : [],
    });

    return res.json({
      success: true,
      data: response,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  parseDocument,
  getDrafts,
  getDraft,
  updateDraft,
  approveDraft,
  deleteDraft,
  breakdownTask,
  getStudyPlan,
  academicAssistant,
};
