const mongoose = require('mongoose');
const AcademicTask = require('../models/AcademicTask');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const { VALID_PROGRESS_STATUSES } = require('../models/StudentTaskProgress');

/**
 * @desc    Update authenticated student's personal progress for an academic task
 * @route   PUT /api/tasks/:id/progress or PUT /api/progress/:taskId
 * @access  Private (Student & Admin)
 * @security Students can NEVER modify title, course, type, deadline, questions, priority.
 *           Only status and personal notes are permitted.
 *           A student can only modify their own progress (enforced via req.user._id).
 */
const updateTaskProgress = async (req, res) => {
  try {
    const taskId = req.params.id || req.params.taskId;

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format' });
    }

    const { status, notes } = req.body;

    if (!status || !VALID_PROGRESS_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid progress status '${status}'. Must be one of: ${VALID_PROGRESS_STATUSES.join(', ')}`,
      });
    }

    // Verify official task exists in AcademicTask
    const task = await AcademicTask.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Official academic task not found' });
    }

    // Students may only track official published tasks
    if (req.user.role === 'student' && task.status !== 'published') {
      return res.status(403).json({
        success: false,
        message: 'This task is not available for progress tracking',
      });
    }

    // STRICT ISOLATION: Build update payload containing ONLY personal progress fields.
    // Official academic fields are strictly prohibited and discarded.
    const updatePayload = {
      status,
      completedAt: status === 'Completed' ? new Date() : null,
    };

    if (typeof notes === 'string') {
      updatePayload.notes = notes.trim();
    }

    // Atomic upsert strictly isolated to req.user._id
    const progress = await StudentTaskProgress.findOneAndUpdate(
      { student: req.user._id, task: taskId },
      updatePayload,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Personal progress updated successfully',
      data: progress,
    });
  } catch (err) {
    console.error('Update task progress error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Server error while updating personal progress',
    });
  }
};

/**
 * @desc    Get authenticated student's personal progress for a specific task
 * @route   GET /api/tasks/:id/progress or GET /api/progress/:taskId
 * @access  Private
 */
const getTaskProgress = async (req, res) => {
  try {
    const taskId = req.params.id || req.params.taskId;

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format' });
    }

    const progress = await StudentTaskProgress.findOne({
      student: req.user._id,
      task: taskId,
    });

    if (!progress) {
      return res.status(200).json({
        success: true,
        data: {
          student: req.user._id,
          task: taskId,
          status: 'Not Started',
          notes: '',
          completedAt: null,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: progress,
    });
  } catch (err) {
    console.error('Get task progress error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Server error while fetching personal progress',
    });
  }
};

/**
 * @desc    Get all personal task progress records & stats for the logged-in student
 * @route   GET /api/progress
 * @access  Private
 */
const getMyProgressSummary = async (req, res) => {
  try {
    const progressRecords = await StudentTaskProgress.find({ student: req.user._id })
      .populate('task', 'title type deadline priority course status')
      .lean();

    const stats = {
      notStarted: 0,
      inProgress: 0,
      completed: 0,
      total: progressRecords.length,
    };

    progressRecords.forEach((item) => {
      if (item.status === 'Completed') stats.completed += 1;
      else if (item.status === 'In Progress') stats.inProgress += 1;
      else stats.notStarted += 1;
    });

    return res.status(200).json({
      success: true,
      count: progressRecords.length,
      stats,
      data: progressRecords,
    });
  } catch (err) {
    console.error('Get my progress summary error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Server error while fetching progress summary',
    });
  }
};

module.exports = {
  updateTaskProgress,
  getTaskProgress,
  getMyProgressSummary,
};
