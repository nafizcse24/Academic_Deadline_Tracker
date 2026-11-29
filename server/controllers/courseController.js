const Course = require('../models/Course');
const AcademicTask = require('../models/AcademicTask');
const AdminActivityLog = require('../models/AdminActivityLog');
const { logAdminAction } = require('../utils/activityLogger');

// ─── Helper: log admin activity ──────────────────────────────────────────────
const logActivity = async (req, action, entityId, details = {}, description = '') => {
  try {
    await logAdminAction({
      adminId: req.user._id,
      action,
      targetType: 'Course',
      targetId: entityId,
      description: description || details.courseCode || `Course action: ${action}`,
      details,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  } catch (_) {
    // Non-critical — don't fail the request
  }
};

// ─── GET /api/courses  (Students: active only, Admins: all) ───────────────────
const getCourses = async (req, res) => {
  try {
    const isAdmin = req.user && ['admin', 'super_admin'].includes(req.user.role);
    // Students can only view active courses
    const filter = isAdmin ? {} : { isActive: true };

    const courses = await Course.find(filter)
      .populate('createdBy', 'name email username')
      .sort({ courseCode: 1, code: 1 })
      .lean();

    // Attach real tasksCount to each course
    const courseIds = courses.map((c) => c._id);
    const taskCounts = await AcademicTask.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    taskCounts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    const coursesWithCount = courses.map((c) => {
      const courseCode = c.courseCode || c.code;
      const courseName = c.courseName || c.title;
      const teacher = c.teacher || c.instructor || '';
      return {
        ...c,
        courseCode,
        courseName,
        teacher,
        semester: c.semester || '',
        code: courseCode,
        title: courseName,
        instructor: teacher,
        tasksCount: countMap[c._id.toString()] || 0,
      };
    });

    res.json({ success: true, count: coursesWithCount.length, data: coursesWithCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/courses/:id  (Students: active only, Admins: all) ──────────────
const getCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate(
      'createdBy',
      'name email username',
    );
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const isAdmin = req.user && ['admin', 'super_admin'].includes(req.user.role);
    if (!isAdmin && !course.isActive) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const tasksCount = await AcademicTask.countDocuments({ course: course._id });
    const courseObj = course.toObject();
    courseObj.courseCode = courseObj.courseCode || courseObj.code;
    courseObj.courseName = courseObj.courseName || courseObj.title;
    courseObj.teacher = courseObj.teacher || courseObj.instructor || '';
    courseObj.semester = courseObj.semester || '';
    courseObj.code = courseObj.courseCode;
    courseObj.title = courseObj.courseName;
    courseObj.instructor = courseObj.teacher;
    courseObj.tasksCount = tasksCount;

    res.json({ success: true, data: courseObj });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/courses  (admin only) ─────────────────────────────────────────
const createCourse = async (req, res) => {
  try {
    const {
      courseCode,
      code,
      courseName,
      title,
      teacher,
      instructor,
      semester,
      department,
      description,
      isActive,
    } = req.body;

    const finalCode = (courseCode || code || '').trim().toUpperCase();
    const finalName = (courseName || title || '').trim();
    const finalTeacher = (teacher !== undefined ? teacher : instructor || '').trim();
    const finalSemester = (semester || '').trim();
    const finalDepartment = (department || '').trim();
    const finalDescription = (description || '').trim();
    const finalIsActive = isActive !== undefined ? Boolean(isActive) : true;

    if (!finalCode) {
      return res.status(400).json({ success: false, message: 'Course code is required (e.g. CSE 205)' });
    }
    if (!finalName) {
      return res.status(400).json({ success: false, message: 'Course name is required' });
    }

    const existing = await Course.findOne({
      $or: [{ courseCode: finalCode }, { code: finalCode }],
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Course with code "${finalCode}" already exists.`,
      });
    }

    const course = await Course.create({
      courseCode: finalCode,
      code: finalCode,
      courseName: finalName,
      title: finalName,
      teacher: finalTeacher,
      instructor: finalTeacher,
      semester: finalSemester,
      department: finalDepartment,
      description: finalDescription,
      isActive: finalIsActive,
      createdBy: req.user._id,
    });

    await course.populate('createdBy', 'name email username');
    await logActivity(
      req,
      'Course created',
      course._id,
      {
        courseCode: course.courseCode,
        courseName: course.courseName,
        teacher: course.teacher,
      },
      `Created course ${course.courseCode} - "${course.courseName}" (Teacher: ${course.teacher})`
    );

    res.status(201).json({ success: true, data: course });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Course code already exists' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/courses/:id  (admin only) ──────────────────────────────────────
const updateCourse = async (req, res) => {
  try {
    delete req.body.createdBy;

    const {
      courseCode,
      code,
      courseName,
      title,
      teacher,
      instructor,
      semester,
      department,
      description,
      isActive,
    } = req.body;

    const updateData = {};

    if (courseCode !== undefined || code !== undefined) {
      const finalCode = (courseCode || code || '').trim().toUpperCase();
      if (!finalCode) {
        return res.status(400).json({ success: false, message: 'Course code cannot be empty' });
      }

      const existing = await Course.findOne({
        $or: [{ courseCode: finalCode }, { code: finalCode }],
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Another course with code "${finalCode}" already exists.`,
        });
      }

      updateData.courseCode = finalCode;
      updateData.code = finalCode;
    }

    if (courseName !== undefined || title !== undefined) {
      const finalName = (courseName || title || '').trim();
      if (!finalName) {
        return res.status(400).json({ success: false, message: 'Course name cannot be empty' });
      }
      updateData.courseName = finalName;
      updateData.title = finalName;
    }

    if (teacher !== undefined || instructor !== undefined) {
      const finalTeacher = (teacher !== undefined ? teacher : instructor || '').trim();
      updateData.teacher = finalTeacher;
      updateData.instructor = finalTeacher;
    }

    if (semester !== undefined) {
      updateData.semester = semester.trim();
    }

    if (department !== undefined) {
      updateData.department = department.trim();
    }

    if (description !== undefined) {
      updateData.description = description.trim();
    }

    if (isActive !== undefined) {
      updateData.isActive = Boolean(isActive);
    }

    const course = await Course.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    }).populate('createdBy', 'name email username');

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    await logActivity(
      req,
      'Course edited',
      course._id,
      {
        courseCode: course.courseCode,
        courseName: course.courseName,
        isActive: course.isActive,
      },
      `Updated course details for ${course.courseCode} - "${course.courseName}"`
    );

    res.json({ success: true, data: course });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/courses/:id/toggle-active  (admin only) ──────────────────────
const toggleCourseActive = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const nextState =
      req.body.isActive !== undefined ? Boolean(req.body.isActive) : !course.isActive;

    course.isActive = nextState;
    await course.save();

    const isDeactivated = !course.isActive;
    const actionName = isDeactivated ? 'Course deactivated' : 'Course activated';
    const desc = isDeactivated
      ? `Deactivated course ${course.courseCode || course.code} - "${course.courseName || course.title}"`
      : `Activated course ${course.courseCode || course.code} - "${course.courseName || course.title}"`;

    await logActivity(
      req,
      actionName,
      course._id,
      {
        courseCode: course.courseCode || course.code,
        isActive: course.isActive,
      },
      desc
    );

    res.json({
      success: true,
      message: `Course "${course.courseCode || course.code}" is now ${
        course.isActive ? 'active' : 'deactivated'
      }.`,
      data: course,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/courses/:id  (admin only - integrity protected) ─────────────
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const codeLabel = course.courseCode || course.code || 'Course';

    // Academic Data Integrity Guard:
    // Prevent deletion if any academic tasks are associated with this course.
    const taskCount = await AcademicTask.countDocuments({ course: course._id });
    if (taskCount > 0) {
      return res.status(400).json({
        success: false,
        hasTasks: true,
        taskCount,
        message: `Cannot delete course "${codeLabel}". It is currently linked to ${taskCount} academic task(s). Deactivate the course instead to preserve student and academic history.`,
      });
    }

    // Only allow deletion if no tasks exist
    await Course.findByIdAndDelete(req.params.id);

    await logActivity(
      req,
      'Course deleted',
      course._id,
      { code: codeLabel },
      `Deleted course "${codeLabel}"`
    );
    res.json({
      success: true,
      message: `Course "${codeLabel}" was deleted successfully.`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getCourses,
  getCourse,
  createCourse,
  updateCourse,
  toggleCourseActive,
  deleteCourse,
};

