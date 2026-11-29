import { useState } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import {
  Save,
  Settings2,
  BellRing,
  Database,
  UserCheck,
  Sun,
  Moon,
  Laptop,
} from 'lucide-react';

function AdminSettings() {
  const { user } = useAuth();
  const toast = useToast();
  const { theme, setTheme } = useTheme();

  const [institutionName, setInstitutionName] = useState(() => {
    return localStorage.getItem('tracker_institution') || '';
  });
  const [timezone, setTimezone] = useState(() => {
    return localStorage.getItem('tracker_timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  });
  const [emailNotifs, setEmailNotifs] = useState(() => {
    return localStorage.getItem('tracker_pref_email') !== 'false';
  });
  const [deadlineReminders, setDeadlineReminders] = useState(() => {
    return localStorage.getItem('tracker_pref_reminders') !== 'false';
  });

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('tracker_institution', institutionName);
    localStorage.setItem('tracker_timezone', timezone);
    localStorage.setItem('tracker_pref_email', String(emailNotifs));
    localStorage.setItem('tracker_pref_reminders', String(deadlineReminders));

    toast.success('Administration settings and preferences saved successfully!');
  };

  return (
    <PageContainer
      title="Settings & System Configuration"
      subtitle="Configure system-level parameters, appearance, and manage your administrative profile."
    >
      <form onSubmit={handleSave} className="flex flex-col gap-6 max-w-2xl">
        {/* Admin Account Identity (Atlas) */}
        <Card
          className="dark:bg-gray-850 dark:border-gray-750"
          title={
            <div className="flex items-center gap-2">
              <UserCheck size={18} className="text-indigo-600 dark:text-indigo-400" />
              <span className="text-gray-900 dark:text-gray-100">Administrator Identity</span>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-750 rounded-xl">
              <span className="text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider block mb-1">
                Name
              </span>
              <span className="font-bold text-gray-900 dark:text-gray-100">{user?.name || 'Administrator'}</span>
            </div>
            <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-750 rounded-xl">
              <span className="text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider block mb-1">
                Email
              </span>
              <span className="font-bold text-gray-900 dark:text-gray-100">{user?.email || 'admin@tracker.com'}</span>
            </div>
            <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-750 rounded-xl">
              <span className="text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider block mb-1">
                Role
              </span>
              <span className="font-bold text-indigo-700 dark:text-indigo-400 uppercase">{user?.role || 'admin'}</span>
            </div>
            <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-750 rounded-xl">
              <span className="text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider block mb-1">
                Username
              </span>
              <span className="font-bold text-gray-900 dark:text-gray-100">{user?.username || 'admin'}</span>
            </div>
          </div>
        </Card>

        {/* Appearance & Theme Preferences */}
        <Card
          className="dark:bg-gray-850 dark:border-gray-750"
          title={
            <div className="flex items-center gap-2">
              <Sun size={18} className="text-amber-500" />
              <span className="text-gray-900 dark:text-gray-100">Appearance & Theme</span>
            </div>
          }
        >
          <div className="space-y-3">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Interface Color Theme
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold shadow-xs'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-750 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-750 font-medium'
                }`}
              >
                <Sun size={18} className={theme === 'light' ? 'text-amber-500' : ''} />
                <span className="text-xs">Light</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold shadow-xs'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-750 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-750 font-medium'
                }`}
              >
                <Moon size={18} className={theme === 'dark' ? 'text-indigo-400' : ''} />
                <span className="text-xs">Dark</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme('system')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  theme === 'system'
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold shadow-xs'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-750 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-750 font-medium'
                }`}
              >
                <Laptop size={18} className={theme === 'system' ? 'text-teal-500' : ''} />
                <span className="text-xs">System</span>
              </button>
            </div>
            <p className="text-[11px] text-gray-400 dark:text-gray-500">
              Select your visual preference. System mode aligns automatically with your OS light/dark schedule.
            </p>
          </div>
        </Card>

        {/* General Settings */}
        <Card
          className="dark:bg-gray-850 dark:border-gray-750"
          title={
            <div className="flex items-center gap-2">
              <Settings2 size={18} className="text-gray-500 dark:text-gray-400" />
              <span className="text-gray-900 dark:text-gray-100">General Settings</span>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                Institution Name
              </label>
              <input
                type="text"
                placeholder="Enter university or department name..."
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-750 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-semibold text-gray-800 dark:text-gray-100 bg-gray-50/50 dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                System Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-750 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-semibold text-gray-800 dark:text-gray-100 bg-gray-50/50 dark:bg-gray-800 cursor-pointer"
              >
                <option value="Asia/Dhaka">Asia/Dhaka (GMT+6)</option>
                <option value="UTC">UTC (GMT+0)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Database & Cloud Connection */}
        <Card
          className="dark:bg-gray-850 dark:border-gray-750"
          title={
            <div className="flex items-center gap-2">
              <Database size={18} className="text-emerald-600 dark:text-emerald-400" />
              <span className="text-gray-900 dark:text-gray-100">Database & Security Status</span>
            </div>
          }
        >
          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-750">
              <span className="text-gray-500 dark:text-gray-400 font-semibold">Database Engine</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                MongoDB Atlas (Connected)
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-750">
              <span className="text-gray-500 dark:text-gray-400 font-semibold">Access Enforcement</span>
              <span className="font-bold text-indigo-700 dark:text-indigo-400">Strict protect + requireAdmin</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-500 dark:text-gray-400 font-semibold">Audit Logging</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">Enabled (Admin Activity Trail)</span>
            </div>
          </div>
        </Card>

        {/* Notification Preferences */}
        <Card
          className="dark:bg-gray-850 dark:border-gray-750"
          title={
            <div className="flex items-center gap-2">
              <BellRing size={18} className="text-gray-500 dark:text-gray-400" />
              <span className="text-gray-900 dark:text-gray-100">Notification Preferences</span>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors">
              <input
                type="checkbox"
                checked={emailNotifs}
                onChange={(e) => setEmailNotifs(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-gray-600 focus:ring-indigo-500"
              />
              <span>Email notifications for newly created tasks</span>
            </label>
            <label className="flex items-center gap-3 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors">
              <input
                type="checkbox"
                checked={deadlineReminders}
                onChange={(e) => setDeadlineReminders(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-gray-600 focus:ring-indigo-500"
              />
              <span>Send deadline reminders 24 hours in advance</span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end pt-2">
          <Button type="submit" className="gap-2 shadow-md shadow-indigo-500/20" role="admin">
            <Save size={18} /> Save Preferences
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}

export default AdminSettings;
