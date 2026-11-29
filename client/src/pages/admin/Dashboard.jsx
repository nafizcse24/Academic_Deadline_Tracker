import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import ErrorState from '../../components/common/ErrorState';
import { StatCardSkeleton, ChartSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import {
  Users,
  ClipboardList,
  BookOpen,
  AlertTriangle,
  Plus,
  ArrowRight,
  Clock,
  Sparkles,
  CheckCircle2,
  Calendar,
  Layers,
  TrendingUp,
  Activity,
  PieChart,
  BarChart3,
  FileText,
  RefreshCw,
  Award,
  Flame,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
  ListTodo,
} from 'lucide-react';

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

const getActionMeta = (action) => {
  switch (action) {
    case 'CREATE_TASK':
      return { label: 'Created Task', icon: '📝', color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/50' };
    case 'UPDATE_TASK':
      return { label: 'Updated Task', icon: '✏️', color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/50' };
    case 'DELETE_TASK':
      return { label: 'Deleted Task', icon: '🗑️', color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/50' };
    case 'DUPLICATE_TASK':
      return { label: 'Duplicated Task', icon: '📋', color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800/50' };
    case 'CREATE_COURSE':
      return { label: 'Created Course', icon: '📚', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50' };
    case 'UPDATE_COURSE':
      return { label: 'Updated Course', icon: '📘', color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800/50' };
    case 'DELETE_COURSE':
      return { label: 'Deleted Course', icon: '🗑️', color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/50' };
    case 'CREATE_NOTIFICATION':
    case 'BROADCAST_NOTIFICATION':
      return { label: 'Broadcasted Notice', icon: '📢', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/50' };
    case 'DELETE_NOTIFICATION':
      return { label: 'Deleted Notice', icon: '🗑️', color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50' };
    case 'UPDATE_USER':
      return { label: 'Updated User', icon: '👤', color: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800/50' };
    default:
      return { label: action || 'Activity', icon: '⚡', color: 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700' };
  }
};

const getUrgencyBadge = (diffHours) => {
  if (diffHours <= 48) {
    return {
      text: `${diffHours}h left`,
      badge: 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800/60 font-extrabold',
      dot: 'bg-rose-600 dark:bg-rose-400 animate-ping',
    };
  }
  const days = Math.ceil(diffHours / 24);
  if (days <= 3) {
    return {
      text: `${days}d left`,
      badge: 'bg-orange-100 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/60 font-bold',
      dot: 'bg-orange-500',
    };
  }
  if (days <= 5) {
    return {
      text: `${days}d left`,
      badge: 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 font-bold',
      dot: 'bg-amber-500',
    };
  }
  return {
    text: `${days}d left`,
    badge: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 font-bold',
    dot: 'bg-emerald-500',
  };
};

function AdminDashboard() {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  const fetchStats = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to fetch dashboard statistics');
      }
      setStatsData(data.data);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Failed to load admin dashboard stats:', err);
      setError(err.message || 'Failed to load statistics from MongoDB Atlas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [token]);

  const summary = statsData?.summary || {
    totalStudents: 0,
    activeStudents: 0,
    totalCourses: 0,
    activeCourses: 0,
    totalAcademicTasks: 0,
    assignments: 0,
    homework: 0,
    labReports: 0,
    cts: 0,
    exams: 0,
    projects: 0,
    presentations: 0,
    completedStudentTasks: 0,
    overdueTasks: 0,
    upcomingDeadlines: 0,
  };

  const charts = statsData?.charts || {
    tasksByType: [],
    tasksByCourse: [],
    upcomingDeadlines: [],
    completionStatistics: { completed: 0, inProgress: 0, notStarted: 0, completionRate: 0 },
    userActivity: { byAction: [], recentLogs: [] },
    taskCreationTrends: [],
  };

  // ─── 4 Hero KPI Cards ───────────────────────────────────────────────────────
  const heroKpis = [
    {
      label: 'Total Students',
      value: summary.totalStudents,
      subtext: `${summary.activeStudents} Active Students`,
      icon: <Users size={22} />,
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50',
      to: '/admin/users',
    },
    {
      label: 'Total Courses',
      value: summary.totalCourses,
      subtext: `${summary.activeCourses || summary.totalCourses} Active Curricula`,
      icon: <BookOpen size={22} />,
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50',
      to: '/admin/courses',
    },
    {
      label: 'Academic Tasks',
      value: summary.totalAcademicTasks,
      subtext: `${summary.upcomingDeadlines} Upcoming • ${summary.overdueTasks} Overdue`,
      icon: <ClipboardList size={22} />,
      color: 'text-blue-600 dark:text-blue-400',
      bg: 'bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50',
      to: '/admin/tasks',
    },
    {
      label: 'Completed Tasks',
      value: summary.completedStudentTasks,
      subtext: `${charts.completionStatistics.completionRate}% Completion Rate`,
      icon: <CheckCircle2 size={22} />,
      color: 'text-teal-600 dark:text-teal-400',
      bg: 'bg-teal-50 dark:bg-teal-950/40 border border-teal-100 dark:border-teal-900/50',
      to: '/admin/analytics',
    },
  ];

  // ─── Task Type Breakdown Cards ──────────────────────────────────────────────
  const taskTypeCards = [
    { label: 'Assignments', count: summary.assignments, color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50' },
    { label: 'Homework', count: summary.homework, color: 'text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-900/30 border-cyan-200 dark:border-cyan-800/50' },
    { label: 'Lab Reports', count: summary.labReports, color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800/50' },
    { label: 'Class Tests (CTs)', count: summary.cts, color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/50' },
    { label: 'Exams & Quizzes', count: summary.exams, color: 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800/50' },
    { label: 'Projects', count: summary.projects, color: 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800/50' },
    { label: 'Presentations', count: summary.presentations, color: 'text-pink-700 dark:text-pink-300 bg-pink-50 dark:bg-pink-900/30 border-pink-200 dark:border-pink-800/50' },
    { label: 'Upcoming Deadlines', count: summary.upcomingDeadlines, color: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 dark:border-indigo-800/50' },
    { label: 'Overdue Tasks', count: summary.overdueTasks, color: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800/50' },
  ];

  return (
    <PageContainer
      title="Admin Data Statistics Dashboard"
      subtitle={`Welcome, ${user?.name || 'Administrator'}! Real-time academic system intelligence backed by MongoDB Atlas aggregation queries.`}
      actions={
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Refresh database statistics"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
            <span>Refresh</span>
          </button>
          <Link to="/admin/tasks">
            <Button size="sm" className="gap-1.5 shadow-md shadow-indigo-500/20" role="admin">
              <Plus size={16} /> Create Task
            </Button>
          </Link>
        </div>
      }
    >
      {/* Last Refreshed Notice */}
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-5 px-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Live Atlas Aggregation Pipeline</span>
        </span>
        <span className="text-[11px] font-medium">
          Updated: {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </div>

      {/* Error state */}
      {error && !loading && (
        <ErrorState message={error} onRetry={fetchStats} />
      )}

      {/* ─── ROW 1: 4 Hero KPI Cards ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 mb-6">
        {loading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          heroKpis.map((kpi) => (
            <Link key={kpi.label} to={kpi.to} className="block transition-transform hover:-translate-y-0.5">
              <Card className="!p-0 overflow-hidden hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-md transition-all">
                <div className="flex items-center gap-3.5 p-4 sm:p-5">
                  <div className={`p-3 rounded-2xl ${kpi.bg} ${kpi.color} shadow-inner shrink-0`}>
                    {kpi.icon}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-2xl sm:text-3xl font-black ${kpi.color} tracking-tight`}>
                      {kpi.value}
                    </div>
                    <div className="text-xs font-bold text-gray-800 dark:text-gray-100 truncate mt-0.5">{kpi.label}</div>
                    <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400 truncate mt-0.5">{kpi.subtext}</div>
                  </div>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>

      {/* ─── ROW 2: All Academic Task Types Breakdown Grid ──────────────────── */}
      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-gray-100 dark:border-gray-750">
          <h3 className="text-xs font-extrabold text-gray-600 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
            <Layers size={15} className="text-indigo-600 dark:text-indigo-400" />
            Academic Task Types & Status Breakdown
          </h3>
          <span className="text-xs text-gray-400 dark:text-gray-500 font-semibold">Total: {summary.totalAcademicTasks} Tasks</span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 sm:gap-2.5">
          {taskTypeCards.map((card) => (
            <div
              key={card.label}
              className={`p-2.5 sm:p-3 rounded-xl border flex flex-col justify-between transition-all hover:scale-[1.02] shadow-2xs ${card.color}`}
            >
              <span className="text-[10px] sm:text-[11px] font-bold opacity-90 truncate">{card.label}</span>
              <span className="text-lg sm:text-2xl font-black mt-1">
                {loading ? '—' : card.count}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* ─── ROW 3: Charts: Tasks by Type & Tasks by Course ──────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Chart 1: Tasks by Type */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <PieChart size={18} className="text-indigo-600 dark:text-indigo-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">Tasks by Type</span>
              </div>
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Distribution</span>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : charts.tasksByType.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              <ClipboardList size={32} className="mx-auto mb-2 opacity-40 text-gray-400" />
              No task types recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Proportional Segmented Bar */}
              <div className="h-3.5 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex shadow-inner">
                {charts.tasksByType.map((t) => (
                  <div
                    key={t.type}
                    style={{ width: `${t.pct}%`, backgroundColor: t.color }}
                    className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                    title={`${t.label}: ${t.count} (${t.pct}%)`}
                  />
                ))}
              </div>

              {/* Legend & List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {charts.tasksByType.map((t) => (
                  <div
                    key={t.type}
                    className="flex items-center justify-between p-2.5 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-750 hover:bg-white dark:hover:bg-gray-800 hover:border-gray-200 dark:hover:border-gray-700 transition-all"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 truncate">{t.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="text-xs font-extrabold text-gray-900 dark:text-gray-100">{t.count}</span>
                      <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500">({t.pct}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Chart 2: Tasks by Course */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <BookOpen size={18} className="text-emerald-600 dark:text-emerald-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">Tasks by Course</span>
              </div>
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Curriculum Load</span>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : charts.tasksByCourse.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              <BookOpen size={32} className="mx-auto mb-2 opacity-40 text-gray-400" />
              No courses with assigned tasks yet.
            </div>
          ) : (
            <div className="space-y-3">
              {charts.tasksByCourse.map((c) => (
                <div key={c.courseId || c.courseCode} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 rounded-md border border-emerald-200 dark:border-emerald-800/50 text-[10px] font-extrabold">
                        {c.courseCode}
                      </span>
                      <span className="truncate max-w-[200px] text-gray-600 dark:text-gray-400 font-medium">{c.courseName}</span>
                    </span>
                    <span className="text-gray-900 dark:text-gray-100 font-extrabold shrink-0">
                      {c.count} task{c.count === 1 ? '' : 's'} <span className="text-gray-400 dark:text-gray-500 text-[10px]">({c.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(5, c.pct)}%` }}
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ─── ROW 4: Completion Statistics & Task Creation Trends ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Chart 3: Completion Statistics */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <CheckCircle size={18} className="text-teal-600 dark:text-teal-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">Student Completion Statistics</span>
              </div>
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Personal Progress</span>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : (
            <div className="space-y-5">
              {/* Progress Summary Ring / Header */}
              <div className="flex items-center justify-between p-4 bg-teal-50/60 dark:bg-teal-950/30 rounded-2xl border border-teal-100 dark:border-teal-900/50">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-teal-600 text-white rounded-2xl shadow-sm">
                    <Award size={24} />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-teal-900 dark:text-teal-200">
                      {charts.completionStatistics.completionRate}%
                    </div>
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">Overall Student Completion Rate</div>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-white dark:bg-gray-800 text-teal-800 dark:text-teal-300 rounded-full border border-teal-200 dark:border-teal-800 shadow-2xs">
                  {charts.completionStatistics.totalEntries} Tracked Statuses
                </span>
              </div>

              {/* Progress Counters Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl text-center">
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-0.5">Completed</div>
                  <div className="text-xl font-black text-emerald-800 dark:text-emerald-200">{charts.completionStatistics.completed}</div>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl text-center">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300 mb-0.5">In Progress</div>
                  <div className="text-xl font-black text-amber-800 dark:text-amber-200">{charts.completionStatistics.inProgress}</div>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-center">
                  <div className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-0.5">Not Started</div>
                  <div className="text-xl font-black text-gray-800 dark:text-gray-200">{charts.completionStatistics.notStarted}</div>
                </div>
              </div>

              {/* Segmented bar */}
              <div className="space-y-1.5 pt-1">
                <div className="h-3 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex shadow-inner">
                  <div
                    style={{
                      width: `${
                        charts.completionStatistics.totalEntries > 0
                          ? (charts.completionStatistics.completed / charts.completionStatistics.totalEntries) * 100
                          : 0
                      }%`,
                    }}
                    className="bg-emerald-500 h-full transition-all"
                    title={`Completed: ${charts.completionStatistics.completed}`}
                  />
                  <div
                    style={{
                      width: `${
                        charts.completionStatistics.totalEntries > 0
                          ? (charts.completionStatistics.inProgress / charts.completionStatistics.totalEntries) * 100
                          : 0
                      }%`,
                    }}
                    className="bg-amber-500 h-full transition-all"
                    title={`In Progress: ${charts.completionStatistics.inProgress}`}
                  />
                  <div
                    style={{
                      width: `${
                        charts.completionStatistics.totalEntries > 0
                          ? (charts.completionStatistics.notStarted / charts.completionStatistics.totalEntries) * 100
                          : 0
                      }%`,
                    }}
                    className="bg-gray-300 dark:bg-gray-600 h-full transition-all"
                    title={`Not Started: ${charts.completionStatistics.notStarted}`}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-bold text-gray-400 dark:text-gray-500 px-1">
                  <span className="text-emerald-700 dark:text-emerald-400">● Completed</span>
                  <span className="text-amber-700 dark:text-amber-400">● In Progress</span>
                  <span className="text-gray-500 dark:text-gray-400">● Not Started</span>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Chart 4: Task Creation Trends */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-blue-600 dark:text-blue-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">Task Creation Trends (Last 30 Days)</span>
              </div>
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Activity Velocity</span>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : charts.taskCreationTrends.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              <TrendingUp size={32} className="mx-auto mb-2 opacity-40 text-gray-400" />
              No task creations in the last 30 days.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Daily Creation Frequency</span>
                <span className="font-bold text-gray-800 dark:text-gray-200">
                  {charts.taskCreationTrends.reduce((sum, d) => sum + d.count, 0)} Tasks Created
                </span>
              </div>

              {/* Responsive SVG Column Chart */}
              <div className="overflow-x-auto scrollbar-hide pb-1">
                <div className="h-44 min-w-[480px] w-full flex items-end gap-2 pt-6 pb-2 px-2 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-750">
                  {(() => {
                    const maxCount = Math.max(1, ...charts.taskCreationTrends.map((d) => d.count));
                    return charts.taskCreationTrends.map((d) => {
                      const heightPct = Math.round((d.count / maxCount) * 100);
                      return (
                        <div key={d._id} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                            {d.count}
                          </span>
                          <div
                            style={{ height: `${Math.max(12, heightPct)}%` }}
                            className="w-full max-w-[28px] bg-indigo-500 hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-t-lg transition-all shadow-xs"
                            title={`${d._id}: ${d.count} task${d.count === 1 ? '' : 's'}`}
                          />
                          <span className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 truncate max-w-[36px]">
                            {d._id.slice(5)}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* ─── ROW 5: Upcoming Deadlines & User Activity ────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Chart 5: Upcoming Deadlines Timeline */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-rose-600 dark:text-rose-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">Upcoming Academic Deadlines</span>
              </div>
              <Link to="/admin/tasks" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                View All <ChevronRight size={14} />
              </Link>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : charts.upcomingDeadlines.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-500 opacity-60" />
              <p className="font-bold text-gray-700 dark:text-gray-300">No Upcoming Deadlines</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">All scheduled tasks have concluded or are in draft.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-750">
              {charts.upcomingDeadlines.map((t) => {
                const urgency = getUrgencyBadge(t.diffHours);
                return (
                  <div
                    key={t._id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 rounded-md text-[10px] font-extrabold uppercase">
                          {t.courseCode}
                        </span>
                        <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-md text-[10px] font-bold">
                          {t.typeLabel}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${urgency.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${urgency.dot}`} />
                          {urgency.text}
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {t.title}
                      </h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                        Due: {new Date(t.deadline).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <Link
                      to="/admin/tasks"
                      className="p-2 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors shrink-0"
                      title="Manage in Tasks"
                    >
                      <ExternalLink size={15} />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Chart 6: User Activity & Audit Logs */}
        <Card
          title={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-violet-600 dark:text-violet-400" />
                <span className="font-bold text-gray-900 dark:text-gray-100">User Activity & Audit Trail</span>
              </div>
              <Link
                to="/admin/logs"
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 hover:underline flex items-center gap-1"
              >
                <span>View All Logs</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          }
        >
          {loading ? (
            <ChartSkeleton />
          ) : charts.userActivity.recentLogs.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              <ShieldCheck size={32} className="mx-auto mb-2 text-gray-400 opacity-60" />
              No administrative activity recorded yet.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Action type tags */}
              {charts.userActivity.byAction.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pb-2 border-b border-gray-100 dark:border-gray-750">
                  {charts.userActivity.byAction.map((a) => (
                    <span
                      key={a.action}
                      className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 text-[10px] font-bold rounded-md"
                    >
                      {a.action}: <strong className="text-indigo-600 dark:text-indigo-400">{a.count}</strong>
                    </span>
                  ))}
                </div>
              )}

              {/* Recent activity stream */}
              <div className="flex flex-col gap-2.5">
                {charts.userActivity.recentLogs.map((log) => {
                  const meta = getActionMeta(log.action);
                  const title = log.details?.title || log.details?.code || log.entityType;
                  return (
                    <div
                      key={log._id}
                      className="flex items-center justify-between p-2.5 bg-gray-50/70 dark:bg-gray-900/60 hover:bg-white dark:hover:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-750 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base p-1.5 bg-white dark:bg-gray-800 rounded-lg shadow-2xs border border-gray-100 dark:border-gray-700 shrink-0">
                          {meta.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${meta.color}`}>
                              {meta.label}
                            </span>
                            <span className="truncate">{title}</span>
                          </div>
                          <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                            By <strong className="text-gray-700 dark:text-gray-300">{log.admin?.name || 'Administrator'}</strong>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 shrink-0 ml-2">
                        {timeAgo(log.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}

export default AdminDashboard;
