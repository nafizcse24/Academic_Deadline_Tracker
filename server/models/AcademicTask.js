const mongoose = require('mongoose');

const academicTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a task title'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    type: {
      type: String,
      required: [true, 'Please specify the task type'],
      enum: {
        values: [
          'assignment',
          'homework',
          'lab_report',
          'ct',
          'exam',
          'project',
          'presentation',
          'other',
        ],
        message: '{VALUE} is not a valid academic task type',
      },
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    deadline: {
      type: Date,
      required: [true, 'Please provide a deadline date and time'],
    },
    priority: {
      type: String,
      enum: {
        values: ['low', 'medium', 'high'],
        message: '{VALUE} is not a valid priority',
      },
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin creator reference is required'],
    },
    questions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
      },
    ],
    // File metadata & remote URLs only. NEVER store raw PDF/image binary buffers in MongoDB
    attachments: [
      {
        fileName: { type: String, trim: true },
        fileUrl: { type: String, trim: true },
        fileType: { type: String, trim: true },
        fileSize: { type: Number },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries and filters
academicTaskSchema.index({ deadline: 1 });
academicTaskSchema.index({ course: 1, deadline: 1 });
academicTaskSchema.index({ type: 1, status: 1 });
academicTaskSchema.index({ status: 1, deadline: 1 });
academicTaskSchema.index({ createdBy: 1 });
academicTaskSchema.index({ title: 'text', description: 'text' });

const AcademicTask = mongoose.model('AcademicTask', academicTaskSchema);

module.exports = AcademicTask;
