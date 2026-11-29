const dotenv = require('dotenv');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Notification = require('../models/Notification');
const AcademicTask = require('../models/AcademicTask');
const Course = require('../models/Course');

const assert = (condition, title) => {
  if (condition) {
    console.log(`✅ PASS: ${title}`);
  } else {
    console.error(`❌ FAIL: ${title}`);
    process.exit(1);
  }
};

async function runTests() {
  console.log('=== VERIFYING ADMIN-CONTROLLED NOTIFICATION SYSTEM ===\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas.\n');

    // 1. Setup Admin, Student A, and Student B
    const adminUser = await User.findOne({ role: { $in: ['admin', 'super_admin'] } });
    const students = await User.find({ role: 'student' }).limit(2);

    assert(adminUser, 'Admin user exists in database');
    assert(students.length >= 2, 'At least 2 student users exist for targeted isolation tests');

    const studentA = students[0];
    const studentB = students[1];

    const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentAToken = jwt.sign({ id: studentA._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentBToken = jwt.sign({ id: studentB._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const baseUrl = 'http://localhost:5001/api/notifications';

    // ─── TEST 1: Strict RBAC Protection ──────────────────────────────────────────
    console.log('\n--- TEST 1: Role-Based Access Control (RBAC) ---');

    // 1a. Student trying to create announcement
    const studentCreateRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentAToken}`,
      },
      body: JSON.stringify({
        title: 'Unauthorized Student Announcement',
        message: 'This should fail',
        type: 'class_notice',
      }),
    });
    assert(studentCreateRes.status === 403, 'Student cannot create announcements (403 Forbidden)');

    // 1b. No token
    const noAuthRes = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'No auth', message: 'Fail' }),
    });
    assert(noAuthRes.status === 401, 'Unauthenticated create blocked (401 Unauthorized)');

    // ─── TEST 2: Admin Creates Broadcast Announcement ────────────────────────────
    console.log('\n--- TEST 2: Admin Creates Broadcast Announcement (All Students) ---');

    const broadcastRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'Campus Spring Break Schedule',
        message: 'Classes will be suspended next week for spring break.',
        type: 'system_announcement',
        targetType: 'all',
      }),
    });

    assert(broadcastRes.status === 201, 'Admin broadcast request succeeded with 201 Created');
    const broadcastData = await broadcastRes.json();
    const broadcastNotifId = broadcastData.data._id;
    assert(broadcastNotifId, 'Broadcast announcement created with ID in Atlas');

    // ─── TEST 3: Admin Creates Targeted Announcement for Student A Only ─────────
    console.log('\n--- TEST 3: Admin Targets Selected Student ---');

    const targetedRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'Special Honors Examination Alert',
        message: 'You have been selected for the honors math examination.',
        type: 'exam_announcement',
        targetType: 'selected',
        recipients: [studentA._id],
      }),
    });

    assert(targetedRes.status === 201, 'Targeted announcement created with 201 Created');
    const targetedData = await targetedRes.json();
    const targetedNotifId = targetedData.data._id;

    // ─── TEST 4: Student Visibility & Isolation ─────────────────────────────────
    console.log('\n--- TEST 4: Student Visibility & Targeted Isolation ---');

    // Fetch for Student A
    const resStudentA = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const dataStudentA = await resStudentA.json();
    const studentANotifIds = (dataStudentA.data || []).map((n) => n._id);

    assert(studentANotifIds.includes(broadcastNotifId), 'Student A sees broadcast announcement');
    assert(studentANotifIds.includes(targetedNotifId), 'Student A sees their targeted announcement');

    // Fetch for Student B
    const resStudentB = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentBToken}` },
    });
    const dataStudentB = await resStudentB.json();
    const studentBNotifIds = (dataStudentB.data || []).map((n) => n._id);

    assert(studentBNotifIds.includes(broadcastNotifId), 'Student B sees broadcast announcement');
    assert(!studentBNotifIds.includes(targetedNotifId), 'Student B does NOT see announcement targeted to Student A');

    // ─── TEST 5: Scheduled Announcements ─────────────────────────────────────────
    console.log('\n--- TEST 5: Future Scheduled Announcements ---');

    const futureDate = new Date(Date.now() + 86400000 * 7).toISOString(); // 7 days in future
    const scheduledRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'Future Secret Exam Schedule',
        message: 'This should not be visible to students yet.',
        type: 'exam_announcement',
        targetType: 'all',
        scheduledFor: futureDate,
      }),
    });

    const scheduledData = await scheduledRes.json();
    const scheduledNotifId = scheduledData.data._id;

    // Admin should see it
    const adminListRes = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminListData = await adminListRes.json();
    const adminIds = adminListData.data.map((n) => n._id);
    assert(adminIds.includes(scheduledNotifId), 'Admin can view future scheduled announcement');

    // Student A should NOT see it yet
    const studentCheckRes = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const studentCheckData = await studentCheckRes.json();
    const studentCheckIds = studentCheckData.data.map((n) => n._id);
    assert(!studentCheckIds.includes(scheduledNotifId), 'Students CANNOT see future scheduled announcement before release date');

    // ─── TEST 6: Student Mark As Read & Independent Read Status ──────────────────
    console.log('\n--- TEST 6: Student Marking Notifications Read ---');

    // Student A marks broadcast as read
    const markReadRes = await fetch(`${baseUrl}/${broadcastNotifId}/read`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentAToken}`,
      },
    });
    assert(markReadRes.status === 200, 'Student A marks broadcast announcement as read (200 OK)');

    // Verify Student A sees it as read
    const resAAfterRead = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const dataAAfterRead = await resAAfterRead.json();
    const notifForA = dataAAfterRead.data.find((n) => n._id === broadcastNotifId);
    assert(notifForA.isRead === true, 'Notification is marked read for Student A');

    // Verify Student B still sees it as UNREAD (isolation of read receipts)
    const resBAfterRead = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentBToken}` },
    });
    const dataBAfterRead = await resBAfterRead.json();
    const notifForB = dataBAfterRead.data.find((n) => n._id === broadcastNotifId);
    assert(notifForB.isRead === false, 'Notification remains UNREAD for Student B (isolated personal read state)');

    // ─── TEST 7: Admin Disable / Re-enable Toggle ────────────────────────────────
    console.log('\n--- TEST 7: Admin Disables and Enables Announcement ---');

    // Admin disables broadcast
    const disableRes = await fetch(`${baseUrl}/${broadcastNotifId}/toggle`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert(disableRes.status === 200, 'Admin disables announcement (200 OK)');

    // Student A should no longer see it
    const resAfterDisable = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const dataAfterDisable = await resAfterDisable.json();
    const idsAfterDisable = dataAfterDisable.data.map((n) => n._id);
    assert(!idsAfterDisable.includes(broadcastNotifId), 'Disabled announcement is hidden from student feeds');

    // Admin re-enables it
    const enableRes = await fetch(`${baseUrl}/${broadcastNotifId}/toggle`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: true }),
    });
    assert(enableRes.status === 200, 'Admin re-enables announcement (200 OK)');

    // ─── TEST 8: Task Deadline Change Notification Hook ──────────────────────────
    console.log('\n--- TEST 8: Academic Task Deadline Change Notification Hook ---');

    // Find an academic task
    const sampleTask = await AcademicTask.findOne({ status: 'published' });
    if (sampleTask) {
      const newDeadline = new Date(Date.now() + 86400000 * 10).toISOString();

      const taskUpdateRes = await fetch(`http://localhost:5001/api/tasks/${sampleTask._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          deadline: newDeadline,
          notifyStudents: true,
        }),
      });

      assert(taskUpdateRes.status === 200, 'Task deadline updated with notifyStudents: true');

      // Verify that a notification of type deadline_changed was created
      const deadlineNotif = await Notification.findOne({
        relatedTask: sampleTask._id,
        type: 'deadline_changed',
      }).sort({ createdAt: -1 });

      assert(deadlineNotif, 'Official "deadline_changed" notification created in Atlas');
      console.log(`  ✓ Generated notice title: "${deadlineNotif.title}"`);
      console.log(`  ✓ Generated notice message: "${deadlineNotif.message}"`);

      // Clean up test deadline notification
      if (deadlineNotif) await Notification.findByIdAndDelete(deadlineNotif._id);
    }

    // ─── TEST 9: Admin Deletes Announcement ──────────────────────────────────────
    console.log('\n--- TEST 9: Admin Deletes Announcement ---');

    const deleteRes = await fetch(`${baseUrl}/${broadcastNotifId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(deleteRes.status === 200, 'Admin deleted announcement (200 OK)');

    const notifInDb = await Notification.findById(broadcastNotifId);
    assert(!notifInDb, 'Announcement permanently removed from Atlas');

    // Clean up remaining test notifications
    await Notification.findByIdAndDelete(targetedNotifId);
    await Notification.findByIdAndDelete(scheduledNotifId);

    console.log('\n🎉 ALL NOTIFICATION SYSTEM VERIFICATION TESTS PASSED SUCCESSFULLY!\n');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Test error:', err);
    process.exit(1);
  }
}

runTests();
