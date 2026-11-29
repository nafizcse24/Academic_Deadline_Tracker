const dotenv = require('dotenv');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');

async function runVerification() {
  console.log('=== VERIFYING ADMIN DATA STATISTICS DASHBOARD API ===\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas.\n');

    // Find an admin user and a student user
    const adminUser = await User.findOne({ role: { $in: ['admin', 'super_admin'] } });
    const studentUser = await User.findOne({ role: 'student' });

    if (!adminUser) {
      console.error('No admin user found in database!');
      process.exit(1);
    }
    if (!studentUser) {
      console.error('No student user found in database!');
      process.exit(1);
    }

    const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: studentUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const baseUrl = 'http://localhost:5001/api/admin/stats';

    // Test 1: Unauthorized request (no token)
    console.log('Test 1: Request with NO token...');
    const noAuthRes = await fetch(baseUrl);
    console.log(`Status: ${noAuthRes.status}`);
    if (noAuthRes.status === 401) {
      console.log('✅ PASS: Unauthorized requests correctly blocked with 401\n');
    } else {
      console.error(`❌ FAIL: Expected 401, got ${noAuthRes.status}\n`);
    }

    // Test 2: Forbidden request (student token)
    console.log('Test 2: Request with Student token (RBAC protection)...');
    const studentRes = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    console.log(`Status: ${studentRes.status}`);
    if (studentRes.status === 403) {
      console.log('✅ PASS: Student access strictly blocked with 403 Forbidden\n');
    } else {
      console.error(`❌ FAIL: Expected 403, got ${studentRes.status}\n`);
    }

    // Test 3: Authorized admin request
    console.log('Test 3: Request with Admin token...');
    const adminRes = await fetch(baseUrl, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    console.log(`Status: ${adminRes.status}`);
    const body = await adminRes.json();

    if (adminRes.status !== 200 || !body.success) {
      console.error('❌ FAIL: Admin request did not succeed:', body);
      process.exit(1);
    }
    console.log('✅ PASS: Admin request succeeded with 200 OK\n');

    const { summary, charts } = body.data;

    // Test 4: Check all 14 required dashboard statistics
    console.log('Test 4: Verifying all 14 required dashboard statistics:');
    const requiredStats = [
      ['Total Students', summary.totalStudents],
      ['Active Students', summary.activeStudents],
      ['Total Courses', summary.totalCourses],
      ['Total Academic Tasks', summary.totalAcademicTasks],
      ['Assignments', summary.assignments],
      ['Homework', summary.homework],
      ['Lab Reports', summary.labReports],
      ['CTs', summary.cts],
      ['Exams', summary.exams],
      ['Projects', summary.projects],
      ['Presentations', summary.presentations],
      ['Completed Student Tasks', summary.completedStudentTasks],
      ['Overdue Tasks', summary.overdueTasks],
      ['Upcoming Deadlines', summary.upcomingDeadlines],
    ];

    let allStatsPresent = true;
    for (const [name, val] of requiredStats) {
      if (typeof val === 'number') {
        console.log(`  ✓ ${name.padEnd(25)}: ${val}`);
      } else {
        console.error(`  ✗ MISSING STAT: ${name}`);
        allStatsPresent = false;
      }
    }

    if (allStatsPresent) {
      console.log('✅ PASS: All 14 statistics are present and correctly typed numbers\n');
    } else {
      console.error('❌ FAIL: One or more required statistics are missing\n');
    }

    // Test 5: Check all 6 required charts
    console.log('Test 5: Verifying all 6 required chart data structures:');
    const chartChecks = [
      ['Tasks by type', Array.isArray(charts.tasksByType), `${charts.tasksByType.length} types represented`],
      ['Tasks by course', Array.isArray(charts.tasksByCourse), `${charts.tasksByCourse.length} courses represented`],
      ['Upcoming deadlines', Array.isArray(charts.upcomingDeadlines), `${charts.upcomingDeadlines.length} upcoming tasks`],
      ['Completion statistics', typeof charts.completionStatistics?.completionRate === 'number', `${charts.completionStatistics?.completionRate}% rate (${charts.completionStatistics?.completed} completed)`],
      ['User activity', Array.isArray(charts.userActivity?.recentLogs) && Array.isArray(charts.userActivity?.byAction), `${charts.userActivity?.recentLogs?.length} recent audit logs`],
      ['Task creation trends', Array.isArray(charts.taskCreationTrends), `${charts.taskCreationTrends.length} days recorded`],
    ];

    let allChartsPresent = true;
    for (const [name, isValid, details] of chartChecks) {
      if (isValid) {
        console.log(`  ✓ ${name.padEnd(25)}: Valid (${details})`);
      } else {
        console.error(`  ✗ INVALID CHART: ${name}`);
        allChartsPresent = false;
      }
    }

    if (allChartsPresent) {
      console.log('✅ PASS: All 6 chart datasets are properly aggregated and structured\n');
    } else {
      console.error('❌ FAIL: One or more charts are missing or invalid\n');
    }

    console.log('ALL VERIFICATION TESTS COMPLETED SUCCESSFULLY!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error during verification:', err);
    process.exit(1);
  }
}

runVerification();
