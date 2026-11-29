import { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { TaskCardSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Bell,
  Trash2,
  Plus,
  AlertCircle,
  Megaphone,
  Radio,
  Clock,
  Search,
  Filter,
  Calendar,
  Eye,
  EyeOff,
  Users,
  UserCheck,
  CheckCheck,
  ClipboardList,
  AlertTriangle,
  Award,
  BookOpen,
  RefreshCw,
  X,
} from 'lucide-react';

const NOTIFICATION_TYPES = {
  new_assignment: {
    label: 'New assignment',
    color: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800',
    icon: <ClipboardList size={16} className="text-blue-600 dark:text-blue-400" />,
  },
  deadline_changed: {
    label: 'Deadline changed',
    color: 'text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    icon: <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />,
  },
  exam_announcement: {
    label: 'Exam announcement',
    color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
    icon: <Award size={16} className="text-rose-600 dark:text-rose-400" />,
  },
  class_notice: {
    label: 'Class notice',
    color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    icon: <BookOpen size={16} className="text-emerald-600 dark:text-emerald-400" />,
  },
  system_announcement: {
    label: 'System announcement',
    color: 'text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800',
    icon: <Megaphone size={16} className="text-purple-600 dark:text-purple-400" />,
  },
  task_created: {
    label: 'New assignment',
    color: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800',
    icon: <ClipboardList size={16} className="text-blue-600 dark:text-blue-400" />,
  },
  task_updated: {
    label: 'Deadline changed',
    color: 'text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    icon: <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />,
  },
  announcement: {
    label: 'Class notice',
    color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    icon: <BookOpen size={16} className="text-emerald-600 dark:text-emerald-400" />,
  },
  system: {
    label: 'System announcement',
    color: 'text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800',
    icon: <Megaphone size={16} className="text-purple-600 dark:text-purple-400" />,
  },
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const seconds = Math.floor((new Date() - new Date(dateStr)) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

function AdminNotifications() {
  const { token } = useAuth();
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [targetFilter, setTargetFilter] = useState('all');

  // Create Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    type: 'system_announcement',
    targetType: 'all',
    selectedStudents: [],
    isScheduled: false,
    scheduledFor: '',
    relatedCourse: '',
  });
  const [studentSearch, setStudentSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Delete Dialog State
  const [notifToDelete, setNotifToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Toggle State
  const [togglingId, setTogglingId] = useState(null);

  // Fetch notifications
  const fetchNotifications = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const queryParams = new URLSearchParams();
      if (typeFilter !== 'all') queryParams.append('type', typeFilter);
      if (statusFilter !== 'all') queryParams.append('status', statusFilter);
      if (targetFilter !== 'all') queryParams.append('target', targetFilter);
      if (searchQuery.trim()) queryParams.append('search', searchQuery.trim());

      const res = await fetch(`/api/notifications?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications(data.data || []);
      } else {
        setError(data.message || 'Failed to fetch notifications');
      }
    } catch (err) {
      setError('Network error while loading notifications. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch students for targeting
  const fetchStudents = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/users?role=student&limit=200', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStudents(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load students for targeting:', err);
    }
  };

  // Fetch courses
  const fetchCourses = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCourses(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load courses:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [token, typeFilter, statusFilter, targetFilter]);

  useEffect(() => {
    fetchStudents();
    fetchCourses();
  }, [token]);

  // Live debounced search as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      if (token) fetchNotifications();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setStatusFilter('all');
    setTargetFilter('all');
  };

  const isFiltered = Boolean(
    searchQuery.trim() || typeFilter !== 'all' || statusFilter !== 'all' || targetFilter !== 'all'
  );

  // Handle Create Notification
  const handleCreateNotification = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!formData.title.trim()) {
      setCreateError('Please enter a notification title.');
      return;
    }
    if (!formData.message.trim()) {
      setCreateError('Please enter notification message details.');
      return;
    }
    if (formData.targetType === 'selected' && formData.selectedStudents.length === 0) {
      setCreateError('Please select at least one student for targeted delivery.');
      return;
    }
    if (formData.isScheduled && !formData.scheduledFor) {
      setCreateError('Please select a valid scheduled date & time.');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        title: formData.title.trim(),
        message: formData.message.trim(),
        type: formData.type,
        targetType: formData.targetType,
        recipients: formData.targetType === 'selected' ? formData.selectedStudents : [],
        scheduledFor: formData.isScheduled && formData.scheduledFor ? new Date(formData.scheduledFor).toISOString() : null,
        relatedCourse: formData.relatedCourse || null,
      };

      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to publish notification');
      }

      toast.success(data.message || `Announcement "${formData.title}" published!`);
      setIsCreateModalOpen(false);
      setFormData({
        title: '',
        message: '',
        type: 'system_announcement',
        targetType: 'all',
        selectedStudents: [],
        isScheduled: false,
        scheduledFor: '',
        relatedCourse: '',
      });
      fetchNotifications();
    } catch (err) {
      setCreateError(err.message || 'Failed to broadcast announcement.');
    } finally {
      setCreating(false);
    }
  };

  // Handle Toggle Active/Disable
  const handleToggleStatus = async (notif) => {
    setTogglingId(notif._id);
    try {
      const res = await fetch(`/api/notifications/${notif._id}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !notif.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to toggle status');
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n._id === notif._id
            ? { ...n, isActive: !n.isActive, statusLabel: !n.isActive ? 'Active' : 'Disabled' }
            : n
        )
      );
      toast.success(`Announcement "${notif.title}" is now ${!notif.isActive ? 'active' : 'disabled'}.`);
    } catch (err) {
      toast.error(err.message || 'Failed to update announcement status');
    } finally {
      setTogglingId(null);
    }
  };

  // Handle Delete Notification
  const handleDeleteNotification = async () => {
    if (!notifToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/notifications/${notifToDelete._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete notification');
      }

      toast.success('Notification removed successfully.');
      setNotifications((prev) => prev.filter((n) => n._id !== notifToDelete._id));
      setNotifToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete announcement');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered student list for target selector
  const filteredStudents = students.filter((s) => {
    if (!studentSearch.trim()) return true;
    const term = studentSearch.toLowerCase();
    return (
      s.name?.toLowerCase().includes(term) ||
      s.email?.toLowerCase().includes(term) ||
      s.username?.toLowerCase().includes(term) ||
      s.universityRoll?.toLowerCase().includes(term)
    );
  });

  const toggleStudentSelection = (studentId) => {
    setFormData((prev) => {
      const current = prev.selectedStudents || [];
      if (current.includes(studentId)) {
        return { ...prev, selectedStudents: current.filter((id) => id !== studentId) };
      } else {
        return { ...prev, selectedStudents: [...current, studentId] };
      }
    });
  };

  const selectAllStudents = () => {
    const allIds = filteredStudents.map((s) => s._id);
    setFormData((prev) => ({
      ...prev,
      selectedStudents: Array.from(new Set([...prev.selectedStudents, ...allIds])),
    }));
  };

  const clearStudentSelection = () => {
    setFormData((prev) => ({ ...prev, selectedStudents: [] }));
  };

  return (
    <PageContainer
      title="Notifications & Announcements"
      subtitle="Broadcast official announcements, schedule future alerts, and target specific students."
      actions={
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchNotifications}
            className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title="Refresh announcements"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
            <span>Refresh</span>
          </button>
          <Button
            onClick={() => {
              setCreateError('');
              setIsCreateModalOpen(true);
            }}
            className="gap-2 shadow-md shadow-indigo-500/20"
            role="admin"
          >
            <Plus size={18} /> New Announcement
          </Button>
        </div>
      }
    >
      {/* Filter and Search Bar */}
      <Card className="mb-6 p-3.5 sm:p-5 dark:bg-gray-850 dark:border-gray-750">
        <div className="flex flex-col gap-3">
          {/* Top Row: Full-width Mobile Search Bar */}
          <div className="relative flex items-center w-full">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search announcements by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  fetchNotifications();
                }
              }}
              className="w-full pl-10 pr-20 sm:pr-24 py-2.5 bg-gray-50/90 dark:bg-gray-800 hover:bg-gray-100/70 dark:hover:bg-gray-750 focus:bg-white dark:focus:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-gray-700 rounded-lg transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchNotifications()}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1"
                title="Search announcements"
              >
                Search
              </button>
            </div>
          </div>

          {/* Bottom Row: Filter Dropdowns Toolbar */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-750">
            <div className="grid grid-cols-1 sm:grid-cols-3 md:flex items-center gap-2 w-full md:w-auto">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="new_assignment">New Assignment</option>
                <option value="deadline_changed">Deadline Changed</option>
                <option value="exam_announcement">Exam Announcement</option>
                <option value="class_notice">Class Notice</option>
                <option value="system_announcement">System Announcement</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="scheduled">Scheduled Only</option>
                <option value="disabled">Disabled Only</option>
              </select>

              <select
                value={targetFilter}
                onChange={(e) => setTargetFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                <option value="all">All Audiences</option>
                <option value="all">Broadcast Only</option>
                <option value="selected">Targeted Only</option>
              </select>
            </div>

            {isFiltered && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors flex items-center justify-center gap-1 shrink-0 cursor-pointer self-end md:self-auto"
                title="Clear all filters"
              >
                <RefreshCw size={12} />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Notifications List */}
      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <TaskCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <Card className="p-8 dark:bg-gray-850 dark:border-gray-750">
            <ErrorState
              title="Failed to Load Announcements"
              message={error}
              onRetry={fetchNotifications}
            />
          </Card>
        ) : notifications.length === 0 ? (
          <Card className="p-12 text-center dark:bg-gray-850 dark:border-gray-750">
            <EmptyState
              icon={Radio}
              title="No Announcements Found"
              description={
                isFiltered
                  ? 'No announcements match the selected filter criteria. Try resetting your search or filters.'
                  : 'Broadcast your first announcement or official academic alert to students.'
              }
              actionText={isFiltered ? 'Reset Filters' : 'Broadcast First Announcement'}
              onAction={isFiltered ? handleClearFilters : () => setIsCreateModalOpen(true)}
            />
          </Card>
        ) : (
          notifications.map((notif) => {
            const typeInfo = NOTIFICATION_TYPES[notif.type] || NOTIFICATION_TYPES.system_announcement;
            const isScheduled = notif.scheduledFor && new Date(notif.scheduledFor) > new Date();

            return (
              <Card
                key={notif._id}
                className={`group transition-all hover:border-indigo-200 dark:hover:border-indigo-800/60 ${
                  !notif.isActive
                    ? 'opacity-65 bg-gray-50/50 dark:bg-gray-900/40 dark:border-gray-800'
                    : 'bg-white dark:bg-gray-850 dark:border-gray-750'
                }`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`p-3 rounded-2xl mt-1 shrink-0 border ${
                        !notif.isActive
                          ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-700'
                          : typeInfo.color
                      }`}
                    >
                      {typeInfo.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 truncate">
                          {notif.title}
                        </h3>

                        {/* Type badge */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border flex items-center gap-1 ${typeInfo.color}`}
                        >
                          {typeInfo.label}
                        </span>

                        {/* Status Badge */}
                        {!notif.isActive ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 flex items-center gap-1">
                            <EyeOff size={10} /> Disabled
                          </span>
                        ) : isScheduled ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                            <Clock size={10} /> Scheduled
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                          </span>
                        )}

                        {/* Target Audience Badge */}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                          <Users size={10} />
                          {notif.targetType === 'all'
                            ? 'All Students'
                            : `Targeted (${Array.isArray(notif.recipients) ? notif.recipients.length : (notif.recipient ? 1 : 0)})`}
                        </span>
                      </div>

                      <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-2.5 max-w-3xl whitespace-pre-line">
                        {notif.message}
                      </p>

                      {/* Metadata Row */}
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 dark:text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          <span>{timeAgo(notif.createdAt)}</span>
                        </span>

                        {isScheduled && (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                            <Calendar size={12} />
                            <span>Releases: {new Date(notif.scheduledFor).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                          </span>
                        )}

                        {notif.relatedCourse && (
                          <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded text-[10px] font-bold uppercase">
                            {notif.relatedCourse.courseCode || notif.relatedCourse.code}
                          </span>
                        )}

                        <span className="text-gray-400 dark:text-gray-500 text-[11px] flex items-center gap-1">
                          <CheckCheck size={13} className="text-teal-600 dark:text-teal-400" />
                          <span>Read by {notif.readCount || 0} student{(notif.readCount === 1 ? '' : 's')}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Column */}
                  <div className="flex items-center gap-2 w-full md:w-auto mt-2 md:mt-0 justify-end shrink-0">
                    <button
                      onClick={() => handleToggleStatus(notif)}
                      disabled={togglingId === notif._id}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        notif.isActive
                          ? 'bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      }`}
                      title={notif.isActive ? 'Disable announcement' : 'Activate announcement'}
                    >
                      {notif.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{notif.isActive ? 'Disable' : 'Enable'}</span>
                    </button>

                    <button
                      onClick={() => setNotifToDelete(notif)}
                      className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors border border-gray-200 dark:border-gray-750 hover:border-red-200 bg-white dark:bg-gray-800 cursor-pointer"
                      title="Delete announcement permanently"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Broadcast Announcement Modal */}
      {isCreateModalOpen && (
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => !creating && setIsCreateModalOpen(false)}
          title="Create Official Announcement"
          size="lg"
        >
          <form onSubmit={handleCreateNotification} className="space-y-4 p-1">
            {createError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2.5 text-red-700 dark:text-red-400 text-xs font-medium">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-500" />
                <span>{createError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Title *
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Midterm Schedule Announced"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                  Notification Type *
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                >
                  <option value="new_assignment">New assignment</option>
                  <option value="deadline_changed">Deadline changed</option>
                  <option value="exam_announcement">Exam announcement</option>
                  <option value="class_notice">Class notice</option>
                  <option value="system_announcement">System announcement</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                  Target Audience *
                </label>
                <select
                  value={formData.targetType}
                  onChange={(e) => setFormData({ ...formData, targetType: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                >
                  <option value="all">Broadcast to All Students</option>
                  <option value="selected">Target Selected Students</option>
                </select>
              </div>
            </div>

            {/* Targeted Students Picker (Conditional) */}
            {formData.targetType === 'selected' && (
              <div className="p-3.5 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-750 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Users size={14} className="text-indigo-600 dark:text-indigo-400" />
                    Select Students ({formData.selectedStudents.length} selected)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllStudents}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Select All ({filteredStudents.length})
                    </button>
                    <span className="text-gray-300 dark:text-gray-600">•</span>
                    <button
                      type="button"
                      onClick={clearStudentSelection}
                      className="text-[11px] font-bold text-gray-500 dark:text-gray-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Search students by roll, name, or email..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />

                <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-750 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-lg pr-1">
                  {filteredStudents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-gray-400 dark:text-gray-500">
                      No matching students found
                    </div>
                  ) : (
                    filteredStudents.map((s) => {
                      const isSelected = formData.selectedStudents.includes(s._id);
                      return (
                        <label
                          key={s._id}
                          className={`flex items-center justify-between p-2 hover:bg-gray-50 dark:hover:bg-gray-750/50 cursor-pointer transition-colors ${
                            isSelected ? 'bg-indigo-50/50 dark:bg-indigo-950/30' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleStudentSelection(s._id)}
                              className="w-3.5 h-3.5 text-indigo-600 rounded border-gray-300 dark:border-gray-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block truncate">
                                {s.name}
                              </span>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 block truncate">
                                {s.universityRoll ? `Roll: ${s.universityRoll} • ` : ''}
                                {s.email}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <UserCheck size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Schedule Toggle & Picker */}
            <div className="p-3 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-750 rounded-xl space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isScheduled}
                  onChange={(e) => setFormData({ ...formData, isScheduled: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-gray-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                  <Calendar size={13} className="text-indigo-600 dark:text-indigo-400" />
                  Schedule for future release (optional)
                </span>
              </label>

              {formData.isScheduled && (
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Release Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required={formData.isScheduled}
                    value={formData.scheduledFor}
                    onChange={(e) => setFormData({ ...formData, scheduledFor: e.target.value })}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-semibold text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              )}
            </div>

            {/* Message Details */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Message Details *
              </label>
              <textarea
                required
                rows={4}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="Provide clear details and instructions for students..."
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-750">
              <Button
                type="button"
                variant="secondary"
                disabled={creating}
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" role="admin" disabled={creating}>
                {creating ? 'Broadcasting...' : 'Broadcast Announcement'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!notifToDelete}
        onClose={() => setNotifToDelete(null)}
        onConfirm={handleDeleteNotification}
        loading={deleting}
        title="Delete Announcement"
        message={
          notifToDelete
            ? `Are you sure you want to delete the announcement "${notifToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmText="Delete Announcement"
        variant="danger"
      />
    </PageContainer>
  );
}

export default AdminNotifications;
