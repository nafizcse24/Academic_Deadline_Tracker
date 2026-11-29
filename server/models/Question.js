const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicTask',
      required: [true, 'Parent academic task reference is required'],
    },
    // Optional question number (e.g. 1, 2, "1(a)", or null if omitted)
    questionNumber: {
      type: String,
      trim: true,
      default: null,
    },
    // Text questions / main prompt
    title: {
      type: String,
      required: [true, 'Please provide the question prompt or title'],
      trim: true,
    },
    // Optional description / instructions / code snippet
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Optional marks (can be null/omitted or a number >= 0)
    marks: {
      type: Number,
      default: null,
      min: [0, 'Marks cannot be negative'],
    },
    // Extensible question types (defaults to text)
    type: {
      type: String,
      enum: {
        values: [
          'text',
          'multiple_choice',
          'short_answer',
          'code',
          'file_upload',
        ],
        message: '{VALUE} is not a valid question type',
      },
      default: 'text',
    },
    // Ordering field for reordering questions
    order: {
      type: Number,
      default: 0,
    },
    // Extensible options (e.g. for multiple choice)
    options: {
      type: [String],
      default: [],
    },
    // Extensible metadata
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    attachments: [
      {
        fileName: { type: String, trim: true },
        fileUrl: { type: String, trim: true },
        fileType: { type: String, trim: true },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Indexes
questionSchema.index({ task: 1, order: 1 });
questionSchema.index({ task: 1, questionNumber: 1 });

const Question = mongoose.model('Question', questionSchema);

module.exports = Question;
