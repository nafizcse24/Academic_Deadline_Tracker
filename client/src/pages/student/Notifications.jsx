import { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { Skeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Bell,
  Check,
  CheckCheck,
  Search,
  Filter,
  Clock,
  ClipboardList,
  AlertTriangle,
  Award,
  BookOpen,
  Megaphone,
  Sparkles,
  Inbox,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  X,
} from 'lucide-react';

const NOTIFICATION_TYPES = {
  new_assignment: {
    label: 'New assignment',
    color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50',
    icon: <ClipboardList size={16} className="text-blue-600 dark:text-blue-400" />,
  },
  deadline_changed: {
    label: 'Deadline changed',
    color: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/50',
    icon: <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />,
  },
  exam_announcement: {
    label: 'Exam announcement',
    color: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800/50',
    icon: <Award size={16} className="text-rose-600 dark:text-rose-400" />,
  },
  class_notice: {
    label: 'Class notice',
    color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/50',
    icon: <BookOpen size={16} className="text-emerald-600 dark:text-emerald-400" />,
  },
  system_announcement: {
    label: 'System announcement',
    color: 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800/50',
    icon: <Megaphone size={16} className="text-purple-600 dark:text-purple-400" />,
  },
  // Legacy
  task_created: {
    label: 'New assignment',
    color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50',
    icon: <ClipboardList size={16} className="text-blue-600 dark:text-blue-400" />,
  },
  task_updated: {
    label: 'Deadline changed',
    color: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/50',
    icon: <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />,
  },
  announcement: {
    label: 'Class notice',
    color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/50',
    icon: <BookOpen size={16} className="text-emerald-600 dark:text-emerald-400" />,
  },
  system: {
    label: 'System announcement',
    color: 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800/50',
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

function StudentNotifications() {
  const { token, user } = useAuth();
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'unread', 'read'
  const [typeFilter, setTypeFilter] = useState('all');

  const fetchNotifications = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const queryParams = new URLSearchParams();
      if (activeTab !== 'all') queryParams.append('filter', activeTab);
      if (typeFilter !== 'all') queryParams.append('type', typeFilter);
      if (searchQuery.trim()) queryParams.append('search', searchQuery.trim());

      const res = await fetch(`/api/notifications?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications(data.data || []);
        setUnreadCount(data.unreadCount !== undefined ? data.unreadCount : 0);
      } else {
        setError(data.message || 'Failed to fetch notifications');
      }
    } catch (err) {
      setError('Network error while loading your notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [token, activeTab, typeFilter]);

  // Live debounced search as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      if (token) fetchNotifications();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setActiveTab('all');
    setTypeFilter('all');
  };

  const isFiltered = Boolean(searchQuery.trim() || activeTab !== 'all' || typeFilter !== 'all');

  // Mark single notification as read
  const handleMarkAsRead = async (notifId) => {
    setMarkingId(notifId);
    try {
      const res = await fetch(`/api/notifications/${notifId}/read`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications((prev) =>
          prev.map((n) =>
            n._id === notifId ? { ...n, isRead: true, readAt: new Date() } : n
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        toast.success('Notification marked as read');
      } else {
        toast.error(data.message || 'Failed to update notification');
      }
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
      toast.error('Network error while updating notification');
    } finally {
      setMarkingId(null);
    }
  };

  // Mark all notifications as read
  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch('/api/notifications/mark-all-read', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, isRead: true, readAt: new Date() }))
        );
        setUnreadCount(0);
        toast.success('All notifications marked as read');
      } else {
        toast.error(data.message || 'Failed to mark all as read');
      }
    } catch (err) {
      console.error('Failed to mark all as read:', err);
      toast.error('Network error while marking notifications as read');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <PageContainer
      title="Notifications & Announcements"
      subtitle="Official notices, deadline modifications, and academic updates published by administrators."
      actions={
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchNotifications}
            className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title="Refresh announcements"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-blue-600 dark:text-blue-400' : ''} />
            <span>Refresh</span>
          </button>
          {unreadCount > 0 && (
            <Button
              onClick={handleMarkAllAsRead}
              disabled={markingAll}
              size="sm"
              variant="secondary"
              className="gap-1.5 text-xs font-bold shadow-2xs"
            >
              <CheckCheck size={14} className="text-blue-600 dark:text-blue-400" />
              <span>{markingAll ? 'Marking...' : 'Mark all as read'}</span>
            </Button>
          )}
        </div>
      }
    >
      {/* Top Filter and Search Bar */}
      <Card className="mb-6 p-3.5 sm:p-5">
        <div className="flex flex-col gap-3">
          {/* Top Row: Full-width Mobile Search Bar */}
          <div className="relative flex items-center w-full">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search notices by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  fetchNotifications();
                }
              }}
              className="w-full pl-10 pr-20 sm:pr-24 py-2.5 bg-gray-50/90 dark:bg-gray-900/60 hover:bg-gray-100/70 dark:hover:bg-gray-900/90 focus:bg-white dark:focus:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200/60 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchNotifications()}
                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1"
                title="Search notices"
              >
                Search
              </button>
            </div>
          </div>

          {/* Bottom Row: Status Tabs & Type Filter Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-750">
            {/* Status Tabs: grid on mobile, flex on desktop */}
            <div className="grid grid-cols-3 sm:flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-full sm:w-auto">
              <button
                onClick={() => setActiveTab('all')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'all'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>All</span>
              </button>
              <button
                onClick={() => setActiveTab('unread')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'unread'
                    ? 'bg-white dark:bg-gray-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>Unread</span>
                {unreadCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-extrabold shrink-0">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('read')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'read'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>Read</span>
              </button>
            </div>

            {/* Type Filter & Clear Filter Button */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="new_assignment">New Assignment</option>
                <option value="deadline_changed">Deadline Changed</option>
                <option value="exam_announcement">Exam Announcement</option>
                <option value="class_notice">Class Notice</option>
                <option value="system_announcement">System Announcement</option>
              </select>

              {isFiltered && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                  title="Clear all filters"
                >
                  <RefreshCw size={12} />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Notifications List */}
      <div className="flex flex-col gap-3.5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-750 flex items-start gap-4">
                <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={fetchNotifications} />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Inbox size={48} />}
            title={activeTab === 'unread' ? 'No unread notifications' : 'No announcements right now'}
            message={
              activeTab === 'unread'
                ? 'You are all caught up! When admins broadcast new notices or change deadlines, they will appear here.'
                : 'Your instructors have not published any official notices matching your criteria.'
            }
            action={
              isFiltered ? (
                <Button size="sm" variant="outline" onClick={handleClearFilters}>
                  Clear Filters
                </Button>
              ) : null
            }
          />
        ) : (
          notifications.map((notif) => {
            const typeInfo = NOTIFICATION_TYPES[notif.type] || NOTIFICATION_TYPES.system_announcement;

            return (
              <Card
                key={notif._id}
                className={`transition-all ${
                  !notif.isRead
                    ? 'border-l-4 border-l-blue-600 bg-blue-50/20 dark:bg-blue-950/20 shadow-sm hover:border-blue-300 dark:hover:border-blue-600'
                    : 'border-l-4 border-l-transparent bg-white dark:bg-gray-800/80 opacity-80 hover:opacity-100 hover:border-gray-300 dark:hover:border-gray-650'
                }`}
              >
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className={`p-2.5 rounded-2xl mt-0.5 shrink-0 border ${typeInfo.color}`}>
                      {typeInfo.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h4 className={`text-sm sm:text-base font-bold truncate ${!notif.isRead ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>
                          {notif.title}
                        </h4>

                        {/* Unread indicator */}
                        {!notif.isRead && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" title="Unread" />
                        )}

                        {/* Type badge */}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border flex items-center gap-1 ${typeInfo.color}`}
                        >
                          {typeInfo.label}
                        </span>

                        {notif.relatedCourse && (
                          <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 rounded text-[10px] font-extrabold uppercase">
                            {notif.relatedCourse.courseCode || notif.relatedCourse.code}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-2.5 whitespace-pre-line">
                        {notif.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-400 dark:text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          <span>{timeAgo(notif.createdAt)}</span>
                        </span>
                        <span>•</span>
                        <span>
                          {new Date(notif.createdAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                        {notif.createdBy && (
                          <>
                            <span>•</span>
                            <span>From: {notif.createdBy.name || 'Instructor'}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mark as read button */}
                  {!notif.isRead && (
                    <button
                      onClick={() => handleMarkAsRead(notif._id)}
                      disabled={markingId === notif._id}
                      className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-700 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                      title="Mark as read"
                    >
                      <Check size={13} className="text-blue-600 dark:text-blue-400" />
                      <span>{markingId === notif._id ? 'Saving...' : 'Mark as read'}</span>
                    </button>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </PageContainer>
  );
}

export default StudentNotifications;
