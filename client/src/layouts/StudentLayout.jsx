import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import Sidebar from '../components/layout/Sidebar';
import ErrorBoundary from '../components/common/ErrorBoundary';
import { Home, ClipboardList, Calendar, BookOpen, Bell, TrendingUp, Sparkles, User } from 'lucide-react';

const studentNavItems = [
  { path: '/dashboard', label: 'Dashboard', icon: <Home size={18} strokeWidth={2.5} />, end: true },
  { path: '/tasks', label: 'Tasks', icon: <ClipboardList size={18} strokeWidth={2.5} /> },
  { path: '/calendar', label: 'Calendar', icon: <Calendar size={18} strokeWidth={2.5} /> },
  { path: '/courses', label: 'Courses', icon: <BookOpen size={18} strokeWidth={2.5} /> },
  { path: '/ai-assistant', label: 'AI Assistant', icon: <Sparkles size={18} strokeWidth={2.5} /> },
  { path: '/analytics', label: 'Analytics', icon: <TrendingUp size={18} strokeWidth={2.5} /> },
  { path: '/notifications', label: 'Notices', icon: <Bell size={18} strokeWidth={2.5} /> },
  { path: '/profile', label: 'Profile', icon: <User size={18} strokeWidth={2.5} /> },
];

function StudentLayout() {
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col md:flex-row transition-colors duration-200">
      <Navbar role={user?.role || 'student'} userName={user?.name || 'Student'} />
      <Sidebar
        items={studentNavItems}
        role={user?.role || 'student'}
        isCollapsed={isSidebarCollapsed}
        onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />
      <main
        className={`
          flex-1 w-full
          pt-[var(--navbar-height)] pb-[72px] md:pb-6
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

export default StudentLayout;
