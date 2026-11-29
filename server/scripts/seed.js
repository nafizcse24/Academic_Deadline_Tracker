const dotenv = require('dotenv');
const mongoose = require('mongoose');
const { User, Course, AcademicTask, Question, Notification, AdminActivityLog } = require('../models');

dotenv.config();

const seedData = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not set in .env');
    }

    console.log('Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas.');

    console.log('Clearing old collections (no default courses or dummy tasks)...');
    await Promise.all([
      User.deleteMany({}),
      Course.deleteMany({}),
      AcademicTask.deleteMany({}),
      Question.deleteMany({}),
      Notification.deleteMany({}),
      AdminActivityLog.deleteMany({}),
    ]);
    console.log('Cleared existing data.');

    // 1. Create Super Admin User ONLY
    console.log('Creating Super Admin account...');
    const superAdmin = await User.create({
      name: 'Super Admin',
      email: 'superadmin@tracker.com',
      username: 'superadmin',
      universityRoll: 'SUPERADMIN',
      password: 'SuperAdmin123!',
      role: 'super_admin',
      isActive: true,
    });
    console.log('Super Admin provisioned: (username: superadmin / email: superadmin@tracker.com)');

    // 2. Log setup action
    await AdminActivityLog.create({
      admin: superAdmin._id,
      action: 'SYSTEM_INITIALIZATION',
      entityType: 'User',
      entityId: superAdmin._id,
      details: { message: 'Database initialized. Super Admin can add courses and tasks.' },
    });

    console.log('====================================================');
    console.log('✅ Initialization complete! No default courses generated.');
    console.log('   Super Admin can now create courses via Admin Panel.');
    console.log('====================================================');

    process.exit(0);
  } catch (error) {
    console.error('Initialization failed:', error);
    process.exit(1);
  }
};

seedData();
