import { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import { Skeleton } from '../../components/common/Skeleton';
import { ClipboardList, Clock, BookOpen, AlertTriangle, Moon, Sun, Monitor } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

function StudentProfile() {
  const { user, token } = useAuth();
  const { theme, setTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [coursesCount, setCoursesCount] = useState(0);

  useEffect(() => {
    const fetchProfileData = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const [tasksRes, coursesRes] = await Promise.all([
          fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/courses', { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        const [tasksData, coursesData] = await Promise.all([
          tasksRes.json(),
          coursesRes.json(),
        ]);

        if (tasksRes.ok && tasksData.success) {
          setTasks(tasksData.data || []);
        }
        if (coursesRes.ok && coursesData.success) {
          setCoursesCount(coursesData.count || 0);
        }
      } catch (err) {
        console.error('Failed to load profile data from Atlas:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [token]);

  const displayName = user?.name || 'Student';
  const displayEmail = user?.email || 'student@example.com';
  const displayRoll = user?.universityRoll || 'Not set';
  const displayUsername = user?.username ? `@${user.username}` : '';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST';

  // Compute live metrics from Atlas data
  const totalTasks = tasks.length;
  const now = new Date();
  const upcomingTasks = tasks.filter((t) => t.deadline && new Date(t.deadline) >= now).length;
  const overdueTasks = tasks.filter((t) => t.deadline && new Date(t.deadline) < now).length;
  const highPriority = tasks.filter((t) => t.priority === 'high').length;

  const summaryItems = [
    {
      label: 'Total Official Tasks',
      value: loading ? '—' : totalTasks.toString(),
      icon: <ClipboardList size={20} />,
      color: 'text-blue-600 dark:text-blue-400',
      bg: 'bg-blue-100 dark:bg-blue-950/60',
    },
    {
      label: 'Active & Upcoming',
      value: loading ? '—' : upcomingTasks.toString(),
      icon: <Clock size={20} />,
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-100 dark:bg-amber-950/60',
    },
    {
      label: 'Registered Courses',
      value: loading ? '—' : coursesCount.toString(),
      icon: <BookOpen size={20} />,
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-100 dark:bg-emerald-950/60',
    },
    {
      label: 'High Priority Deadlines',
      value: loading ? '—' : highPriority.toString(),
      icon: <AlertTriangle size={20} />,
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-100 dark:bg-rose-950/60',
    },
  ];

  return (
    <PageContainer
      title="Profile & Settings"
      subtitle="Your personal university credentials, appearance preferences, and academic overview."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Information */}
        <Card title="Personal Information">
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-5 pb-5 border-b border-gray-100 dark:border-gray-750">
              <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-2xl font-bold text-blue-600 dark:text-blue-300 shadow-inner">
                {initials}
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-0.5">{displayName}</h3>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 tracking-wide">
                  {displayRoll !== 'Not set' ? `Roll: ${displayRoll}` : ''}{' '}
                  {displayUsername ? `(${displayUsername})` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Email
                </span>
                <span className="font-medium text-gray-800 dark:text-gray-200 break-all">{displayEmail}</span>
              </div>
              <div className="bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  University Roll
                </span>
                <span className="font-medium text-gray-800 dark:text-gray-200">{displayRoll}</span>
              </div>
              <div className="bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Department
                </span>
                <span className="font-medium text-gray-800 dark:text-gray-200">{user?.department || 'Not set'}</span>
              </div>
              <div className="bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Account Role
                </span>
                <span className="font-medium text-gray-800 dark:text-gray-200 capitalize">
                  {user?.role || 'student'}
                </span>
              </div>
            </div>

            {/* Theme Preference */}
            <div className="pt-4 border-t border-gray-100 dark:border-gray-750">
              <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Appearance & Theme
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'light', label: 'Light', icon: Sun },
                  { value: 'dark', label: 'Dark', icon: Moon },
                  { value: 'system', label: 'System', icon: Monitor },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = theme === item.value;
                  return (
                    <button
                      key={item.value}
                      onClick={() => setTheme(item.value)}
                      className={`
                        flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border
                        ${
                          isActive
                            ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700 shadow-xs'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'
                        }
                      `}
                    >
                      <Icon size={14} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        {/* Live Academic Summary */}
        <Card title="Academic Summary">
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="flex justify-between items-center p-3.5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-xl" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-6 w-8" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {summaryItems.map((item) => (
                <div
                  key={item.label}
                  className="flex justify-between items-center p-3.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-700"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl ${item.bg} ${item.color}`}>
                      {item.icon}
                    </div>
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{item.label}</span>
                  </div>
                  <span className="font-extrabold text-xl text-gray-900 dark:text-gray-100">{item.value}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-750">
            <div className="flex justify-between text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              <span>Overdue Tasks Status</span>
              <span className={overdueTasks > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                {overdueTasks > 0 ? `${overdueTasks} Overdue` : 'All Clear 🎉'}
              </span>
            </div>
            <div className="h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  overdueTasks > 0 ? 'bg-rose-500' : 'bg-emerald-500'
                } w-full`}
              />
            </div>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}

export default StudentProfile;
