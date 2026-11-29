import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Loading from '../common/Loading';

/**
 * ProtectedRoute component: Ensures user is authenticated and authorized for specific roles
 * @param {Array<string>} allowedRoles - Optional array of roles ('admin', 'student')
 */
const ProtectedRoute = ({ allowedRoles = [] }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loading message="Authenticating session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirect to login while preserving target route for post-login redirect
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles are required, verify user's role
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    // If student attempts to view admin pages, send them to student dashboard
    if (user.role === 'student') {
      return <Navigate to="/dashboard" replace />;
    }
    // If admin attempts to view student page, send them to admin panel
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
