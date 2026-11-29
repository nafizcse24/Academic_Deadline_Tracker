import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { TableRowSkeleton, TaskCardSkeleton } from '../../components/common/Skeleton';
import {
  Activity,
  Search,
  X,
  RefreshCw,
  Download,
  Eye,
  Clock,
  User as UserIcon,
  Shield,
  ShieldAlert,
  FileText,
  BookOpen,
  Bell,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const ACTION_CONFIG = {
  'Task created': {
    color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    dot: 'bg-blue-500',
    icon: <FileText size={14} />,
  },
  'Task edited': {
    color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500',
    icon: <FileText size={14} />,
  },
  'Task deleted': {
    color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800',
    dot: 'bg-rose-500',
    icon: <FileText size={14} />,
  },
  'Deadline changed': {
    color: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800',
    dot: 'bg-purple-500',
    icon: <Clock size={14} />,
  },
  'Question created': {
    color: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800',
    dot: 'bg-cyan-500',
    icon: <HelpCircle size={14} />,
  },
  'Question edited': {
    color: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800',
    dot: 'bg-orange-500',
    icon: <HelpCircle size={14} />,
  },
  'Question deleted': {
    color: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800',
    dot: 'bg-red-500',
    icon: <HelpCircle size={14} />,
  },
  'Course created': {
    color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
    icon: <BookOpen size={14} />,
  },
  'Course edited': {
    color: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 border-teal-200 dark:border-teal-800',
    dot: 'bg-teal-500',
    icon: <BookOpen size={14} />,
  },
  'Course deactivated': {
    color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700',
    dot: 'bg-gray-500',
    icon: <BookOpen size={14} />,
  },
  'Course activated': {
    color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
    icon: <BookOpen size={14} />,
  },
  'User status changed': {
    color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
    dot: 'bg-indigo-500',
    icon: <UserIcon size={14} />,
  },
  'Announcement created': {
    color: 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-400 border-pink-200 dark:border-pink-800',
    dot: 'bg-pink-500',
    icon: <Bell size={14} />,
  },
  'Announcement enabled': {
    color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
    icon: <Bell size={14} />,
  },
  'Announcement disabled': {
    color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700',
    dot: 'bg-gray-500',
    icon: <Bell size={14} />,
  },
  'Announcement deleted': {
    color: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800',
    dot: 'bg-red-500',
    icon: <Bell size={14} />,
  },
};

const TARGET_TYPE_CONFIG = {
  Task: { bg: 'bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300', label: 'Academic Task' },
  AcademicTask: { bg: 'bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300', label: 'Academic Task' },
  Course: { bg: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300', label: 'Course' },
  Question: { bg: 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300', label: 'Question' },
  User: { bg: 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300', label: 'User' },
  Announcement: { bg: 'bg-pink-100 dark:bg-pink-950/50 text-pink-800 dark:text-pink-300', label: 'Announcement' },
  Notification: { bg: 'bg-pink-100 dark:bg-pink-950/50 text-pink-800 dark:text-pink-300', label: 'Announcement' },
  System: { bg: 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200', label: 'System' },
};

function formatTimeAgo(dateString) {
  if (!dateString) return 'Just now';
  const now = new Date();
  const date = new Date(dateString);
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function ActivityLogs() {
  const { token } = useAuth();

  // State
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [targetTypeFilter, setTargetTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Inspection Modal
  const [selectedLog, setSelectedLog] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch summary stats
  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/logs/stats/summary', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setSummary(json.data);
        }
      }
    } catch (_) {}
  }, [token]);

  // Fetch logs from API
  const fetchLogs = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set('page', page);
        params.set('limit', limit);

        if (debouncedSearch) {
          params.set('search', debouncedSearch);
        }
        if (actionFilter !== 'all') {
          params.set('action', actionFilter);
        }
        if (targetTypeFilter !== 'all') {
          params.set('targetType', targetTypeFilter);
        }

        const res = await fetch(`/api/admin/logs?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (!res.ok) {
          if (res.status === 403) {
            throw new Error('Access denied: Administrator privileges required.');
          }
          throw new Error(`Failed to load activity logs (${res.status})`);
        }

        const json = await res.json();
        if (json.success) {
          setLogs(json.data || []);
          setTotal(json.total || 0);
          setTotalPages(json.pages || 1);
        } else {
          throw new Error(json.message || 'Error parsing activity logs');
        }
      } catch (err) {
        setError(err.message || 'Error connecting to activity log service');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, page, limit, debouncedSearch, actionFilter, targetTypeFilter]
  );

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setActionFilter('all');
    setTargetTypeFilter('all');
    setPage(1);
  };

  const isFiltered = Boolean(debouncedSearch || actionFilter !== 'all' || targetTypeFilter !== 'all');

  // Export to CSV
  const handleExportCSV = () => {
    if (!logs || logs.length === 0) return;

    const headers = ['Timestamp', 'Admin Name', 'Admin Email', 'Action', 'Target Type', 'Target ID', 'Description'];
    const rows = logs.map((l) => [
      new Date(l.timestamp).toISOString(),
      `"${(l.admin?.name || 'Administrator').replace(/"/g, '""')}"`,
      `"${(l.admin?.email || '').replace(/"/g, '""')}"`,
      `"${(l.action || '').replace(/"/g, '""')}"`,
      `"${(l.targetType || '').replace(/"/g, '""')}"`,
      `"${(l.targetId || '').replace(/"/g, '""')}"`,
      `"${(l.description || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `admin_activity_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // KPI Quick Stats
  const kpiStats = useMemo(() => {
    if (!summary) return null;
    const taskCount = summary.byTargetType?.find((t) => t.targetType === 'Task' || t.targetType === 'AcademicTask')?.count || 0;
    const courseCount = summary.byTargetType?.find((t) => t.targetType === 'Course')?.count || 0;
    const userCount = summary.byTargetType?.find((t) => t.targetType === 'User')?.count || 0;
    const announcementCount = summary.byTargetType?.find((t) => t.targetType === 'Announcement' || t.targetType === 'Notification')?.count || 0;
    const deadlineChangeCount = summary.byAction?.find((a) => a.action === 'Deadline changed')?.count || 0;

    return {
      total: summary.totalLogs,
      last24h: summary.logsLast24h,
      taskCount,
      courseCount,
      userCount,
      announcementCount,
      deadlineChangeCount,
    };
  }, [summary]);

  return (
    <PageContainer
      title="Admin Activity Logs"
      subtitle="Strict audit trail recording administrative changes, deadline updates, and course management events."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              fetchLogs(true);
              fetchSummary();
            }}
            disabled={loading || refreshing}
            className="px-3 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Refresh activity logs"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCSV}
            disabled={logs.length === 0}
            className="px-3 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            title="Export filtered records to CSV"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      }
    >
      {/* KPI Metric Summary Strip */}
      {kpiStats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          <div className="p-3.5 bg-white dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-750 shadow-2xs">
            <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Total Logs</span>
            <span className="text-xl font-black text-gray-900 dark:text-gray-100 mt-1 block">{kpiStats.total}</span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">+{kpiStats.last24h} in last 24h</span>
          </div>
          <div className="p-3.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/50 shadow-2xs">
            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">Task Actions</span>
            <span className="text-xl font-black text-blue-900 dark:text-blue-200 mt-1 block">{kpiStats.taskCount}</span>
            <span className="text-[10px] text-blue-700 dark:text-blue-300 font-semibold mt-0.5 block">Creation & Edits</span>
          </div>
          <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/30 rounded-xl border border-purple-100 dark:border-purple-900/50 shadow-2xs">
            <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">Deadline Changes</span>
            <span className="text-xl font-black text-purple-900 dark:text-purple-200 mt-1 block">{kpiStats.deadlineChangeCount}</span>
            <span className="text-[10px] text-purple-700 dark:text-purple-300 font-semibold mt-0.5 block">Audit Hooks</span>
          </div>
          <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/50 shadow-2xs">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Course Actions</span>
            <span className="text-xl font-black text-emerald-900 dark:text-emerald-200 mt-1 block">{kpiStats.courseCount}</span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold mt-0.5 block">Curriculum History</span>
          </div>
          <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-900/50 shadow-2xs">
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">User Status</span>
            <span className="text-xl font-black text-indigo-900 dark:text-indigo-200 mt-1 block">{kpiStats.userCount}</span>
            <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-semibold mt-0.5 block">Access Modifiers</span>
          </div>
          <div className="p-3.5 bg-pink-50/60 dark:bg-pink-950/30 rounded-xl border border-pink-100 dark:border-pink-900/50 shadow-2xs">
            <span className="text-[11px] font-bold text-pink-600 dark:text-pink-400 uppercase tracking-wider block">Announcements</span>
            <span className="text-xl font-black text-pink-900 dark:text-pink-200 mt-1 block">{kpiStats.announcementCount}</span>
            <span className="text-[10px] text-pink-700 dark:text-pink-300 font-semibold mt-0.5 block">Student Broadcasts</span>
          </div>
        </div>
      )}

      {/* Search and Filters Card */}
      <Card className="mb-6 !p-3.5 sm:!p-4 bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-750">
        <div className="flex flex-col gap-3">
          {/* Top Row: Full-width search input */}
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={16} />
            <input
              type="text"
              placeholder="Search description, action, target entity..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-800 focus:bg-white dark:focus:bg-gray-800 text-gray-800 dark:text-gray-100 rounded-xl text-sm border border-gray-200 dark:border-gray-750 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 transition-all outline-none placeholder-gray-400 dark:placeholder-gray-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-md cursor-pointer"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Bottom Row: Filter Dropdowns */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 flex-wrap">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              {/* Action Filter */}
              <div className="relative min-w-[160px] flex-1 sm:flex-none">
                <select
                  value={actionFilter}
                  onChange={(e) => {
                    setActionFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 focus:border-indigo-400 cursor-pointer"
                >
                  <option value="all">All Actions ({total})</option>
                  <option value="Task created">Task created</option>
                  <option value="Task edited">Task edited</option>
                  <option value="Deadline changed">Deadline changed</option>
                  <option value="Task deleted">Task deleted</option>
                  <option value="Question created">Question created</option>
                  <option value="Question edited">Question edited</option>
                  <option value="Question deleted">Question deleted</option>
                  <option value="Course created">Course created</option>
                  <option value="Course edited">Course edited</option>
                  <option value="Course deactivated">Course deactivated</option>
                  <option value="Course activated">Course activated</option>
                  <option value="User status changed">User status changed</option>
                  <option value="Announcement created">Announcement created</option>
                </select>
              </div>

              {/* Target Entity Type Filter */}
              <div className="relative min-w-[140px] flex-1 sm:flex-none">
                <select
                  value={targetTypeFilter}
                  onChange={(e) => {
                    setTargetTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 focus:border-indigo-400 cursor-pointer"
                >
                  <option value="all">All Target Types</option>
                  <option value="Task">Task</option>
                  <option value="Course">Course</option>
                  <option value="Question">Question</option>
                  <option value="User">User</option>
                  <option value="Announcement">Announcement</option>
                </select>
              </div>

              {/* Clear Filters Button */}
              {isFiltered && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 rounded-xl transition-all cursor-pointer self-start sm:self-auto flex items-center gap-1.5"
                >
                  <X size={13} />
                  <span>Clear Filters</span>
                </button>
              )}
            </div>

            {/* Showing count indicator */}
            <div className="text-xs text-gray-500 dark:text-gray-400 font-medium self-end sm:self-auto">
              Found <strong>{total}</strong> log entry{total === 1 ? '' : 'ies'}
            </div>
          </div>
        </div>
      </Card>

      {/* Error Notice */}
      {error && !loading && (
        <Card className="mb-6 p-6 dark:bg-gray-850 dark:border-gray-750">
          <ErrorState
            title="Failed to Load Logs"
            message={error}
            onRetry={() => fetchLogs()}
          />
        </Card>
      )}

      {/* Main Content Area */}
      {loading ? (
        <div>
          {/* Mobile skeleton */}
          <div className="block md:hidden space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <TaskCardSkeleton key={i} />
            ))}
          </div>
          {/* Desktop skeleton */}
          <div className="hidden md:block bg-white dark:bg-gray-850 rounded-2xl border border-gray-200 dark:border-gray-750 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-750 text-gray-600 dark:text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-3">Target</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                <TableRowSkeleton cols={6} rows={6} />
              </tbody>
            </table>
          </div>
        </div>
      ) : logs.length === 0 ? (
        <Card className="py-16 text-center dark:bg-gray-850 dark:border-gray-750">
          <EmptyState
            icon={ShieldAlert}
            title="No Activity Logs Found"
            description={
              isFiltered
                ? 'No records match your selected search or filter criteria. Try clearing filters.'
                : 'Administrative actions performed on tasks, courses, users, and announcements will appear here automatically.'
            }
            actionText={isFiltered ? 'Reset Filters' : undefined}
            onAction={isFiltered ? handleClearFilters : undefined}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table View (>= 768px) */}
          <div className="hidden md:block bg-white dark:bg-gray-850 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-750 text-gray-600 dark:text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-3">Target</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {logs.map((log) => {
                    const actionMeta = ACTION_CONFIG[log.action] || {
                      color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700',
                      dot: 'bg-gray-400',
                      icon: <Activity size={14} />,
                    };
                    const targetMeta = TARGET_TYPE_CONFIG[log.targetType] || {
                      bg: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
                      label: log.targetType,
                    };
                    const adminName = log.admin?.name || 'Administrator';
                    const adminEmail = log.admin?.email || '';

                    return (
                      <tr key={log._id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors group">
                        {/* Action Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${actionMeta.color}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${actionMeta.dot}`} />
                            <span>{log.action}</span>
                          </span>
                        </td>

                        {/* Target Entity Pill */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase ${targetMeta.bg}`}
                          >
                            {targetMeta.label}
                          </span>
                        </td>

                        {/* Description */}
                        <td className="py-3.5 px-4 max-w-md">
                          <p className="text-gray-900 dark:text-gray-100 font-semibold line-clamp-2 leading-relaxed">
                            {log.description || 'No description provided'}
                          </p>
                          {log.targetId && (
                            <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono mt-0.5 block truncate">
                              ID: {String(log.targetId)}
                            </span>
                          )}
                        </td>

                        {/* Administrator */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                              {adminName.slice(0, 2)}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-gray-900 dark:text-gray-100 block truncate">{adminName}</span>
                              <span className="text-[10px] text-gray-400 dark:text-gray-500 block truncate">{adminEmail}</span>
                            </div>
                          </div>
                        </td>

                        {/* Timestamp */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-gray-800 dark:text-gray-200 font-semibold">{formatTimeAgo(log.timestamp)}</div>
                          <div className="text-[10px] text-gray-400 dark:text-gray-500">
                            {new Date(log.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            · {new Date(log.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </div>
                        </td>

                        {/* View Button */}
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setSelectedLog(log);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors cursor-pointer"
                            title="Inspect log payload"
                          >
                            <Eye size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List View (< 768px) */}
          <div className="block md:hidden space-y-3">
            {logs.map((log) => {
              const actionMeta = ACTION_CONFIG[log.action] || {
                color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700',
                dot: 'bg-gray-400',
                icon: <Activity size={14} />,
              };
              const targetMeta = TARGET_TYPE_CONFIG[log.targetType] || {
                bg: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
                label: log.targetType,
              };
              const adminName = log.admin?.name || 'Administrator';

              return (
                <div
                  key={log._id}
                  onClick={() => {
                    setSelectedLog(log);
                    setIsModalOpen(true);
                  }}
                  className="p-3.5 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-750 shadow-2xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold border ${actionMeta.color}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${actionMeta.dot}`} />
                      <span>{log.action}</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${targetMeta.bg}`}
                    >
                      {targetMeta.label}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100 leading-snug line-clamp-2 mb-2.5">
                    {log.description || 'No description provided'}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-750">
                    <span className="flex items-center gap-1 truncate">
                      <UserIcon size={12} className="text-gray-400 dark:text-gray-500 shrink-0" />
                      <strong className="text-gray-700 dark:text-gray-300 truncate">{adminName}</strong>
                    </span>
                    <span className="shrink-0 font-medium text-gray-400 dark:text-gray-500">
                      {formatTimeAgo(log.timestamp)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 px-1">
              <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                Showing Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total logs)
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-lg text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                >
                  <ChevronLeft size={14} />
                  <span>Prev</span>
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = idx + 1;
                    } else if (page <= 3) {
                      pageNum = idx + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + idx;
                    } else {
                      pageNum = page - 2 + idx;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          page === pageNum
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-750'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-lg text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inspect Log Details Modal */}
      {selectedLog && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedLog(null);
          }}
          title={
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-indigo-600 dark:text-indigo-400" />
              <span>Activity Log Audit Record</span>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Action and Target Type header */}
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-750 flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Action</span>
                <span className="text-sm font-black text-gray-900 dark:text-gray-100 mt-0.5 block">{selectedLog.action}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Target Entity</span>
                <span className="px-2 py-0.5 rounded text-xs font-extrabold uppercase bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 mt-0.5 inline-block">
                  {selectedLog.targetType}
                </span>
              </div>
            </div>

            {/* Description Narrative */}
            <div>
              <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1">
                Description
              </span>
              <p className="p-3 bg-white dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-750 text-gray-900 dark:text-gray-100 text-sm font-medium leading-relaxed">
                {selectedLog.description}
              </p>
            </div>

            {/* Admin and Entity Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Administrator</span>
                <span className="font-bold text-gray-800 dark:text-gray-200 text-xs block mt-1">
                  {selectedLog.admin?.name || 'Administrator'}
                </span>
                <span className="text-gray-500 dark:text-gray-400 text-[11px] block">{selectedLog.admin?.email}</span>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono mt-0.5 block">
                  Admin ID: {String(selectedLog.adminId || selectedLog.admin?._id || 'N/A')}
                </span>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-750">
                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Target Reference</span>
                <span className="font-bold text-gray-800 dark:text-gray-200 text-xs block mt-1">
                  {selectedLog.targetType}
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono mt-0.5 block truncate">
                  Target ID: {String(selectedLog.targetId || 'N/A')}
                </span>
              </div>
            </div>

            {/* Forensics & Timestamps */}
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-750 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-medium">Exact Timestamp:</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 font-semibold">
                  {new Date(selectedLog.timestamp).toLocaleString([], {
                    dateStyle: 'full',
                    timeStyle: 'medium',
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-medium">ISO String:</span>
                <span className="font-mono text-gray-600 dark:text-gray-300">{new Date(selectedLog.timestamp).toISOString()}</span>
              </div>
              {selectedLog.ipAddress && (
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400 font-medium">IP Address:</span>
                  <span className="font-mono text-gray-700 dark:text-gray-200">{selectedLog.ipAddress}</span>
                </div>
              )}
              {selectedLog.userAgent && (
                <div className="flex flex-col gap-0.5 pt-1 border-t border-gray-200/60 dark:border-gray-700">
                  <span className="text-gray-500 dark:text-gray-400 font-medium">User Agent:</span>
                  <span className="font-mono text-[10px] text-gray-600 dark:text-gray-300 break-all">{selectedLog.userAgent}</span>
                </div>
              )}
            </div>

            {/* Detailed Context Payload (if present) */}
            {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
              <div>
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1">
                  Contextual Details Payload
                </span>
                <pre className="p-3 bg-gray-950 text-emerald-400 border border-gray-800 rounded-xl font-mono text-[11px] overflow-x-auto max-h-48 scrollbar-hide">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setSelectedLog(null);
                }}
                className="px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 rounded-xl font-bold cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </PageContainer>
  );
}

export default ActivityLogs;
