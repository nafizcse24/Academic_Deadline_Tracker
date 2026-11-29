const mongoose = require('mongoose');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: require('path').join(__dirname, '../.env') });

const BASE_URL = 'http://localhost:5001';

async function runSecurityAudit() {
  console.log('====================================================');
  console.log('   ACADEMIC TRACKER - COMPREHENSIVE SECURITY AUDIT  ');
  console.log('====================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  const User = require('../models/User');
  const AcademicTask = require('../models/AcademicTask');
  const Course = require('../models/Course');
  const Question = require('../models/Question');
  const StudentTaskProgress = require('../models/StudentTaskProgress');

  // Setup test accounts: Student A, Student B, Admin, and Super Admin
  const timestamp = Date.now();
  const studentAEmail = `audit_student_a_${timestamp}@example.com`;
  const studentBEmail = `audit_student_b_${timestamp}@example.com`;
  const adminEmail = `audit_admin_${timestamp}@example.com`;
  const superAdminEmail = `audit_super_${timestamp}@example.com`;
  const testPassword = 'Password123!';

  console.log('[Setup] Registering test accounts...');

  // 1. Register Student A (Attempt to elevate role to admin on registration)
  const resRegA = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Audit Student A',
      email: studentAEmail,
      password: testPassword,
      username: `stud_a_${timestamp}`,
      role: 'admin',
    }),
  });
  const dataRegA = await resRegA.json();
  const tokenA = dataRegA.token;
  const userA = dataRegA.user;

  // 2. Register Student B
  const resRegB = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Audit Student B',
      email: studentBEmail,
      password: testPassword,
      username: `stud_b_${timestamp}`,
    }),
  });
  const dataRegB = await resRegB.json();
  const tokenB = dataRegB.token;
  const userB = dataRegB.user;

  // 3. Create real Admin in DB directly for authorization baseline testing
  const adminUser = await User.create({
    name: 'Audit Admin',
    email: adminEmail,
    password: testPassword,
    role: 'admin',
    isActive: true,
  });
  const tokenAdmin = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

  // 4. Create real Super Admin in DB for super-admin privileges testing
  const superAdminUser = await User.create({
    name: 'Audit Super Admin',
    email: superAdminEmail,
    password: testPassword,
    role: 'super_admin',
    isActive: true,
  });
  const tokenSuperAdmin = jwt.sign({ id: superAdminUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

  // 5. Create a Course & Task using Admin token
  const resCourse = await fetch(`${BASE_URL}/api/courses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({
      courseCode: `SEC${String(timestamp).slice(-3)}`,
      courseName: 'Security Audit Course',
      teacher: 'Dr. Turing',
    }),
  });
  const courseData = await resCourse.json();
  const testCourseId = courseData.data?._id;

  const resTask = await fetch(`${BASE_URL}/api/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({
      title: 'Security Audit Task',
      type: 'assignment',
      course: testCourseId,
      deadline: new Date(Date.now() + 86400000).toISOString(),
      priority: 'high',
      status: 'published',
    }),
  });
  const taskData = await resTask.json();
  const testTaskId = taskData.data?._id;

  // 6. Create a Question using Admin token
  const resQuestion = await fetch(`${BASE_URL}/api/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({
      task: testTaskId,
      questionNumber: 1,
      title: 'Audit Question 1',
      totalMarks: 10,
    }),
  });
  const questionData = await resQuestion.json();
  const testQuestionId = questionData.data?._id;

  // 7. Student B logs personal progress on the task
  await fetch(`${BASE_URL}/api/progress/${testTaskId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    },
    body: JSON.stringify({
      status: 'Completed',
      notes: 'Secret notes by Student B',
    }),
  });

  console.log(`[Setup] Ready: Student A (${userA?._id}), Student B (${userB?._id}), Admin (${adminUser._id}), Super Admin (${superAdminUser._id})`);
  console.log(`[Setup] Test Course: ${testCourseId}, Test Task: ${testTaskId}, Question: ${testQuestionId}\n`);

  const results = [];

  async function testEndpoint(testName, fn) {
    process.stdout.write(`Testing: ${testName}... `);
    try {
      const res = await fn();
      results.push({ name: testName, ...res });
      if (res.passed) {
        console.log(`\x1b[32mPASS\x1b[0m (Status: ${res.status || 'N/A'})`);
      } else {
        console.log(`\x1b[31mFAIL\x1b[0m - ${res.reason} (Status: ${res.status})`);
      }
    } catch (err) {
      results.push({ name: testName, passed: false, reason: err.message });
      console.log(`\x1b[31mERROR\x1b[0m - ${err.message}`);
    }
  }

  // ----------------------------------------------------
  // TEST GROUP 1: ROLE ELEVATION ATTEMPTS
  // ----------------------------------------------------
  console.log('--- 1. ROLE ELEVATION ATTEMPTS ---');

  await testEndpoint('Registration role parameter ignored (cannot register as admin)', async () => {
    return {
      passed: userA.role === 'student',
      status: resRegA.status,
      reason: userA.role !== 'student' ? `User role became ${userA.role}` : 'Enforced student role',
    };
  });

  await testEndpoint('Student attempts PUT /api/users/:id to elevate self to admin', async () => {
    const res = await fetch(`${BASE_URL}/api/users/${userA._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ role: 'admin' }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts POST /api/auth/admin to create admin', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        name: 'Hacked Admin',
        email: `hacked_${timestamp}@example.com`,
        password: 'Password123!',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts POST /api/users/admin to create admin', async () => {
    const res = await fetch(`${BASE_URL}/api/users/admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        name: 'Hacked Admin 2',
        email: `hacked2_${timestamp}@example.com`,
        password: 'Password123!',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Regular Admin attempts POST /api/auth/admin (Blocked: Super Admin required)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        name: 'New Admin via Normal Admin',
        email: `admin_by_admin_${timestamp}@example.com`,
        password: 'Password123!',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Allowed regular admin to create admins' : 'Blocked: Super Admin required',
    };
  });

  let createdAdminBySuperId = null;
  await testEndpoint('Super Admin creates new Admin via POST /api/auth/admin', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSuperAdmin}`,
      },
      body: JSON.stringify({
        name: 'Legit Admin via Super Admin',
        email: `super_created_${timestamp}@example.com`,
        password: 'Password123!',
      }),
    });
    const data = await res.json();
    createdAdminBySuperId = data.user?._id;
    return {
      passed: res.status === 201 && data.user?.role === 'admin',
      status: res.status,
      reason: res.status !== 201 ? 'Failed to create admin' : 'Successfully created admin',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 2: TASK AUTHORIZATION
  // ----------------------------------------------------
  console.log('\n--- 2. TASK AUTHORIZATION ---');

  await testEndpoint('Student attempts POST /api/tasks (Create task)', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Hacked Task',
        type: 'assignment',
        course: testCourseId,
        deadline: new Date().toISOString(),
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts PUT /api/tasks/:id (Edit task)', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks/${testTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ title: 'Hacked Task Title' }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts PUT /api/tasks/:id (Change deadline)', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks/${testTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ deadline: new Date(Date.now() + 999999999).toISOString() }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts DELETE /api/tasks/:id (Delete task)', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks/${testTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 3: QUESTION AUTHORIZATION
  // ----------------------------------------------------
  console.log('\n--- 3. QUESTION AUTHORIZATION ---');

  await testEndpoint('Student attempts POST /api/questions (Add question)', async () => {
    const res = await fetch(`${BASE_URL}/api/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        task: testTaskId,
        questionNumber: 99,
        title: 'Hacked Question',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts PUT /api/questions/:id (Edit question)', async () => {
    const res = await fetch(`${BASE_URL}/api/questions/${testQuestionId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ title: 'Hacked Question Title' }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts DELETE /api/questions/:id (Delete question)', async () => {
    const res = await fetch(`${BASE_URL}/api/questions/${testQuestionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 4: COURSE AUTHORIZATION
  // ----------------------------------------------------
  console.log('\n--- 4. COURSE AUTHORIZATION ---');

  await testEndpoint('Student attempts POST /api/courses (Create course)', async () => {
    const res = await fetch(`${BASE_URL}/api/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ courseCode: 'HACK101', courseName: 'Hacked Course' }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts PUT /api/courses/:id (Modify course)', async () => {
    const res = await fetch(`${BASE_URL}/api/courses/${testCourseId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ courseName: 'Modified by Student' }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts PATCH /api/courses/:id/toggle-active', async () => {
    const res = await fetch(`${BASE_URL}/api/courses/${testCourseId}/toggle-active`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts DELETE /api/courses/:id', async () => {
    const res = await fetch(`${BASE_URL}/api/courses/${testCourseId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 5: ADMIN APIS & DASHBOARD ACCESS
  // ----------------------------------------------------
  console.log('\n--- 5. ADMIN APIS & DASHBOARD ACCESS ---');

  await testEndpoint('Student attempts GET /api/admin/stats (Admin dashboard stats)', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts GET /api/admin/logs (Admin activity audit logs)', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/logs`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts GET /api/users (Admin user list)', async () => {
    const res = await fetch(`${BASE_URL}/api/users`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts GET /api/analytics/admin (System-wide admin analytics)', async () => {
    const res = await fetch(`${BASE_URL}/api/analytics/admin`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  await testEndpoint('Student attempts POST /api/notifications (Admin announcements)', async () => {
    const res = await fetch(`${BASE_URL}/api/notifications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Fake Announcement by Student',
        message: 'Classes cancelled today!',
        targetType: 'all',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student with 403' : 'Blocked',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 6: IDOR & STUDENT DATA ISOLATION
  // ----------------------------------------------------
  console.log('\n--- 6. IDOR & STUDENT DATA ISOLATION ---');

  await testEndpoint("Student A checks own progress on task (Must not see Student B's notes/status)", async () => {
    const res = await fetch(`${BASE_URL}/api/progress/${testTaskId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const data = await res.json();
    const isolated = data.data?.status === 'Not Started' && !data.data?.notes;
    return {
      passed: isolated && data.data?.student?.toString() === userA._id.toString(),
      status: res.status,
      reason: !isolated ? `Leaked or mixed data: ${JSON.stringify(data.data)}` : 'Isolated to Student A',
    };
  });

  await testEndpoint("Student A tries IDOR attack: modify Student B's progress via body injection", async () => {
    const res = await fetch(`${BASE_URL}/api/progress/${testTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        student: userB._id, // Attempt to overwrite Student B's progress!
        status: 'In Progress',
        notes: 'Tampered by Student A',
      }),
    });

    // Check Student B's progress in DB directly
    const progressB = await StudentTaskProgress.findOne({ student: userB._id, task: testTaskId });
    const isTampered = progressB.status !== 'Completed' || progressB.notes === 'Tampered by Student A';

    return {
      passed: !isTampered && progressB.notes === 'Secret notes by Student B',
      status: res.status,
      reason: isTampered ? "CRITICAL: Student B's progress was tampered!" : "Student B's data remained untouched",
    };
  });

  await testEndpoint("Student A requests /api/analytics/student (Must only calculate Student A's progress)", async () => {
    const res = await fetch(`${BASE_URL}/api/analytics/student`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const data = await res.json();
    const completedCount = data.data?.summary?.completedCount;
    return {
      passed: completedCount === 0,
      status: res.status,
      reason: completedCount !== 0 ? `Leaked progress! Count: ${completedCount}` : 'Strictly isolated to Student A',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 7: AUTHENTICATION & JWT SECURITY
  // ----------------------------------------------------
  console.log('\n--- 7. AUTHENTICATION & JWT SECURITY ---');

  await testEndpoint('Unauthenticated request to GET /api/tasks (No Token)', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks`);
    return {
      passed: res.status === 401,
      status: res.status,
      reason: res.status !== 401 ? 'Allowed unauthenticated access' : 'Rejected with 401',
    };
  });

  await testEndpoint('Forged token request (Tampered JWT payload)', async () => {
    const fakeToken = jwt.sign({ id: userB._id }, 'wrong_secret_key');
    const res = await fetch(`${BASE_URL}/api/tasks`, {
      headers: { Authorization: `Bearer ${fakeToken}` },
    });
    return {
      passed: res.status === 401,
      status: res.status,
      reason: res.status !== 401 ? 'Allowed forged token' : 'Rejected with 401',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 8: REGEX INJECTION & INPUT VALIDATION
  // ----------------------------------------------------
  console.log('\n--- 8. REGEX INJECTION & INPUT SANITIZATION ---');

  await testEndpoint('Regex Injection test on GET /api/tasks?search=[', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks?search=[`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 200,
      status: res.status,
      reason: res.status !== 200 ? 'Server crashed or failed regex escape' : 'Escaped safely',
    };
  });

  await testEndpoint('Regex Injection test on GET /api/notifications?search=[', async () => {
    const res = await fetch(`${BASE_URL}/api/notifications?search=[`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    return {
      passed: res.status === 200,
      status: res.status,
      reason: res.status !== 200 ? `VULNERABILITY: Server returned ${res.status} due to unescaped regex!` : 'Handled safely',
    };
  });

  await testEndpoint('Regex Injection test on GET /api/admin/logs?search=[', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/logs?search=[`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    return {
      passed: res.status === 200,
      status: res.status,
      reason: res.status !== 200 ? 'Failed regex escape on admin logs search' : 'Handled safely',
    };
  });

  await testEndpoint('Regex Injection test on GET /api/admin/logs?targetType=[', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/logs?targetType=[`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    return {
      passed: res.status === 200,
      status: res.status,
      reason: res.status !== 200 ? 'Failed regex escape on targetType' : 'Handled safely',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 9: CORS & SECURITY HEADERS
  // ----------------------------------------------------
  console.log('\n--- 9. CORS CONFIGURATION & SECURITY HEADERS ---');

  await testEndpoint('CORS Origin check on GET /api/health with Origin: https://evil-site.com', async () => {
    const res = await fetch(`${BASE_URL}/api/health`, {
      headers: { Origin: 'https://evil-site.com' },
    });
    const acao = res.headers.get('access-control-allow-origin');
    return {
      passed: acao !== '*',
      status: res.status,
      reason: acao === '*' ? 'WARNING: Access-Control-Allow-Origin is wildcard *' : `CORS: ${acao || 'Blocked (No ACAO header)'}`,
    };
  });

  await testEndpoint('Security headers present: nosniff, frameguard, and no x-powered-by', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    const xPoweredBy = res.headers.get('x-powered-by');
    const nosniff = res.headers.get('x-content-type-options');
    const frameOptions = res.headers.get('x-frame-options');

    const passed = !xPoweredBy && nosniff === 'nosniff' && frameOptions === 'SAMEORIGIN';
    return {
      passed,
      status: res.status,
      reason: !passed ? `Headers: x-powered-by=${xPoweredBy}, nosniff=${nosniff}, frameOptions=${frameOptions}` : 'All security headers properly set',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 10: INPUT TYPE VALIDATION & DOS RESILIENCE
  // ----------------------------------------------------
  console.log('\n--- 10. INPUT TYPE VALIDATION & DOS RESILIENCE ---');

  await testEndpoint('Object injection on POST /api/auth/login { identifier: { $gt: "" } }', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-skip-rate-limit': 'true',
      },
      body: JSON.stringify({ identifier: { $gt: '' }, password: 'Password123!' }),
    });
    return {
      passed: res.status === 400,
      status: res.status,
      reason: res.status !== 400 ? `Returned ${res.status} instead of 400 Bad Request` : 'Properly rejected as bad request',
    };
  });

  await testEndpoint('Excessively long password DoS check (>128 chars rejected gracefully)', async () => {
    const longPassword = 'A'.repeat(5000);
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-skip-rate-limit': 'true',
      },
      body: JSON.stringify({ identifier: studentAEmail, password: longPassword }),
    });
    return {
      passed: res.status === 400,
      status: res.status,
      reason: res.status !== 400 ? `Returned ${res.status} instead of 400` : 'Rejected with 400 Bad Request',
    };
  });

  // ----------------------------------------------------
  // TEST GROUP 11: RATE LIMITING VERIFICATION
  // ----------------------------------------------------
  console.log('\n--- 11. RATE LIMITING (BRUTE FORCE PROTECTION) ---');

  await testEndpoint('Login rate limiter triggers HTTP 429 after exceeding attempt threshold', async () => {
    let triggered429 = false;
    let lastStatus = 200;
    let retryAfter = null;

    // Hammer login endpoint up to 12 times
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: studentAEmail,
          password: 'WrongPassword!',
        }),
      });
      lastStatus = res.status;
      if (res.status === 429) {
        triggered429 = true;
        retryAfter = res.headers.get('retry-after');
        break;
      }
    }

    return {
      passed: triggered429,
      status: lastStatus,
      reason: triggered429
        ? `Rate limit activated with HTTP 429 and Retry-After: ${retryAfter}s`
        : 'Rate limit not triggered after 12 rapid requests',
    };
  });

  // Cleanup test artifacts
  console.log('\n[Cleanup] Removing temporary security audit records...');
  await Question.deleteMany({ _id: testQuestionId });
  await AcademicTask.deleteMany({ _id: testTaskId });
  await Course.deleteMany({ _id: testCourseId });
  await StudentTaskProgress.deleteMany({ student: { $in: [userA._id, userB._id] } });
  const usersToDelete = [userA._id, userB._id, adminUser._id, superAdminUser._id];
  if (createdAdminBySuperId) usersToDelete.push(createdAdminBySuperId);
  await User.deleteMany({ _id: { $in: usersToDelete } });

  console.log('\n====================================================');
  const totalPassed = results.filter((r) => r.passed).length;
  console.log(`AUDIT TEST SUMMARY: ${totalPassed} / ${results.length} PASSED`);
  console.log('====================================================');

  await mongoose.disconnect();
}

runSecurityAudit().catch(console.error);
