const User = require('../models/User');
const AdminActivityLog = require('../models/AdminActivityLog');
const generateToken = require('../utils/generateToken');
const { escapeRegex } = require('../utils/sanitize');

/**
 * @desc    Register a new student account
 * @route   POST /api/auth/register
 * @access  Public
 * @note    STRICT SECURITY RULE: Registration ALWAYS forces role = 'student'.
 *          Any 'role' property submitted in req.body is completely ignored.
 */
const register = async (req, res) => {
  try {
    const { name, email, password, username, universityRoll } = req.body;

    // Validate required fields and type safety
    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid name, email, and password as text',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password exceeds maximum allowed length of 128 characters',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if email already exists
    const emailExists = await User.findOne({ email: normalizedEmail });
    if (emailExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists',
      });
    }

    // Check if username already exists if provided
    let normalizedUsername = undefined;
    if (typeof username === 'string' && username.trim()) {
      normalizedUsername = username.trim().toLowerCase();
      const usernameExists = await User.findOne({ username: normalizedUsername });
      if (usernameExists) {
        return res.status(400).json({
          success: false,
          message: 'This username is already taken',
        });
      }
    } else {
      // Auto-fallback username from email prefix so login by username always works
      const emailPrefix = normalizedEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (emailPrefix && emailPrefix.length >= 3) {
        const usernameExists = await User.findOne({ username: emailPrefix });
        if (!usernameExists) {
          normalizedUsername = emailPrefix;
        }
      }
    }

    // Check if university roll already exists if provided
    let normalizedRoll = undefined;
    if (typeof universityRoll === 'string' && universityRoll.trim()) {
      normalizedRoll = universityRoll.trim().toUpperCase();
      const rollExists = await User.findOne({ universityRoll: normalizedRoll });
      if (rollExists) {
        return res.status(400).json({
          success: false,
          message: 'An account with this university roll already exists',
        });
      }
    }

    // Force role = 'student' regardless of any client input
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      universityRoll: normalizedRoll,
      password,
      role: 'student', // HARDCODED FOR SECURITY: Client cannot choose 'admin'
      isActive: true,
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: 'Student account registered successfully',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        universityRoll: user.universityRoll,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration',
    });
  }
};

/**
 * @desc    Authenticate user & get token via email, username, or university roll
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  try {
    const { identifier, email, username, universityRoll, password } = req.body;
    const rawId =
      typeof identifier === 'string' ? identifier :
      typeof email === 'string' ? email :
      typeof username === 'string' ? username :
      typeof universityRoll === 'string' ? universityRoll : '';
    const loginId = rawId.trim();

    // Validate input
    if (!loginId || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your email, username, or university roll and password',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password exceeds maximum allowed length of 128 characters',
      });
    }

    // Search across email, username, full name, and university roll
    const escapedId = escapeRegex(loginId);
    const user = await User.findOne({
      $or: [
        { email: loginId.toLowerCase() },
        { username: loginId.toLowerCase() },
        { name: new RegExp(`^${escapedId}$`, 'i') },
        { universityRoll: loginId },
        { universityRoll: loginId.toUpperCase() },
      ],
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User not found.',
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact an administrator.',
      });
    }

    // Verify password with bcrypt
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Password incorrect.',
      });
    }

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        universityRoll: user.universityRoll,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during login',
    });
  }
};

/**
 * @desc    Get currently authenticated user's profile
 * @route   GET /api/auth/me
 * @access  Private (Requires JWT token)
 */
const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    console.error('getMe error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving user profile',
    });
  }
};

/**
 * @desc    Logout user (Session invalidation guidance)
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logout = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully. Token discarded on client.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during logout',
    });
  }
};

/**
 * @desc    Secure server-side mechanism to create an Admin account
 * @route   POST /api/auth/admin
 * @access  Private (Requires an authenticated Admin)
 */
const createAdminUser = async (req, res) => {
  try {
    // Defense-in-depth: Ensure only Super Admin can create new admin accounts
    if (!req.user || req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Admin can add administrator accounts',
      });
    }

    const { name, email, password } = req.body;

    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid name, email, and password for the admin account',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password exceeds maximum allowed length of 128 characters',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    // Explicitly create with role: 'admin'
    const adminUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'admin',
      isActive: true,
    });

    // Record admin activity log
    await AdminActivityLog.create({
      admin: req.user._id,
      action: 'CREATE_USER',
      entityType: 'User',
      entityId: adminUser._id,
      details: {
        createdAdminEmail: adminUser.email,
        createdAdminName: adminUser.name,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Admin account created successfully',
      user: {
        _id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
        isActive: adminUser.isActive,
      },
    });
  } catch (error) {
    console.error('createAdminUser error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error creating admin account',
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
  logout,
  createAdminUser,
};
