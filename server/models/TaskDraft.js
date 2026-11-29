const mongoose = require('mongoose');

const draftQuestionSchema = new mongoose.Schema(
  {
    questionNumber: {
      type: Number,
      required: true,
      default: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    totalMarks: {
      type: Number,
      default: 10,
      min: 0,
    },
  },
  { _id: true }
);

const taskBreakdownStepSchema = new mongoose.Schema(
  {
    step: {
      type: Number,
      required: true,
      default: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    estimatedHours: {
      type: Number,
      default: 1,
      min: 0.1,
    },
  },
  { _id: true }
);

const taskDraftSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ['document', 'image', 'text', 'manual'],
      default: 'document',
    },
    sourceName: {
      type: String,
      trim: true,
      default: 'Uploaded Document',
    },
    sourceText: {
      type: String,
      default: '',
    },
    extractedData: {
      title: {
        type: String,
        required: [true, 'Task draft must have a title'],
        trim: true,
        maxlength: 200,
      },
      type: {
        type: String,
        enum: [
          'assignment',
          'homework',
          'lab_report',
          'ct',
          'exam',
          'project',
          'presentation',
          'other',
        ],
        default: 'assignment',
      },
      course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        default: null,
      },
      courseSuggestion: {
        code: { type: String, default: '' },
        name: { type: String, default: '' },
      },
      deadline: {
        type: Date,
        default: null,
      },
      priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium',
      },
      description: {
        type: String,
        trim: true,
        default: '',
      },
      location: {
        type: String,
        trim: true,
        default: '',
      },
      questions: [draftQuestionSchema],
      breakdown: [taskBreakdownStepSchema],
      confidenceScore: {
        type: Number,
        default: 0.85,
        min: 0,
        max: 1,
      },
      aiNotes: {
        type: String,
        default: '',
      },
    },
    status: {
      type: String,
      enum: ['pending_review', 'approved', 'rejected', 'discarded'],
      default: 'pending_review',
      index: true,
    },
    // Reference to the official AcademicTask once approved by an Admin
    approvedTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicTask',
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast administrative queries
taskDraftSchema.index({ status: 1, createdAt: -1 });
taskDraftSchema.index({ createdBy: 1 });

module.exports = mongoose.model('TaskDraft', taskDraftSchema);
