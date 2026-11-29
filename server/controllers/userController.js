const User = require('../models/User');
const AdminActivityLog = require('../models/AdminActivityLog');
const { logAdminAction } = require('../utils/activityLogger');

const logActivity = async (req, action, entityId, details = {}, description = '') => {
  try {
    await logAdminAction({
      adminId: req.user._id,
      action,
      targetType: 'User',
      targetId: entityId,
      description: description || details.email || `User action: ${action}`,
      details,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  } catch (_) {}
};

// ─── GET /api/users  (admin + super_admin) ───────────────────────────────────
const getUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/users/:id  (admin + super_admin) ───────────────────────────────
const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/users/admin  (SUPER ADMIN ONLY: Create a new Admin) ───────────
const createAdmin = async (req, res) => {
  try {
    // Double-check caller is super_admin
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Admin can add administrator accounts',
      });
    }

    const { name, email, password, username, department } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Admin name is required' });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Admin email is required' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailExists = await User.findOne({ email: normalizedEmail });
    if (emailExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists',
      });
    }

    let normalizedUsername = undefined;
    if (username && username.trim()) {
      normalizedUsername = username.trim().toLowerCase();
      const userExists = await User.findOne({ username: normalizedUsername });
      if (userExists) {
        return res.status(400).json({
          success: false,
          message: 'Username is already taken',
        });
      }
    }

    // Create the admin user
    const newAdmin = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      password,
      role: 'admin', // Created as normal admin
      department: department ? department.trim() : undefined,
      isActive: true,
    });

    await logActivity(req, 'CREATE_ADMIN', newAdmin._id, {
      name: newAdmin.name,
      email: newAdmin.email,
      createdRole: newAdmin.role,
    });

    res.status(201).json({
      success: true,
      message: 'New administrator created successfully',
      data: {
        _id: newAdmin._id,
        name: newAdmin.name,
        email: newAdmin.email,
        username: newAdmin.username,
        role: newAdmin.role,
        department: newAdmin.department,
        isActive: newAdmin.isActive,
        createdAt: newAdmin.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/users/:id  (update name/email/department) ──────────────────────
const updateUser = async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Normal admins cannot modify Super Admin accounts
    if (targetUser.role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Admin can modify Super Admin accounts',
      });
    }

    const { password, role, ...safeFields } = req.body;

    // Only Super Admin can change user roles
    if (role && role !== targetUser.role) {
      if (req.user.role !== 'super_admin') {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: Only Super Admin can change user roles',
        });
      }
      targetUser.role = role;
    }

    Object.assign(targetUser, safeFields);
    await targetUser.save();

    await logActivity(req, 'UPDATE_USER', targetUser._id, { email: targetUser.email });

    const updated = await User.findById(targetUser._id).select('-password');
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/users/:id/toggle-active  ─────────────────────────────────────
const toggleUserActive = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Prevent suspending yourself
    if (user._id.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Cannot suspend your own account' });
    }

    // Normal admins cannot suspend Super Admin accounts
    if (user.role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Admin can modify Super Admin status',
      });
    }

    user.isActive = !user.isActive;
    await user.save();

    await logActivity(
      req,
      'User status changed',
      user._id,
      {
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
      },
      `User status changed for ${user.name} (${user.email}, ${user.role}) to ${user.isActive ? 'Active' : 'Suspended'}`
    );

    res.json({
      success: true,
      message: `User ${user.isActive ? 'activated' : 'suspended'} successfully`,
      data: { _id: user._id, isActive: user.isActive },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/users/:id  ─────────────────────────────────────────────────
const deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Super Admin accounts can never be deleted
    if (targetUser.role === 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Super Admin accounts cannot be deleted',
      });
    }

    // Normal admin cannot delete another admin account
    if (targetUser.role === 'admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Admin can delete administrator accounts',
      });
    }

    await User.findByIdAndDelete(req.params.id);

    await logActivity(req, 'DELETE_USER', targetUser._id, { email: targetUser.email });
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getUsers,
  getUser,
  createAdmin,
  updateUser,
  toggleUserActive,
  deleteUser,
};
