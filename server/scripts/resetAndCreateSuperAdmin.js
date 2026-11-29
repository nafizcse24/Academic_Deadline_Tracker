const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const AcademicTask = require('../models/AcademicTask');
const Question = require('../models/Question');
const Notification = require('../models/Notification');
const AdminActivityLog = require('../models/AdminActivityLog');
const StudentTaskProgress = require('../models/StudentTaskProgress');
const TaskDraft = require('../models/TaskDraft');

dotenv.config();

/**
 * Wipe all collections in the database and provision a fresh Super Admin account.
 * Override defaults via env vars:
 *   SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_USERNAME, SUPER_ADMIN_ROLL, SUPER_ADMIN_PASSWORD
 */
const resetAllDataAndCreateSuperAdmin = async () => {
  const superAdminData = {
    name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
    email: (process.env.SUPER_ADMIN_EMAIL || 'superadmin@tracker.com').toLowerCase().trim(),
    username: (process.env.SUPER_ADMIN_USERNAME || 'superadmin').toLowerCase().trim(),
    universityRoll: (process.env.SUPER_ADMIN_ROLL || 'SUPERADMIN').toUpperCase().trim(),
    password: process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin123!',
    role: 'super_admin',
    isActive: true,
  };

  if (!process.env.MONGODB_URI) {
    console.error('Error: MONGODB_URI environment variable is missing.');
    process.exit(1);
  }

  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log(`Connected to ${mongoose.connection.host}`);

    // Delete all documents across all collections
    const results = await Promise.all([
      TaskDraft.deleteMany({}),
      StudentTaskProgress.deleteMany({}),
      Notification.deleteMany({}),
      AdminActivityLog.deleteMany({}),
      Question.deleteMany({}),
      AcademicTask.deleteMany({}),
      Course.deleteMany({}),
      User.deleteMany({}),
    ]);

    const labels = [
      'TaskDraft',
      'StudentTaskProgress',
      'Notification',
      'AdminActivityLog',
      'Question',
      'AcademicTask',
      'Course',
      'User',
    ];
    console.log('Cleared existing data:');
    labels.forEach((label, i) => {
      console.log(`  - ${label}: ${results[i].deletedCount} removed`);
    });

    // Create fresh Super Admin account (pre-save hook hashes password with bcrypt)
    const superAdmin = await User.create(superAdminData);

    console.log('\n====================================================');
    console.log('Database reset complete. Super Admin created:');
    console.log(`  ID:              ${superAdmin._id}`);
    console.log(`  Name:            ${superAdmin.name}`);
    console.log(`  Email:           ${superAdmin.email}`);
    console.log(`  Username:        ${superAdmin.username}`);
    console.log(`  University Roll: ${superAdmin.universityRoll}`);
    console.log(`  Password:        ${superAdminData.password}`);
    console.log(`  Role:            ${superAdmin.role}`);
    console.log('====================================================');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Failed to reset database and create Super Admin:', err.message);
    process.exit(1);
  }
};

resetAllDataAndCreateSuperAdmin();
