const mongoose = require('mongoose');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: require('path').join(__dirname, '../.env') });

const BASE_URL = 'http://localhost:5001';

async function testAIFeatures() {
  console.log('====================================================');
  console.log('   AI WORKFLOW & AUTHORIZATION TEST SUITE           ');
  console.log('====================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  const User = require('../models/User');
  const Course = require('../models/Course');
  const AcademicTask = require('../models/AcademicTask');
  const Question = require('../models/Question');
  const TaskDraft = require('../models/TaskDraft');
  const AdminActivityLog = require('../models/AdminActivityLog');

  const timestamp = Date.now();
  const studentEmail = `ai_test_student_${timestamp}@example.com`;
  const adminEmail = `ai_test_admin_${timestamp}@example.com`;
  const testPassword = 'Password123!';

  console.log('[Setup] Creating test Student, Admin, and Course...');

  const studentUser = await User.create({
    name: 'AI Test Student',
    email: studentEmail,
    password: testPassword,
    role: 'student',
    isActive: true,
  });
  const tokenStudent = jwt.sign({ id: studentUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

  const adminUser = await User.create({
    name: 'AI Test Admin',
    email: adminEmail,
    password: testPassword,
    role: 'admin',
    isActive: true,
  });
  const tokenAdmin = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

  const testCourse = await Course.create({
    courseCode: `AI${String(timestamp).slice(-3)}`,
    courseName: 'Artificial Intelligence Systems',
    teacher: 'Prof. Ada Lovelace',
    isActive: true,
    createdBy: adminUser._id,
  });

  const results = [];
  async function testCase(name, fn) {
    process.stdout.write(`Testing: ${name}... `);
    try {
      const res = await fn();
      results.push({ name, ...res });
      if (res.passed) {
        console.log(`\x1b[32mPASS\x1b[0m (Status: ${res.status || 'N/A'})`);
      } else {
        console.log(`\x1b[31mFAIL\x1b[0m - ${res.reason} (Status: ${res.status})`);
      }
    } catch (err) {
      results.push({ name, passed: false, reason: err.message });
      console.log(`\x1b[31mERROR\x1b[0m - ${err.message}`);
    }
  }

  // --------------------------------------------------------------------------
  // 1. STUDENT RBAC BLOCK TESTS (Students must NEVER access AI Draft workflows)
  // --------------------------------------------------------------------------
  console.log('\n--- 1. RBAC SECURITY CHECKS (STUDENT ACCESS DENIED) ---');

  await testCase('Student attempts POST /api/ai/parse-document (Must be 403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/parse-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenStudent}`,
      },
      body: JSON.stringify({
        text: 'Assignment 1: Neural Networks. Due: 2026-11-01.',
      }),
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student' : 'Blocked with 403 Forbidden',
    };
  });

  await testCase('Student attempts GET /api/ai/drafts (Must be 403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/drafts`, {
      headers: { Authorization: `Bearer ${tokenStudent}` },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student' : 'Blocked with 403 Forbidden',
    };
  });

  let createdDraftId = null;

  // --------------------------------------------------------------------------
  // 2. ADMIN AI EXTRACTION TO DRAFT TASK
  // --------------------------------------------------------------------------
  console.log('\n--- 2. ADMIN AI DOCUMENT PARSING TO DRAFT ---');

  const sampleAssignmentText = `
Department of Computer Science & Engineering
Course: ${testCourse.courseCode} - ${testCourse.courseName}
Assignment 2: Deep Learning Models & Convolutional Networks
Due Date: 2026-11-15 23:59:00
Priority: High

Instructions: Complete all questions in PyTorch or NumPy. Show all derivation steps.

Question 1: Convolution Operations & Pooling [15 marks]
Explain the difference between valid and same padding. Compute output dimensions for a 32x32x3 input convolved with a 5x5 kernel with stride 2.

Question 2: Backpropagation in Recurrent Cells [20 marks]
Derive the gradient update formula for hidden state h_t across time steps. Explain vanishing gradients.

Question 3: Mini-Project Implementation [25 marks]
Train a CNN model on Fashion-MNIST. Report validation accuracy, confusion matrix, and training curves.
`;

  await testCase('Admin parses document via POST /api/ai/parse-document', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/parse-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        fileName: 'Deep_Learning_Assignment_2.pdf',
        text: sampleAssignmentText,
        courseId: testCourse._id,
      }),
    });
    const data = await res.json();
    createdDraftId = data.data?._id;

    const hasTitle = Boolean(data.data?.extractedData?.title);
    const questionsCount = (data.data?.extractedData?.questions || []).length;
    const isPending = data.data?.status === 'pending_review';

    return {
      passed: res.status === 200 && isPending && questionsCount >= 2 && hasTitle,
      status: res.status,
      reason: `Parsed draft ${createdDraftId} with ${questionsCount} questions (status: ${data.data?.status})`,
    };
  });

  // Verify AI did NOT directly create an AcademicTask!
  await testCase('Verify AI did NOT create an official AcademicTask directly', async () => {
    const taskCount = await AcademicTask.countDocuments({ course: testCourse._id });
    return {
      passed: taskCount === 0,
      status: 200,
      reason: taskCount === 0 ? 'Confirmed: Zero official tasks created by AI parser' : `CRITICAL: ${taskCount} tasks created directly!`,
    };
  });

  // --------------------------------------------------------------------------
  // 3. ADMIN REVIEW & EDIT DRAFT
  // --------------------------------------------------------------------------
  console.log('\n--- 3. ADMIN DRAFT REVIEW & MODIFICATION ---');

  await testCase('Admin fetches draft via GET /api/ai/drafts/:id', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/drafts/${createdDraftId}`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const data = await res.json();
    return {
      passed: res.status === 200 && data.data?._id === createdDraftId,
      status: res.status,
      reason: 'Draft fetched successfully',
    };
  });

  await testCase('Admin updates draft fields via PUT /api/ai/drafts/:id', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/drafts/${createdDraftId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        title: 'Deep Learning Models & CNNs (Reviewed by Admin)',
        priority: 'high',
        deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      }),
    });
    const data = await res.json();
    const updatedTitle = data.data?.extractedData?.title;
    return {
      passed: res.status === 200 && updatedTitle?.includes('Reviewed by Admin'),
      status: res.status,
      reason: `Title updated to: '${updatedTitle}'`,
    };
  });

  // Student tries to approve the draft (Must be 403 Forbidden)
  await testCase('Student attempts POST /api/ai/drafts/:id/approve (Must be 403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/drafts/${createdDraftId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenStudent}`,
      },
    });
    return {
      passed: res.status === 403,
      status: res.status,
      reason: res.status !== 403 ? 'Did not block student from approving' : 'Blocked with 403 Forbidden',
    };
  });

  // --------------------------------------------------------------------------
  // 4. ADMIN APPROVAL & OFFICIAL TASK CREATION
  // --------------------------------------------------------------------------
  console.log('\n--- 4. ADMIN APPROVAL WORKFLOW (OFFICIAL TASK PUBLICATION) ---');

  let approvedTaskId = null;
  await testCase('Admin approves draft via POST /api/ai/drafts/:id/approve', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/drafts/${createdDraftId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        course: testCourse._id,
        notifyStudents: false, // Don't spam notifications in test
      }),
    });
    const data = await res.json();
    approvedTaskId = data.data?.task?._id;

    // Check draft status is now approved
    const updatedDraft = await TaskDraft.findById(createdDraftId);

    // Check official task was created in DB
    const officialTask = await AcademicTask.findById(approvedTaskId);

    // Check Question records were created
    const questions = await Question.find({ task: approvedTaskId });

    const passed =
      res.status === 201 &&
      Boolean(officialTask) &&
      officialTask.status === 'published' &&
      updatedDraft.status === 'approved' &&
      questions.length >= 2;

    return {
      passed,
      status: res.status,
      reason: passed
        ? `Official Task ${approvedTaskId} published with ${questions.length} questions`
        : 'Failed to create official task or questions',
    };
  });

  // Verify Admin Activity Log recorded the approval
  await testCase('Admin Activity Log recorded Task created from AI draft', async () => {
    const log = await AdminActivityLog.findOne({
      adminId: adminUser._id,
      $or: [
        { targetId: approvedTaskId },
        { targetId: new mongoose.Types.ObjectId(approvedTaskId) },
      ],
    });
    return {
      passed: Boolean(log),
      status: 200,
      reason: log ? `Logged action: '${log.action}' on ${log.targetType} (${log.description})` : 'Log not found',
    };
  });

  // Now student can view the approved official task
  await testCase('Student can now view the published official task on GET /api/tasks', async () => {
    const res = await fetch(`${BASE_URL}/api/tasks?course=${testCourse._id}`, {
      headers: { Authorization: `Bearer ${tokenStudent}` },
    });
    const data = await res.json();
    const foundTask = (data.data || []).find((t) => t._id.toString() === approvedTaskId.toString());
    return {
      passed: res.status === 200 && Boolean(foundTask),
      status: res.status,
      reason: foundTask ? `Student successfully sees published task '${foundTask.title}'` : 'Task not found by student',
    };
  });

  // --------------------------------------------------------------------------
  // 5. STUDENT AI FEATURES: STUDY PLAN, TASK BREAKDOWN, ACADEMIC ASSISTANT
  // --------------------------------------------------------------------------
  console.log('\n--- 5. STUDENT AI FEATURES (ASSISTANCE & STUDY PLANNING) ---');

  await testCase('Student requests personalized study plan via GET /api/ai/study-plan', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/study-plan`, {
      headers: { Authorization: `Bearer ${tokenStudent}` },
    });
    const data = await res.json();
    const hasFocus = Array.isArray(data.data?.todayFocus);
    const hasPriority = Array.isArray(data.data?.priorityRecommendations);
    return {
      passed: res.status === 200 && hasFocus && hasPriority,
      status: res.status,
      reason: `Generated plan with ${data.data?.todayFocus?.length} focus blocks and ${data.data?.priorityRecommendations?.length} priority recommendations`,
    };
  });

  await testCase('Student requests task breakdown via POST /api/ai/breakdown-task', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/breakdown-task`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenStudent}`,
      },
      body: JSON.stringify({ taskId: approvedTaskId }),
    });
    const data = await res.json();
    const stepsCount = (data.data?.steps || []).length;
    return {
      passed: res.status === 200 && stepsCount > 0,
      status: res.status,
      reason: `Generated ${stepsCount} actionable steps (Estimated hours: ${data.data?.totalEstimatedHours})`,
    };
  });

  await testCase('Student asks Academic Assistant via POST /api/ai/academic-assistant', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/academic-assistant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenStudent}`,
      },
      body: JSON.stringify({
        message: 'How should I prepare for a Convolutional Neural Network class test?',
        context: { course: 'AI Systems' },
      }),
    });
    const data = await res.json();
    const hasReply = Boolean(data.data?.reply && data.data?.reply.length > 20);
    return {
      passed: res.status === 200 && hasReply,
      status: res.status,
      reason: `Assistant replied (${data.data?.reply?.slice(0, 60)}...)`,
    };
  });

  // --------------------------------------------------------------------------
  // 6. MALFORMED & EMPTY INPUT HANDLING RESILIENCE
  // --------------------------------------------------------------------------
  console.log('\n--- 6. INPUT SANITIZATION & ERROR RESILIENCE ---');

  await testCase('Admin sends empty document payload to /api/ai/parse-document (Must be 400)', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/parse-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({}),
    });
    return {
      passed: res.status === 400,
      status: res.status,
      reason: res.status === 400 ? 'Properly rejected empty payload with 400' : 'Did not return 400',
    };
  });

  await testCase('User sends empty message to /api/ai/academic-assistant (Must be 400)', async () => {
    const res = await fetch(`${BASE_URL}/api/ai/academic-assistant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenStudent}`,
      },
      body: JSON.stringify({ message: '' }),
    });
    return {
      passed: res.status === 400,
      status: res.status,
      reason: res.status === 400 ? 'Properly rejected empty message with 400' : 'Did not return 400',
    };
  });

  // Cleanup test artifacts
  console.log('\n[Cleanup] Removing temporary AI test records...');
  if (createdDraftId) await TaskDraft.findByIdAndDelete(createdDraftId);
  if (approvedTaskId) {
    await Question.deleteMany({ task: approvedTaskId });
    await AcademicTask.findByIdAndDelete(approvedTaskId);
  }
  await Course.findByIdAndDelete(testCourse._id);
  await AdminActivityLog.deleteMany({ adminId: adminUser._id });
  await User.deleteMany({ _id: { $in: [studentUser._id, adminUser._id] } });

  console.log('\n====================================================');
  const totalPassed = results.filter((r) => r.passed).length;
  console.log(`AI TEST SUMMARY: ${totalPassed} / ${results.length} PASSED`);
  console.log('====================================================');

  await mongoose.disconnect();
}

testAIFeatures().catch(console.error);
