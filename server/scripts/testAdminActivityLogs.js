require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const {
  User,
  Course,
  AcademicTask,
  Question,
  Notification,
  AdminActivityLog,
} = require('../models');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'secret123', {
    expiresIn: '1d',
  });
};

async function runTests() {
  console.log('=== VERIFYING ADMIN ACTIVITY LOGS SYSTEM ===\n');

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('❌ FAIL: MONGODB_URI not found in environment');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB Atlas.\n');

  // Find Admin and Student users
  const admin = await User.findOne({ role: { $in: ['admin', 'super_admin'] } });
  const student = await User.findOne({ role: 'student' });

  if (!admin) {
    console.error('❌ FAIL: Admin user not found');
    process.exit(1);
  }
  if (!student) {
    console.error('❌ FAIL: Student user not found');
    process.exit(1);
  }

  console.log(`✅ Admin: ${admin.name} (${admin.email}, ${admin.role})`);
  console.log(`✅ Student: ${student.name} (${student.email}, ${student.role})\n`);

  const adminToken = generateToken(admin._id);
  const studentToken = generateToken(student._id);

  const baseUrl = 'http://localhost:5001/api';

  // Helper to make fetch requests
  const apiCall = async (endpoint, method = 'GET', body = null, token = null) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);

    const res = await fetch(`${baseUrl}${endpoint}`, options);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {}
    return { status: res.status, data };
  };

  // Helper to query AdminActivityLog matching both string and ObjectId targetId
  const findLog = async (filter) => {
    const q = { ...filter };
    if (q.targetId && typeof q.targetId === 'string' && mongoose.Types.ObjectId.isValid(q.targetId)) {
      q.targetId = { $in: [q.targetId, new mongoose.Types.ObjectId(q.targetId)] };
    }
    return await AdminActivityLog.findOne(q).sort({ createdAt: -1 });
  };

  try {
    // ─── TEST 1: Students Must Never Access Logs ─────────────────────────────
    console.log('--- TEST 1: Student Access Guard ---');
    const studentRes = await apiCall('/admin/logs', 'GET', null, studentToken);
    if (studentRes.status === 403) {
      console.log('✅ PASS: Student blocked from /api/admin/logs with 403 Forbidden');
    } else {
      console.error(`❌ FAIL: Student got status ${studentRes.status} instead of 403`);
      process.exit(1);
    }

    const unauthRes = await apiCall('/admin/logs', 'GET', null, null);
    if (unauthRes.status === 401) {
      console.log('✅ PASS: Unauthenticated access blocked with 401 Unauthorized');
    } else {
      console.error(`❌ FAIL: Unauthenticated got status ${unauthRes.status} instead of 401`);
      process.exit(1);
    }

    const studentStatsRes = await apiCall('/admin/logs/stats/summary', 'GET', null, studentToken);
    if (studentStatsRes.status === 403) {
      console.log('✅ PASS: Student blocked from /api/admin/logs/stats/summary with 403 Forbidden\n');
    } else {
      console.error(`❌ FAIL: Student got status ${studentStatsRes.status} on stats endpoint`);
      process.exit(1);
    }

    // ─── TEST 2: Course Actions Logging ──────────────────────────────────────
    console.log('--- TEST 2: Course Created, Edited, Deactivated ---');
    const testCode = `TEST${Date.now().toString().slice(-4)}`;
    const createCourseRes = await apiCall('/courses', 'POST', {
      courseCode: testCode,
      courseName: 'Audit Test Course',
      teacher: 'Dr. Log Verifier',
      semester: 'Fall 2026',
      department: 'CSE',
      description: 'Course created for activity logging verification',
      isActive: true,
    }, adminToken);

    if (createCourseRes.status !== 201) {
      console.error('❌ FAIL: Course creation failed:', createCourseRes.data);
      process.exit(1);
    }
    const createdCourse = createCourseRes.data.data;
    console.log(`✅ Created test course: ${createdCourse.courseCode} (_id: ${createdCourse._id})`);

    // Verify Course created log
    const courseCreatedLog = await findLog({
      targetType: 'Course',
      targetId: createdCourse._id,
      action: 'Course created',
    });
    if (courseCreatedLog && courseCreatedLog.adminId && courseCreatedLog.description) {
      console.log('✅ PASS: "Course created" action recorded in Atlas:');
      console.log(`   - action: "${courseCreatedLog.action}"`);
      console.log(`   - adminId: ${courseCreatedLog.adminId}`);
      console.log(`   - targetType: "${courseCreatedLog.targetType}"`);
      console.log(`   - targetId: ${courseCreatedLog.targetId}`);
      console.log(`   - description: "${courseCreatedLog.description}"`);
      console.log(`   - timestamp: ${courseCreatedLog.timestamp}`);
    } else {
      console.error('❌ FAIL: "Course created" log not found or missing fields');
      process.exit(1);
    }

    // Edit Course
    const editCourseRes = await apiCall(`/courses/${createdCourse._id}`, 'PUT', {
      courseName: 'Audit Test Course Updated',
      teacher: 'Prof. Updated Teacher',
    }, adminToken);

    if (editCourseRes.status !== 200) {
      console.error('❌ FAIL: Course edit failed:', editCourseRes.data);
      process.exit(1);
    }
    const courseEditedLog = await findLog({
      targetType: 'Course',
      targetId: createdCourse._id,
      action: 'Course edited',
    });
    if (courseEditedLog) {
      console.log('✅ PASS: "Course edited" action recorded in Atlas');
    } else {
      console.error('❌ FAIL: "Course edited" log not found');
      process.exit(1);
    }

    // Deactivate Course
    const toggleCourseRes = await apiCall(`/courses/${createdCourse._id}/toggle-active`, 'PATCH', {
      isActive: false,
    }, adminToken);

    if (toggleCourseRes.status !== 200) {
      console.error('❌ FAIL: Course toggle-active failed:', toggleCourseRes.data);
      process.exit(1);
    }
    const courseDeactivatedLog = await findLog({
      targetType: 'Course',
      targetId: createdCourse._id,
      action: 'Course deactivated',
    });
    if (courseDeactivatedLog) {
      console.log('✅ PASS: "Course deactivated" action recorded in Atlas\n');
    } else {
      console.error('❌ FAIL: "Course deactivated" log not found');
      process.exit(1);
    }

    // ─── TEST 3: Academic Task & Deadline Changed Logging ────────────────────
    console.log('--- TEST 3: Task Created, Edited, Deadline Changed, Deleted ---');
    const initialDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const createTaskRes = await apiCall('/tasks', 'POST', {
      title: 'Audit Verification Task',
      description: 'Testing activity logs for task operations',
      course: createdCourse._id,
      type: 'assignment',
      priority: 'high',
      deadline: initialDeadline.toISOString(),
      status: 'published',
    }, adminToken);

    if (createTaskRes.status !== 201) {
      console.error('❌ FAIL: Task creation failed:', createTaskRes.data);
      process.exit(1);
    }
    const createdTask = createTaskRes.data.data;
    console.log(`✅ Created test task: "${createdTask.title}" (_id: ${createdTask._id})`);

    // Verify Task created log
    const taskCreatedLog = await findLog({
      targetType: 'Task',
      targetId: createdTask._id,
      action: 'Task created',
    });
    if (taskCreatedLog) {
      console.log('✅ PASS: "Task created" action recorded in Atlas');
      console.log(`   - description: "${taskCreatedLog.description}"`);
    } else {
      console.error('❌ FAIL: "Task created" log not found');
      process.exit(1);
    }

    // Edit Task Deadline
    const updatedDeadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const updateTaskRes = await apiCall(`/tasks/${createdTask._id}`, 'PUT', {
      title: 'Audit Verification Task (Updated)',
      deadline: updatedDeadline.toISOString(),
    }, adminToken);

    if (updateTaskRes.status !== 200) {
      console.error('❌ FAIL: Task update failed:', updateTaskRes.data);
      process.exit(1);
    }

    // Verify Task edited and Deadline changed logs
    const taskEditedLog = await findLog({
      targetType: 'Task',
      targetId: createdTask._id,
      action: 'Task edited',
    });
    const deadlineChangedLog = await findLog({
      targetType: 'Task',
      targetId: createdTask._id,
      action: 'Deadline changed',
    });

    if (taskEditedLog) {
      console.log('✅ PASS: "Task edited" action recorded in Atlas');
    } else {
      console.error('❌ FAIL: "Task edited" log not found');
      process.exit(1);
    }

    if (deadlineChangedLog) {
      console.log('✅ PASS: "Deadline changed" action recorded in Atlas:');
      console.log(`   - description: "${deadlineChangedLog.description}"`);
    } else {
      console.error('❌ FAIL: "Deadline changed" log not found');
      process.exit(1);
    }

    // ─── TEST 4: Question Created, Edited, Deleted Logging ───────────────────
    console.log('\n--- TEST 4: Question Created, Edited, Deleted ---');
    const createQuestionRes = await apiCall('/questions', 'POST', {
      task: createdTask._id,
      taskId: createdTask._id,
      title: 'Question for Audit Test',
      description: 'Detail of question',
      marks: 10,
      questionNumber: 1,
    }, adminToken);

    if (createQuestionRes.status !== 201) {
      console.error('❌ FAIL: Question creation failed:', createQuestionRes.data);
      process.exit(1);
    }
    const createdQuestion = createQuestionRes.data.data;
    console.log(`✅ Created question: "${createdQuestion.title}" (_id: ${createdQuestion._id})`);

    const questionCreatedLog = await findLog({
      targetType: 'Question',
      targetId: createdQuestion._id,
      action: 'Question created',
    });
    if (questionCreatedLog) {
      console.log('✅ PASS: "Question created" action recorded in Atlas');
    } else {
      console.error('❌ FAIL: "Question created" log not found');
      process.exit(1);
    }

    // Edit Question
    const editQuestionRes = await apiCall(`/questions/${createdQuestion._id}`, 'PUT', {
      title: 'Question for Audit Test (Updated)',
      marks: 15,
    }, adminToken);
    if (editQuestionRes.status !== 200) {
      console.error('❌ FAIL: Question edit failed:', editQuestionRes.data);
      process.exit(1);
    }

    const questionEditedLog = await findLog({
      targetType: 'Question',
      targetId: createdQuestion._id,
      action: 'Question edited',
    });
    if (questionEditedLog) {
      console.log('✅ PASS: "Question edited" action recorded in Atlas');
    } else {
      console.error('❌ FAIL: "Question edited" log not found');
      process.exit(1);
    }

    // Delete Question
    const deleteQuestionRes = await apiCall(`/questions/${createdQuestion._id}`, 'DELETE', null, adminToken);
    if (deleteQuestionRes.status !== 200) {
      console.error('❌ FAIL: Question delete failed:', deleteQuestionRes.data);
      process.exit(1);
    }
    const questionDeletedLog = await findLog({
      targetType: 'Question',
      targetId: createdQuestion._id,
      action: 'Question deleted',
    });
    if (questionDeletedLog) {
      console.log('✅ PASS: "Question deleted" action recorded in Atlas\n');
    } else {
      console.error('❌ FAIL: "Question deleted" log not found');
      process.exit(1);
    }

    // Delete Task
    const deleteTaskRes = await apiCall(`/tasks/${createdTask._id}`, 'DELETE', null, adminToken);
    if (deleteTaskRes.status !== 200) {
      console.error('❌ FAIL: Task delete failed:', deleteTaskRes.data);
      process.exit(1);
    }
    const taskDeletedLog = await findLog({
      targetType: 'Task',
      targetId: createdTask._id,
      action: 'Task deleted',
    });
    if (taskDeletedLog) {
      console.log('✅ PASS: "Task deleted" action recorded in Atlas\n');
    } else {
      console.error('❌ FAIL: "Task deleted" log not found');
      process.exit(1);
    }

    // ─── TEST 5: User Status Changed Logging ─────────────────────────────────
    console.log('--- TEST 5: User Status Changed ---');
    const toggleUserRes = await apiCall(`/users/${student._id}/toggle-status`, 'PATCH', null, adminToken);
    if (toggleUserRes.status !== 200) {
      console.error('❌ FAIL: Toggle user status failed:', toggleUserRes.data);
      process.exit(1);
    }

    const userStatusLog = await findLog({
      targetType: 'User',
      targetId: student._id,
      action: 'User status changed',
    });
    if (userStatusLog) {
      console.log('✅ PASS: "User status changed" action recorded in Atlas:');
      console.log(`   - description: "${userStatusLog.description}"`);
    } else {
      console.error('❌ FAIL: "User status changed" log not found');
      process.exit(1);
    }

    // Toggle back to active
    await apiCall(`/users/${student._id}/toggle-status`, 'PATCH', null, adminToken);

    // ─── TEST 6: Announcement Created Logging ────────────────────────────────
    console.log('\n--- TEST 6: Announcement Created ---');
    const createNoticeRes = await apiCall('/notifications', 'POST', {
      title: 'Audit Announcement Notice',
      message: 'Testing announcement creation activity logging.',
      type: 'system_announcement',
      targetType: 'all',
    }, adminToken);

    if (createNoticeRes.status !== 201) {
      console.error('❌ FAIL: Notification creation failed:', createNoticeRes.data);
      process.exit(1);
    }
    const createdNotice = createNoticeRes.data.data;
    console.log(`✅ Created announcement: "${createdNotice.title}" (_id: ${createdNotice._id})`);

    const announcementLog = await findLog({
      targetType: 'Announcement',
      targetId: createdNotice._id,
      action: 'Announcement created',
    });
    if (announcementLog) {
      console.log('✅ PASS: "Announcement created" action recorded in Atlas:');
      console.log(`   - description: "${announcementLog.description}"\n`);
    } else {
      console.error('❌ FAIL: "Announcement created" log not found');
      process.exit(1);
    }

    // Cleanup announcement
    await apiCall(`/notifications/${createdNotice._id}`, 'DELETE', null, adminToken);

    // ─── TEST 7: Admin Activity Logs API Querying, Filtering, & Stats ────────
    console.log('--- TEST 7: Admin Logs API Querying & Summary Statistics ---');
    const logsRes = await apiCall('/admin/logs?limit=5', 'GET', null, adminToken);
    if (logsRes.status === 200 && logsRes.data.success) {
      console.log(`✅ PASS: GET /api/admin/logs returned ${logsRes.data.count} items (total: ${logsRes.data.total})`);
      const sample = logsRes.data.data[0];
      console.log('   Sample normalized record:');
      console.log(`   - action: "${sample.action}"`);
      console.log(`   - targetType: "${sample.targetType}"`);
      console.log(`   - admin: ${sample.admin?.name} (${sample.admin?.email})`);
      console.log(`   - timestamp: ${sample.timestamp}`);
    } else {
      console.error('❌ FAIL: Admin logs GET failed:', logsRes.data);
      process.exit(1);
    }

    // Filter by action
    const filterActionRes = await apiCall('/admin/logs?action=Deadline+changed', 'GET', null, adminToken);
    if (filterActionRes.status === 200 && filterActionRes.data.success) {
      const match = filterActionRes.data.data.every((l) => l.action === 'Deadline changed');
      if (match && filterActionRes.data.data.length > 0) {
        console.log(`✅ PASS: Filter by action=Deadline changed matched ${filterActionRes.data.count} records`);
      } else {
        console.error('❌ FAIL: Action filter returned non-matching records');
        process.exit(1);
      }
    }

    // Summary stats
    const statsRes = await apiCall('/admin/logs/stats/summary', 'GET', null, adminToken);
    if (statsRes.status === 200 && statsRes.data.success) {
      console.log('✅ PASS: GET /api/admin/logs/stats/summary returned:');
      console.log(`   - totalLogs: ${statsRes.data.data.totalLogs}`);
      console.log(`   - logsLast24h: ${statsRes.data.data.logsLast24h}`);
      console.log(`   - top actions: ${statsRes.data.data.byAction.slice(0, 3).map((a) => `${a.action}(${a.count})`).join(', ')}`);
    } else {
      console.error('❌ FAIL: Summary stats failed:', statsRes.data);
      process.exit(1);
    }

    // Cleanup test course
    await apiCall(`/courses/${createdCourse._id}`, 'DELETE', null, adminToken);
    console.log('\n🧹 Cleaned up test course.');

    console.log('\n🎉 ALL ADMIN ACTIVITY LOG TESTS PASSED SUCCESSFULLY!\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Test runner error:', err);
    process.exit(1);
  }
}

runTests();
