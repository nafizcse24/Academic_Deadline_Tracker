const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

dotenv.config();

/**
 * Secure Server-Side CLI Script for provisioning Admin accounts.
 * Usage:
 *   node scripts/createAdmin.js "Admin Name" "admin@university.edu" "SuperSecret123"
 */
const createAdminCLI = async () => {
  const args = process.argv.slice(2);

  if (args.length < 3) {
    console.error('Usage: node scripts/createAdmin.js <name> <email> <password>');
    console.error('Example: node scripts/createAdmin.js "Chief Admin" "admin@tracker.com" "AdminPass123!"');
    process.exit(1);
  }

  const [name, email, password] = args;

  if (password.length < 6) {
    console.error('Error: Password must be at least 6 characters long.');
    process.exit(1);
  }

  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not defined.');
    }

    console.log('Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI);

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      if (existing.role === 'admin') {
        console.log(`User ${normalizedEmail} is already an Admin.`);
      } else {
        console.log(`Promoting existing user ${normalizedEmail} to role 'admin'...`);
        existing.role = 'admin';
        existing.name = name.trim();
        existing.password = password; // Will be re-hashed by pre('save')
        await existing.save();
        console.log(`Successfully updated ${normalizedEmail} to Admin!`);
      }
    } else {
      console.log(`Creating new Admin account for ${normalizedEmail}...`);
      const newAdmin = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: 'admin',
        isActive: true,
      });
      console.log(`Successfully created Admin account: ${newAdmin.email} (ID: ${newAdmin._id})`);
    }

    process.exit(0);
  } catch (error) {
    console.error('Failed to create admin:', error.message);
    process.exit(1);
  }
};

createAdminCLI();
