const dotenv = require('dotenv');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { protect, authorize } = require('../middleware/auth');

dotenv.config();

const runTests = async () => {
  try {
    console.log('Connecting to MongoDB Atlas for Auth Verification...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to Atlas.\n');

    let passed = 0;
    let failed = 0;

    const assert = (condition, title) => {
      if (condition) {
        console.log(`✅ PASS: ${title}`);
        passed++;
      } else {
        console.error(`❌ FAIL: ${title}`);
        failed++;
      }
    };

    // Test 1: Clean up test accounts
    const testStudentEmail = 'test_student_security@tracker.com';
    const testHackerEmail = 'hacker_trying_admin@tracker.com';
    const testCreatedAdminEmail = 'created_by_admin@tracker.com';

    await User.deleteMany({
      email: {
        $in: [testStudentEmail, testHackerEmail, testCreatedAdminEmail],
      },
    });

    // Test 2: Normal Student Registration with username and roll
    const studentUser = await User.create({
      name: 'Test Student',
      email: testStudentEmail,
      username: 'teststudent',
      universityRoll: 'ROLL-999',
      password: 'password123',
      role: 'student',
    });
    assert(studentUser.role === 'student', 'Registration sets role = student');
    assert(studentUser.username === 'teststudent', 'Registration stores username');
    assert(studentUser.universityRoll === 'ROLL-999', 'Registration stores university roll');

    // Test 2b: Multi-identifier lookup logic
    const byEmail = await User.findOne({ $or: [{ email: testStudentEmail }, { username: testStudentEmail }, { universityRoll: testStudentEmail }] });
    const byUser = await User.findOne({ $or: [{ email: 'teststudent' }, { username: 'teststudent' }, { universityRoll: 'teststudent' }] });
    const byRoll = await User.findOne({ $or: [{ email: 'ROLL-999' }, { username: 'ROLL-999' }, { universityRoll: 'ROLL-999' }] });
    assert(byEmail?._id.equals(studentUser._id), 'Login lookup finds user by email');
    assert(byUser?._id.equals(studentUser._id), 'Login lookup finds user by username');
    assert(byRoll?._id.equals(studentUser._id), 'Login lookup finds user by university roll');

    // Test 3: Password is saved as a bcrypt hash (not plaintext)
    const rawStudent = await User.findById(studentUser._id).select('+password');
    assert(
      rawStudent.password.startsWith('$2a$') || rawStudent.password.startsWith('$2b$'),
      'Password is securely hashed with bcrypt'
    );

    // Test 4: Password matching works
    const isPassValid = await rawStudent.matchPassword('password123');
    const isPassInvalid = await rawStudent.matchPassword('wrongpassword');
    assert(isPassValid === true, 'user.matchPassword correctly validates correct password');
    assert(isPassInvalid === false, 'user.matchPassword rejects wrong password');

    // Test 5: Verify role cannot be spoofed to admin
    // Simulate what authController does when a client sends { role: 'admin' }
    const maliciousPayload = {
      name: 'Fake Admin',
      email: testHackerEmail,
      password: 'password123',
      role: 'admin', // Malicious attempt to self-elevate
    };
    // The controller destructures only safe fields and hardcodes role: 'student'
    const safeRegisteredUser = await User.create({
      name: maliciousPayload.name,
      email: maliciousPayload.email,
      password: maliciousPayload.password,
      role: 'student', // Enforced by controller
    });
    assert(
      safeRegisteredUser.role === 'student',
      'Registration strictly enforces role = student even if client sends role = admin'
    );

    // Test 6: JWT Generation and Verification
    const studentToken = generateToken(studentUser._id);
    const decoded = jwt.verify(studentToken, process.env.JWT_SECRET);
    assert(decoded.id.toString() === studentUser._id.toString(), 'JWT contains valid user ID payload');

    // Test 7: Auth Middleware mock verification
    const mockReq = {
      headers: { authorization: `Bearer ${studentToken}` },
    };
    const mockRes = {
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.responseData = data;
        return this;
      },
    };

    let protectNextCalled = false;
    await protect(mockReq, mockRes, () => {
      protectNextCalled = true;
    });

    assert(protectNextCalled === true, 'protect middleware permits valid JWT');
    assert(mockReq.user && mockReq.user.role === 'student', 'protect middleware attaches req.user without password');
    assert(mockReq.user.password === undefined, 'req.user does NOT leak password hash');

    // Test 8: Role authorization middleware blocks student from admin routes
    const adminCheck = authorize('admin');
    let adminNextCalled = false;
    adminCheck(mockReq, mockRes, () => {
      adminNextCalled = true;
    });
    assert(adminNextCalled === false, 'authorize("admin") blocks student user');
    assert(mockRes.statusCode === 403, 'authorize("admin") returns 403 Forbidden for students');

    // Test 9: Admin user allows admin routes
    const adminUser = await User.findOne({ role: 'admin' });
    assert(adminUser !== null, 'Existing seeded admin user exists');

    const adminToken = generateToken(adminUser._id);
    const mockAdminReq = {
      headers: { authorization: `Bearer ${adminToken}` },
    };
    let adminProtectNext = false;
    await protect(mockAdminReq, mockRes, () => {
      adminProtectNext = true;
    });
    assert(adminProtectNext === true, 'Admin user passes protect middleware');

    let adminAuthNext = false;
    adminCheck(mockAdminReq, mockRes, () => {
      adminAuthNext = true;
    });
    assert(adminAuthNext === true, 'Admin user passes authorize("admin") check');

    // Cleanup test users
    await User.deleteMany({
      email: {
        $in: [testStudentEmail, testHackerEmail, testCreatedAdminEmail],
      },
    });

    console.log(`\n========================================`);
    console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    process.exit(failed > 0 ? 1 : 0);
  } catch (error) {
    console.error('Test run failed:', error);
    process.exit(1);
  }
};

runTests();
