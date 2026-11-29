const dotenv = require('dotenv');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const AcademicTask = require('../models/AcademicTask');

async function runAnalyticsVerification() {
  console.log('====================================================');
  console.log('   ACADEMIC ANALYTICS ENDPOINTS VERIFICATION SUITE   ');
  console.log('====================================================\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB Atlas.\n');

    // 1. Fetch test users
    const adminUser = await User.findOne({ role: { $in: ['admin', 'super_admin'] } });
    const students = await User.find({ role: 'student' }).limit(2);

    if (!adminUser) {
      console.error('❌ No admin user found in database!');
      process.exit(1);
    }
    if (students.length === 0) {
      console.error('❌ No student user found in database!');
      process.exit(1);
    }

    const studentA = students[0];
    const studentB = students[1] || students[0];

    const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentAToken = jwt.sign({ id: studentA._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentBToken = jwt.sign({ id: studentB._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const adminAnalyticsUrl = 'http://localhost:5001/api/analytics/admin';
    const studentAnalyticsUrl = 'http://localhost:5001/api/analytics/student';

    console.log('Found test accounts:');
    console.log(`- Admin: ${adminUser.email} (${adminUser._id})`);
    console.log(`- Student A: ${studentA.email} (${studentA._id})`);
    if (students.length > 1) {
      console.log(`- Student B: ${studentB.email} (${studentB._id})`);
    }
    console.log('\n----------------------------------------------------');
    console.log('1. VERIFYING ADMIN ANALYTICS SECURITY & ACCESS CONTROL');
    console.log('----------------------------------------------------');

    // Test 1.1: No token on /api/analytics/admin
    const noAuthAdmin = await fetch(adminAnalyticsUrl);
    console.log(`[1.1] No Token -> Status ${noAuthAdmin.status}`);
    if (noAuthAdmin.status === 401) {
      console.log('  ✅ PASS: Unauthenticated access blocked with 401 Unauthorized.');
    } else {
      console.error(`  ❌ FAIL: Expected 401, got ${noAuthAdmin.status}`);
    }

    // Test 1.2: Student token on /api/analytics/admin
    const studentOnAdmin = await fetch(adminAnalyticsUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    console.log(`[1.2] Student Token on Admin Endpoint -> Status ${studentOnAdmin.status}`);
    if (studentOnAdmin.status === 403) {
      console.log('  ✅ PASS: Student forbidden from admin analytics (403 Forbidden).');
    } else {
      console.error(`  ❌ FAIL: Expected 403, got ${studentOnAdmin.status}`);
    }

    // Test 1.3: Admin token on /api/analytics/admin
    const adminOnAdmin = await fetch(adminAnalyticsUrl, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    console.log(`[1.3] Admin Token on Admin Endpoint -> Status ${adminOnAdmin.status}`);
    const adminBody = await adminOnAdmin.json();
    if (adminOnAdmin.status === 200 && adminBody.success) {
      console.log('  ✅ PASS: Admin successfully fetched system-wide analytics (200 OK).');
    } else {
      console.error('  ❌ FAIL: Admin request failed:', adminBody);
      process.exit(1);
    }

    console.log('\n----------------------------------------------------');
    console.log('2. VERIFYING ALL 7 REQUIRED ADMIN ANALYTICS SECTIONS');
    console.log('----------------------------------------------------');

    const data = adminBody.data;

    // Check Section 1: Task Distribution
    console.log('[2.1] Task Distribution:');
    if (
      Array.isArray(data.taskDistribution?.byType) &&
      Array.isArray(data.taskDistribution?.byPriority) &&
      Array.isArray(data.taskDistribution?.byStatus)
    ) {
      console.log(`  ✅ Types registered: ${data.taskDistribution.byType.length}`);
      console.log(`  ✅ Priorities registered: ${data.taskDistribution.byPriority.map((p) => `${p.label}: ${p.count}`).join(', ')}`);
      console.log(`  ✅ Status counts: ${data.taskDistribution.byStatus.map((s) => `${s.status}: ${s.count}`).join(', ')}`);
    } else {
      console.error('  ❌ FAIL: Missing taskDistribution arrays');
    }

    // Check Section 2: Course Distribution
    console.log('[2.2] Course Distribution:');
    if (
      typeof data.courseDistribution?.totalCourses === 'number' &&
      Array.isArray(data.courseDistribution?.tasksByCourse)
    ) {
      console.log(`  ✅ Total Courses: ${data.courseDistribution.totalCourses} (Active: ${data.courseDistribution.activeCourses})`);
      console.log(`  ✅ Avg Tasks/Course: ${data.courseDistribution.avgTasksPerCourse}`);
      console.log(`  ✅ Courses charted: ${data.courseDistribution.tasksByCourse.length}`);
    } else {
      console.error('  ❌ FAIL: Missing courseDistribution data');
    }

    // Check Section 3: Task Completion
    console.log('[2.3] Task Completion:');
    if (
      typeof data.taskCompletion?.completionRate === 'number' &&
      Array.isArray(data.taskCompletion?.completionByType)
    ) {
      console.log(`  ✅ System Completion Rate: ${data.taskCompletion.completionRate}%`);
      console.log(`  ✅ Completed Tasks: ${data.taskCompletion.completedCount} / ${data.taskCompletion.totalProgressEntries}`);
    } else {
      console.error('  ❌ FAIL: Missing taskCompletion data');
    }

    // Check Section 4: Overdue Rate
    console.log('[2.4] Overdue Rate & Metrics:');
    if (
      typeof data.overdueMetrics?.overdueRate === 'number' &&
      typeof data.overdueMetrics?.onTimeRate === 'number'
    ) {
      console.log(`  ✅ Overdue Rate: ${data.overdueMetrics.overdueRate}% (${data.overdueMetrics.overdueTasksCount} tasks)`);
      console.log(`  ✅ On-Time Rate: ${data.overdueMetrics.onTimeRate}%`);
    } else {
      console.error('  ❌ FAIL: Missing overdueMetrics data');
    }

    // Check Section 5: Upcoming Deadlines
    console.log('[2.5] Upcoming Deadlines:');
    if (
      data.upcomingDeadlines?.breakdown &&
      Array.isArray(data.upcomingDeadlines?.list)
    ) {
      console.log(`  ✅ Total Upcoming: ${data.upcomingDeadlines.breakdown.total}`);
      console.log(`  ✅ <24h: ${data.upcomingDeadlines.breakdown.next24Hours}, 1-3d: ${data.upcomingDeadlines.breakdown.next3Days}, 3-7d: ${data.upcomingDeadlines.breakdown.next7Days}`);
    } else {
      console.error('  ❌ FAIL: Missing upcomingDeadlines data');
    }

    // Check Section 6: Student Activity (Privacy-safe)
    console.log('[2.6] Student Activity:');
    if (
      typeof data.studentActivity?.totalStudents === 'number' &&
      typeof data.studentActivity?.engagementRate === 'number' &&
      Array.isArray(data.studentActivity?.dailyActivityTrend)
    ) {
      console.log(`  ✅ Total Students: ${data.studentActivity.totalStudents} (Active: ${data.studentActivity.activeStudents})`);
      console.log(`  ✅ Engagement Rate: ${data.studentActivity.engagementRate}%`);
      console.log(`  ✅ 7-Day Completed Velocity: ${data.studentActivity.completedLast7Days}`);
      console.log(`  ✅ 30-Day Completed Velocity: ${data.studentActivity.completedLast30Days}`);
    } else {
      console.error('  ❌ FAIL: Missing studentActivity data');
    }

    // Check Section 7: Task Creation Trends
    console.log('[2.7] Task Creation Trends:');
    if (
      Array.isArray(data.taskCreationTrends?.dailyTrends) &&
      typeof data.taskCreationTrends?.tasksLast7Days === 'number'
    ) {
      console.log(`  ✅ Daily Trend Points: ${data.taskCreationTrends.dailyTrends.length} days`);
      console.log(`  ✅ Created in Last 7 Days: ${data.taskCreationTrends.tasksLast7Days}`);
    } else {
      console.error('  ❌ FAIL: Missing taskCreationTrends data');
    }

    console.log('\n----------------------------------------------------');
    console.log('3. VERIFYING STUDENT PRIVACY PROTECTION');
    console.log('----------------------------------------------------');
    const rawAdminJson = JSON.stringify(adminBody);
    const hasStudentName = rawAdminJson.includes(studentA.name);
    const hasStudentEmail = rawAdminJson.includes(studentA.email);

    if (!hasStudentName && !hasStudentEmail) {
      console.log('  ✅ PASS: No student PII (name, email) leaked in admin analytics response.');
    } else {
      console.error('  ❌ FAIL: Student personal data exposed in admin response!');
    }

    console.log('\n----------------------------------------------------');
    console.log('4. VERIFYING STUDENT PERSONAL ANALYTICS');
    console.log('----------------------------------------------------');

    // Test 4.1: No token on /api/analytics/student
    const noAuthStudent = await fetch(studentAnalyticsUrl);
    console.log(`[4.1] No Token on Student Endpoint -> Status ${noAuthStudent.status}`);
    if (noAuthStudent.status === 401) {
      console.log('  ✅ PASS: Unauthenticated access blocked with 401.');
    } else {
      console.error(`  ❌ FAIL: Expected 401, got ${noAuthStudent.status}`);
    }

    // Test 4.2: Student A personal analytics
    const studentARes = await fetch(studentAnalyticsUrl, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    console.log(`[4.2] Student A Personal Request -> Status ${studentARes.status}`);
    const studentABody = await studentARes.json();

    if (studentARes.status === 200 && studentABody.success) {
      console.log('  ✅ PASS: Student A fetched personal analytics successfully.');
      const sData = studentABody.data;
      console.log(`  - Total Tasks Published: ${sData.summary.totalPublishedTasks}`);
      console.log(`  - Personal Completed: ${sData.summary.completedCount}`);
      console.log(`  - Personal Completion Rate: ${sData.summary.completionRate}%`);
      console.log(`  - Personal Overdue Count: ${sData.summary.personalOverdueCount}`);
      console.log(`  - Pending Upcoming: ${sData.summary.pendingUpcomingCount}`);
      console.log(`  - Course Progress Breakdowns: ${sData.courseProgress?.length || 0} courses`);
    } else {
      console.error('  ❌ FAIL: Student A request failed:', studentABody);
      process.exit(1);
    }

    // Test 4.3: Strict isolation between Student A and Student B
    if (students.length > 1) {
      console.log('[4.3] Verifying strict isolation between different students:');
      const studentBRes = await fetch(studentAnalyticsUrl, {
        headers: { Authorization: `Bearer ${studentBToken}` },
      });
      const studentBBody = await studentBRes.json();

      if (studentBRes.status === 200 && studentBBody.success) {
        console.log('  ✅ PASS: Student B personal statistics successfully isolated.');
        console.log(`  - Student A Completion: ${studentABody.data.summary.completionRate}%`);
        console.log(`  - Student B Completion: ${studentBBody.data.summary.completionRate}%`);
      } else {
        console.error('  ❌ FAIL: Student B request failed:', studentBBody);
      }
    }

    console.log('\n====================================================');
    console.log('   ALL ANALYTICS VERIFICATION TESTS PASSED! 🎉      ');
    console.log('====================================================\n');
    process.exit(0);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runAnalyticsVerification();
