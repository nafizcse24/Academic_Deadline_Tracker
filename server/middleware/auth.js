const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware: Authenticate user using JWT Bearer token
 * Verifies token, verifies account status, and attaches authenticated user to req.user.
 */
const protect = async (req, res, next) => {
  let token;

  // Check for Bearer token in Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Reject if no token was provided
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized: No authentication token provided',
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch user from DB (excluding password)
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized: User no longer exists',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account suspended: Please contact your academic administrator',
      });
    }

    // Attach verified user to request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Not authorized: Session expired. Please log in again.',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Not authorized: Invalid token',
    });
  }
};

/**
 * Middleware Factory: Role-based authorization
 * Rejects requests if req.user.role is not in allowed roles.
 * Never trusts any role parameter sent in req.body or headers.
 * @param  {...string} roles - e.g. 'admin', 'student'
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized: Please log in first',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${req.user.role}' is not authorized to access this resource`,
      });
    }

    next();
  };
};

/**
 * Convenience Middleware: Admin access (both normal admin and super admin)
 * Usage: protect → requireAdmin → controller
 */
const adminOnly = authorize('admin', 'super_admin');
const requireAdmin = authorize('admin', 'super_admin');

/**
 * Convenience Middleware: Super Admin only access
 * Usage: protect → requireSuperAdmin → controller
 */
const requireSuperAdmin = authorize('super_admin');

module.exports = {
  protect,
  authorize,
  adminOnly,
  requireAdmin,
  requireSuperAdmin,
};
