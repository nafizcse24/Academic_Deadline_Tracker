const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    courseCode: {
      type: String,
      required: [true, 'Please provide a course code (e.g. CSE 205)'],
      trim: true,
      uppercase: true,
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
    },
    courseName: {
      type: String,
      required: [true, 'Please provide a course name'],
      trim: true,
    },
    title: {
      type: String,
      trim: true,
    },
    teacher: {
      type: String,
      trim: true,
      default: '',
    },
    instructor: {
      type: String,
      trim: true,
      default: '',
    },
    semester: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin creator reference is required'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Synchronize courseCode <-> code, courseName <-> title, teacher <-> instructor
courseSchema.pre('validate', function () {
  const finalCode = (this.courseCode || this.code || '').trim().toUpperCase();
  if (finalCode) {
    this.courseCode = finalCode;
    this.code = finalCode;
  }

  const finalName = (this.courseName || this.title || '').trim();
  if (finalName) {
    this.courseName = finalName;
    this.title = finalName;
  }

  const finalTeacher = (this.teacher !== undefined ? this.teacher : this.instructor || '').trim();
  this.teacher = finalTeacher;
  this.instructor = finalTeacher;
});

// Indexes
courseSchema.index({ courseCode: 1 }, { unique: true });
courseSchema.index({ code: 1 }, { unique: true });
courseSchema.index({ isActive: 1, courseCode: 1 });
courseSchema.index({ createdBy: 1 });

const Course = mongoose.model('Course', courseSchema);

module.exports = Course;

