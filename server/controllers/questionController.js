const Question = require('../models/Question');
const AcademicTask = require('../models/AcademicTask');
const AdminActivityLog = require('../models/AdminActivityLog');
const { logAdminAction } = require('../utils/activityLogger');

const logActivity = async (req, action, entityId, details = {}, description = '') => {
  try {
    await logAdminAction({
      adminId: req.user._id,
      action,
      targetType: 'Question',
      targetId: entityId,
      description: description || details.questionTitle || `Question action: ${action}`,
      details,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  } catch (_) {}
};

// ─── GET /api/questions/task/:taskId  (student + admin) ───────────────────────
const getQuestionsByTask = async (req, res) => {
  try {
    const task = await AcademicTask.findById(req.params.taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Academic task not found' });
    }

    // Students can only view questions for published tasks
    if (req.user.role === 'student' && task.status !== 'published') {
      return res.status(403).json({ success: false, message: 'Task is not available' });
    }

    const questions = await Question.find({ task: req.params.taskId }).sort({
      order: 1,
      createdAt: 1,
    });

    res.json({ success: true, count: questions.length, data: questions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/questions/:id  (student + admin) ────────────────────────────────
const getQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id).populate(
      'task',
      'title type status course'
    );
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    // If student, verify parent task is published
    if (req.user.role === 'student' && question.task?.status !== 'published') {
      return res.status(403).json({ success: false, message: 'Question not available' });
    }

    res.json({ success: true, data: question });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/questions  (admin only) ───────────────────────────────────────
const createQuestion = async (req, res) => {
  try {
    const { task: taskInput, taskId: rawTaskId, title, description, marks, questionNumber, type, options } = req.body;
    const taskId = taskInput || rawTaskId;

    if (!taskId) {
      return res.status(400).json({ success: false, message: 'Task reference is required' });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Question prompt or title is required' });
    }

    const task = await AcademicTask.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Target academic task does not exist' });
    }

    // Calculate next order value
    const lastQuestion = await Question.findOne({ task: taskId }).sort({ order: -1 });
    const nextOrder = lastQuestion && typeof lastQuestion.order === 'number' ? lastQuestion.order + 1 : 0;

    // Parse marks (optional: null if empty string or undefined)
    let parsedMarks = null;
    if (marks !== undefined && marks !== null && marks !== '') {
      const num = Number(marks);
      if (isNaN(num) || num < 0) {
        return res.status(400).json({ success: false, message: 'Marks must be a non-negative number' });
      }
      parsedMarks = num;
    }

    const question = await Question.create({
      task: taskId,
      title: title.trim(),
      description: description ? description.trim() : '',
      marks: parsedMarks,
      questionNumber: questionNumber !== undefined && questionNumber !== null && String(questionNumber).trim() !== ''
        ? String(questionNumber).trim()
        : null,
      type: type || 'text',
      options: Array.isArray(options) ? options : [],
      order: nextOrder,
    });

    // Add into task's questions array
    task.questions.push(question._id);
    await task.save();

    await logActivity(
      req,
      'Question created',
      question._id,
      {
        taskId: task._id,
        taskTitle: task.title,
        questionTitle: question.title,
        questionNumber: question.questionNumber,
      },
      `Created question "${question.title}" (Q${question.questionNumber || '—'}) for task "${task.title}"`
    );

    res.status(201).json({ success: true, data: question });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/questions/:id  (admin only) ────────────────────────────────────
const updateQuestion = async (req, res) => {
  try {
    const { title, description, marks, questionNumber, type, options, order } = req.body;

    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({ success: false, message: 'Question title cannot be empty' });
      }
      question.title = title.trim();
    }

    if (description !== undefined) {
      question.description = description.trim();
    }

    if (marks !== undefined) {
      if (marks === null || marks === '') {
        question.marks = null;
      } else {
        const num = Number(marks);
        if (isNaN(num) || num < 0) {
          return res.status(400).json({ success: false, message: 'Marks must be a non-negative number' });
        }
        question.marks = num;
      }
    }

    if (questionNumber !== undefined) {
      question.questionNumber =
        questionNumber !== null && String(questionNumber).trim() !== ''
          ? String(questionNumber).trim()
          : null;
    }

    if (type !== undefined) {
      question.type = type;
    }

    if (Array.isArray(options)) {
      question.options = options;
    }

    if (order !== undefined && typeof order === 'number') {
      question.order = order;
    }

    await question.save();

    await logActivity(
      req,
      'Question edited',
      question._id,
      {
        taskId: question.task,
        questionTitle: question.title,
      },
      `Updated question "${question.title}"`
    );

    res.json({ success: true, data: question });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/questions/:id  (admin only) ─────────────────────────────────
const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    // Pull from task questions array
    await AcademicTask.findByIdAndUpdate(question.task, {
      $pull: { questions: question._id },
    });

    await logActivity(
      req,
      'Question deleted',
      question._id,
      {
        taskId: question.task,
        questionTitle: question.title,
      },
      `Deleted question "${question.title}"`
    );

    res.json({ success: true, message: 'Question deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/questions/task/:taskId/reorder  (admin only) ────────────────────
const reorderQuestions = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Array of ordered question IDs is required',
      });
    }

    const task = await AcademicTask.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Academic task not found' });
    }

    // Bulk update order for each question
    const updatePromises = orderedIds.map((id, index) =>
      Question.updateOne({ _id: id, task: taskId }, { $set: { order: index } })
    );
    await Promise.all(updatePromises);

    // Update questions array on task to preserve exact order
    task.questions = orderedIds;
    await task.save();

    await logActivity(req, 'REORDER_QUESTIONS', task._id, {
      count: orderedIds.length,
      taskTitle: task.title,
    });

    const updatedQuestions = await Question.find({ task: taskId }).sort({
      order: 1,
      createdAt: 1,
    });

    res.json({
      success: true,
      message: 'Questions reordered successfully',
      data: updatedQuestions,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getQuestionsByTask,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
};
