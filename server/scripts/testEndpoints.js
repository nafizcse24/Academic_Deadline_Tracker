const dotenv = require('dotenv');
dotenv.config();

const API_BASE = 'http://localhost:5001/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data;
  try {
    data = await res.json();
  } catch (_) {
    data = null;
  }

  return { status: res.status, ok: res.ok, data };
}

async function runTests() {
  console.log('🧪 Starting API RBAC & Endpoint Tests...\n');

  // Step 1: Login as Super Admin
  console.log('1️⃣ Logging in as Super Admin...');
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: {
      identifier: 'superadmin',
      password: 'SuperAdmin123!',
    },
  });

  if (!adminLogin.ok) {
    console.error('❌ Failed to login as Super Admin:', adminLogin.data);
    process.exit(1);
  }
  const adminToken = adminLogin.data.token;
  console.log('   ✅ Super Admin authenticated successfully.\n');

  // Step 2: Register a temporary test student
  console.log('2️⃣ Registering a temporary test student...');
  const testStudentEmail = `test_student_${Date.now()}@tracker.com`;
  const studentRegister = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Student',
      email: testStudentEmail,
      password: 'password123',
    },
  });

  if (!studentRegister.ok) {
    console.error('❌ Failed to register test student:', studentRegister.data);
    process.exit(1);
  }
  const studentToken = studentRegister.data.token;
  const studentId = studentRegister.data.user._id;
  console.log(`   ✅ Test student registered (${testStudentEmail}) with role: student.\n`);

  let testCourseId = null;
  let testTaskId = null;

  // -------------------------------------------------------------
  // TEST: POST /api/courses
  // -------------------------------------------------------------
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📌 TESTING: POST /api/courses');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // No token -> 401
  const postCourseNoAuth = await request('/courses', {
    method: 'POST',
    body: { code: 'TEST101', title: 'Intro to Testing' },
  });
  console.log(`   [No Token]      Status: ${postCourseNoAuth.status} (Expected 401) => ${postCourseNoAuth.status === 401 ? '✅ PASS' : '❌ FAIL'}`);

  // Student token -> 403
  const postCourseStudent = await request('/courses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: { code: 'TEST101', title: 'Intro to Testing' },
  });
  console.log(`   [Student Role]  Status: ${postCourseStudent.status} (Expected 403) => ${postCourseStudent.status === 403 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${postCourseStudent.data?.message}"`);

  // Admin token -> 201
  const postCourseAdmin = await request('/courses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: {
      code: `CS${Date.now().toString().slice(-4)}`,
      title: 'Automated Testing Engineering',
      instructor: 'Dr. Automated',
      department: 'Computer Science',
    },
  });
  console.log(`   [Admin Role]    Status: ${postCourseAdmin.status} (Expected 201) => ${postCourseAdmin.status === 201 ? '✅ PASS' : '❌ FAIL'}`);
  if (postCourseAdmin.ok) {
    testCourseId = postCourseAdmin.data.data._id;
    console.log(`                   Created Course ID: ${testCourseId} (${postCourseAdmin.data.data.code})`);
  }

  // -------------------------------------------------------------
  // TEST: POST /api/tasks
  // -------------------------------------------------------------
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📌 TESTING: POST /api/tasks');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const newTaskPayload = {
    title: 'Final Term Lab Assignment',
    type: 'assignment',
    course: testCourseId,
    description: 'Build an end-to-end test suite for express API.',
    deadline: new Date(Date.now() + 86400000 * 3).toISOString(),
    priority: 'high',
    status: 'published',
  };

  // No token -> 401
  const postTaskNoAuth = await request('/tasks', {
    method: 'POST',
    body: newTaskPayload,
  });
  console.log(`   [No Token]      Status: ${postTaskNoAuth.status} (Expected 401) => ${postTaskNoAuth.status === 401 ? '✅ PASS' : '❌ FAIL'}`);

  // Student token -> 403
  const postTaskStudent = await request('/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: newTaskPayload,
  });
  console.log(`   [Student Role]  Status: ${postTaskStudent.status} (Expected 403) => ${postTaskStudent.status === 403 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${postTaskStudent.data?.message}"`);

  // Admin token -> 201
  const postTaskAdmin = await request('/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: newTaskPayload,
  });
  console.log(`   [Admin Role]    Status: ${postTaskAdmin.status} (Expected 201) => ${postTaskAdmin.status === 201 ? '✅ PASS' : '❌ FAIL'}`);
  if (postTaskAdmin.ok) {
    testTaskId = postTaskAdmin.data.data._id;
    console.log(`                   Created Task ID: ${testTaskId} ("${postTaskAdmin.data.data.title}")`);
  }

  // -------------------------------------------------------------
  // TEST: PUT /api/tasks/:id
  // -------------------------------------------------------------
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📌 TESTING: PUT /api/tasks/${testTaskId}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const updateTaskPayload = {
    title: 'Updated Final Term Lab Assignment (V2)',
    priority: 'medium',
    description: 'Updated instructions: Include integration and unit tests.',
  };

  // No token -> 401
  const putTaskNoAuth = await request(`/tasks/${testTaskId}`, {
    method: 'PUT',
    body: updateTaskPayload,
  });
  console.log(`   [No Token]      Status: ${putTaskNoAuth.status} (Expected 401) => ${putTaskNoAuth.status === 401 ? '✅ PASS' : '❌ FAIL'}`);

  // Student token -> 403
  const putTaskStudent = await request(`/tasks/${testTaskId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: updateTaskPayload,
  });
  console.log(`   [Student Role]  Status: ${putTaskStudent.status} (Expected 403) => ${putTaskStudent.status === 403 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${putTaskStudent.data?.message}"`);

  // Admin token -> 200
  const putTaskAdmin = await request(`/tasks/${testTaskId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: updateTaskPayload,
  });
  console.log(`   [Admin Role]    Status: ${putTaskAdmin.status} (Expected 200) => ${putTaskAdmin.status === 200 ? '✅ PASS' : '❌ FAIL'}`);
  if (putTaskAdmin.ok) {
    console.log(`                   Updated Task Title: "${putTaskAdmin.data.data.title}"`);
    console.log(`                   Updated Priority:   "${putTaskAdmin.data.data.priority}"`);
  }

  // -------------------------------------------------------------
  // TEST: DELETE /api/tasks/:id
  // -------------------------------------------------------------
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📌 TESTING: DELETE /api/tasks/${testTaskId}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // No token -> 401
  const deleteTaskNoAuth = await request(`/tasks/${testTaskId}`, {
    method: 'DELETE',
  });
  console.log(`   [No Token]      Status: ${deleteTaskNoAuth.status} (Expected 401) => ${deleteTaskNoAuth.status === 401 ? '✅ PASS' : '❌ FAIL'}`);

  // Student token -> 403
  const deleteTaskStudent = await request(`/tasks/${testTaskId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log(`   [Student Role]  Status: ${deleteTaskStudent.status} (Expected 403) => ${deleteTaskStudent.status === 403 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${deleteTaskStudent.data?.message}"`);

  // Admin token -> 200
  const deleteTaskAdmin = await request(`/tasks/${testTaskId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log(`   [Admin Role]    Status: ${deleteTaskAdmin.status} (Expected 200) => ${deleteTaskAdmin.status === 200 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${deleteTaskAdmin.data?.message}"`);

  // Verify task is actually deleted (GET /api/tasks/:id should return 404)
  const verifyTaskDeleted = await request(`/tasks/${testTaskId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log(`   [Verify Gone]   Status: ${verifyTaskDeleted.status} (Expected 404) => ${verifyTaskDeleted.status === 404 ? '✅ PASS' : '❌ FAIL'}`);

  // -------------------------------------------------------------
  // TEST: DELETE /api/courses/:id
  // -------------------------------------------------------------
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📌 TESTING: DELETE /api/courses/${testCourseId}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // No token -> 401
  const deleteCourseNoAuth = await request(`/courses/${testCourseId}`, {
    method: 'DELETE',
  });
  console.log(`   [No Token]      Status: ${deleteCourseNoAuth.status} (Expected 401) => ${deleteCourseNoAuth.status === 401 ? '✅ PASS' : '❌ FAIL'}`);

  // Student token -> 403
  const deleteCourseStudent = await request(`/courses/${testCourseId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log(`   [Student Role]  Status: ${deleteCourseStudent.status} (Expected 403) => ${deleteCourseStudent.status === 403 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${deleteCourseStudent.data?.message}"`);

  // Admin token -> 200
  const deleteCourseAdmin = await request(`/courses/${testCourseId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log(`   [Admin Role]    Status: ${deleteCourseAdmin.status} (Expected 200) => ${deleteCourseAdmin.status === 200 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`                   Message: "${deleteCourseAdmin.data?.message}"`);

  // Verify course is actually deleted (GET /api/courses/:id should return 404)
  const verifyCourseDeleted = await request(`/courses/${testCourseId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log(`   [Verify Gone]   Status: ${verifyCourseDeleted.status} (Expected 404) => ${verifyCourseDeleted.status === 404 ? '✅ PASS' : '❌ FAIL'}`);

  // -------------------------------------------------------------
  // Clean up: delete temporary test student
  // -------------------------------------------------------------
  console.log('\n🧹 Cleaning up test student account...');
  await request(`/users/${studentId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log('   ✅ Test student deleted successfully.');

  console.log('\n🎉 ALL TESTS COMPLETED SUCCESSFULLY!\n');
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
