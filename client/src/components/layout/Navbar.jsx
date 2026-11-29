import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, LogOut, Bell, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../common/ThemeToggle';

function Navbar({ role = 'student', userName = 'User', onMobileMenuToggle }) {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const currentRole = user?.role || role;
  const displayName = user?.name || userName;
  const isSuperAdmin = currentRole === 'super_admin';
  const isAdmin = currentRole === 'admin' || isSuperAdmin;

  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!token) return;
    const fetchUnread = async () => {
      try {
        const res = await fetch('/api/notifications/unread-count', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setUnreadCount(data.count || 0);
        }
      } catch (err) {
        // Silently catch background poll error
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [token]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleNotificationClick = () => {
    navigate(isAdmin ? '/admin/notifications' : '/notifications');
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 h-[var(--navbar-height)] flex items-center justify-between px-3.5 sm:px-6 z-50 shadow-sm transition-all duration-300 ${
        isAdmin
          ? 'bg-admin-sidebarBg/95 dark:bg-gray-950/95 backdrop-blur-lg text-white border-b border-indigo-400/20 dark:border-gray-800'
          : 'bg-student-sidebarBg/95 dark:bg-gray-950/95 backdrop-blur-lg text-white border-b border-blue-400/20 dark:border-gray-800'
      }`}
    >
      <div className="flex items-center gap-2">
        {/* Mobile Hamburger Menu Button for Admin */}
        {isAdmin && onMobileMenuToggle && (
          <button
            type="button"
            onClick={onMobileMenuToggle}
            className="md:hidden p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Open administration navigation drawer"
          >
            <Menu size={20} />
          </button>
        )}

        <Link
          to={isAdmin ? '/admin' : '/dashboard'}
          className="flex items-center gap-2 text-white font-bold text-base sm:text-lg"
        >
          <span className="flex shrink-0">
            <BookOpen size={22} strokeWidth={2.5} className="text-white drop-shadow-md" />
          </span>
          <span className="flex items-center gap-1.5 tracking-wide">
            <span className="hidden sm:inline">Academic Tracker</span>
            <span className="inline sm:hidden text-sm font-extrabold tracking-tight">Tracker</span>
            {isAdmin && (
              <span
                className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                  isSuperAdmin
                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/30'
                    : 'bg-white/20 text-white'
                }`}
              >
                {isSuperAdmin ? 'Super' : 'Admin'}
              </span>
            )}
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        {/* Dark / Light Theme Toggle */}
        <ThemeToggle />

        {/* Notification Bell Button */}
        <button
          onClick={handleNotificationClick}
          className="relative p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-all cursor-pointer border border-transparent hover:border-white/10 shrink-0"
          title={isAdmin ? 'Official announcements & broadcasts' : 'View your notices & announcements'}
          aria-label="Notifications"
        >
          <Bell size={19} />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center animate-pulse shadow-sm">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* User Identity Avatar */}
        <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-white/15 dark:border-gray-800">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 dark:bg-gray-800 flex items-center justify-center font-semibold text-xs sm:text-sm shadow-inner text-white shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <p className="font-medium text-xs sm:text-sm text-white truncate max-w-[120px]">
              {displayName}
            </p>
            <p className="text-[10px] text-white/60 dark:text-gray-400 capitalize">
              {isSuperAdmin ? 'Super Admin' : currentRole}
            </p>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-white/80 hover:text-white text-xs sm:text-sm px-2 sm:px-3 py-1.5 rounded-lg border border-white/20 dark:border-gray-700 hover:border-red-400/50 hover:bg-red-500/20 transition-all duration-200 cursor-pointer shrink-0"
          title="Sign out of your account"
        >
          <LogOut size={15} className="text-red-300" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
