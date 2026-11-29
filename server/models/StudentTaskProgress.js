const mongoose = require('mongoose');

const VALID_PROGRESS_STATUSES = ['Not Started', 'In Progress', 'Completed'];

const studentTaskProgressSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicTask',
      required: [true, 'Academic task reference is required'],
    },
    status: {
      type: String,
      required: [true, 'Progress status is required'],
      enum: {
        values: VALID_PROGRESS_STATUSES,
        message: '{VALUE} is not a valid progress status. Allowed: Not Started, In Progress, Completed',
      },
      default: 'Not Started',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Personal notes cannot exceed 1000 characters'],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: Each student can only have one progress record per task
studentTaskProgressSchema.index({ student: 1, task: 1 }, { unique: true });

// Query indexes
studentTaskProgressSchema.index({ student: 1, status: 1 });
studentTaskProgressSchema.index({ task: 1 });

const StudentTaskProgress = mongoose.model('StudentTaskProgress', studentTaskProgressSchema);

module.exports = StudentTaskProgress;
module.exports.VALID_PROGRESS_STATUSES = VALID_PROGRESS_STATUSES;
