const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Course = require('../models/Course');
const AcademicTask = require('../models/AcademicTask');
const AdminActivityLog = require('../models/AdminActivityLog');

dotenv.config();

/**
 * Script to remove demo accounts and set up / verify the Super Admin account.
 * Default credentials:
 *   Identifier: superadmin (or superadmin@tracker.com)
 *   Password:   SuperAdmin123!
 */
const setupSuperAdmin = async () => {
  const superAdminData = {
    name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
    email: (process.env.SUPER_ADMIN_EMAIL || 'superadmin@tracker.com').toLowerCase().trim(),
    username: (process.env.SUPER_ADMIN_USERNAME || 'superadmin').toLowerCase().trim(),
    universityRoll: (process.env.SUPER_ADMIN_ROLL || 'SUPERADMIN').toUpperCase().trim(),
    password: process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin123!',
    role: 'super_admin',
    isActive: true,
  };

  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is missing.');
    }

    console.log('Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas.');

    // 1. Remove demo student accounts
    console.log('Removing demo student accounts...');
    const demoStudent = await User.findOne({
      $or: [
        { email: 'student@tracker.com' },
        { username: 'nafiz' },
        { universityRoll: '202401' },
      ],
    });

    if (demoStudent) {
      // Clean up notifications for this demo student
      await Notification.deleteMany({ recipient: demoStudent._id });
      await User.deleteOne({ _id: demoStudent._id });
      console.log(`Deleted demo student account: ${demoStudent.email} (${demoStudent.username})`);
    } else {
      console.log('No demo student accounts found.');
    }

    // 2. Look for existing admin or super admin
    console.log('Provisioning Super Admin...');
    let adminUser = await User.findOne({
      $or: [
        { email: superAdminData.email },
        { username: superAdminData.username },
        { email: 'admin@tracker.com' },
        { username: 'admin' },
      ],
    });

    if (adminUser) {
      console.log(`Updating existing admin account (${adminUser.email}) to Super Admin...`);
      adminUser.name = superAdminData.name;
      adminUser.email = superAdminData.email;
      adminUser.username = superAdminData.username;
      adminUser.universityRoll = superAdminData.universityRoll;
      adminUser.role = 'super_admin';
      adminUser.isActive = true;
      adminUser.password = superAdminData.password; // Triggers pre-save bcrypt hash
      await adminUser.save();
      console.log(`Super Admin updated successfully (ID: ${adminUser._id})`);
    } else {
      console.log('Creating new Super Admin account...');
      adminUser = await User.create(superAdminData);
      console.log(`Super Admin created successfully (ID: ${adminUser._id})`);
    }

    // Ensure all existing tasks and courses reference this super admin
    await Course.updateMany({}, { createdBy: adminUser._id });
    await AcademicTask.updateMany({}, { createdBy: adminUser._id });

    // Log the action
    await AdminActivityLog.create({
      admin: adminUser._id,
      action: 'SETUP_SUPER_ADMIN',
      entityType: 'User',
      entityId: adminUser._id,
      details: {
        email: adminUser.email,
        username: adminUser.username,
        role: adminUser.role,
      },
    });

    console.log('====================================================');
    console.log('🎉 Super Admin Credentials Provisioned Successfully:');
    console.log(`   Name:            ${superAdminData.name}`);
    console.log(`   Email:           ${superAdminData.email}`);
    console.log(`   Username:        ${superAdminData.username}`);
    console.log(`   University Roll: ${superAdminData.universityRoll}`);
    console.log(`   Password:        ${superAdminData.password}`);
    console.log(`   Role:            ${superAdminData.role}`);
    console.log('====================================================');

    process.exit(0);
  } catch (err) {
    console.error('Failed to setup Super Admin:', err);
    process.exit(1);
  }
};

setupSuperAdmin();
