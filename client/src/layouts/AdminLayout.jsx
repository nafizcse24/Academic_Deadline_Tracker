import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import Sidebar from '../components/layout/Sidebar';
import ErrorBoundary from '../components/common/ErrorBoundary';
import {
  LayoutDashboard,
  ClipboardList,
  BookOpen,
  Users,
  Bell,
  TrendingUp,
  History,
  Sparkles,
  Settings,
} from 'lucide-react';

const adminNavItems = [
  { path: '/admin', label: 'Dashboard', icon: <LayoutDashboard size={18} strokeWidth={2.5} />, end: true },
  { path: '/admin/tasks', label: 'Tasks', icon: <ClipboardList size={18} strokeWidth={2.5} /> },
  { path: '/admin/courses', label: 'Courses', icon: <BookOpen size={18} strokeWidth={2.5} /> },
  { path: '/admin/ai-assistant', label: 'AI Assistant', icon: <Sparkles size={18} strokeWidth={2.5} /> },
  { path: '/admin/users', label: 'Users', icon: <Users size={18} strokeWidth={2.5} /> },
  { path: '/admin/notifications', label: 'Notifications', icon: <Bell size={18} strokeWidth={2.5} /> },
  { path: '/admin/analytics', label: 'Analytics', icon: <TrendingUp size={18} strokeWidth={2.5} /> },
  { path: '/admin/logs', label: 'Activity Logs', icon: <History size={18} strokeWidth={2.5} /> },
  { path: '/admin/settings', label: 'Settings', icon: <Settings size={18} strokeWidth={2.5} /> },
];

function AdminLayout() {
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col md:flex-row transition-colors duration-200">
      <Navbar
        role={user?.role || 'admin'}
        userName={user?.name || 'Admin'}
        onMobileMenuToggle={() => setIsMobileDrawerOpen(true)}
      />
      <Sidebar
        items={adminNavItems}
        role={user?.role || 'admin'}
        isCollapsed={isSidebarCollapsed}
        onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        mobileOpen={isMobileDrawerOpen}
        onCloseMobile={() => setIsMobileDrawerOpen(false)}
      />
      <main
        className={`
          flex-1 w-full
          pt-[var(--navbar-height)] pb-8 md:pb-6
          transition-all duration-300 ease-in-out
          ${isSidebarCollapsed ? 'md:ml-[80px]' : 'md:ml-[var(--sidebar-width)]'}
        `}
      >
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default AdminLayout;
