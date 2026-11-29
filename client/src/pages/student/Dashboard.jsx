import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Countdown from '../../components/common/Countdown';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { StatCardSkeleton, TaskCardSkeleton } from '../../components/common/Skeleton';
import PersonalProgressControl from '../../components/common/PersonalProgressControl';
import { useAuth } from '../../context/AuthContext';
import {
  BookOpen,
  Clock,
  Calendar,
  AlertCircle,
  HelpCircle,
  Search,
  ClipboardList,
  MapPin,
  FileText,
  CheckCircle2,
  Bell,
} from 'lucide-react';

const TYPE_CONFIG = {
  assignment: { label: 'Assignment', badge: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-850' },
  homework: { label: 'Homework', badge: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-850' },
  lab_report: { label: 'Lab Report', badge: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-850' },
  ct: { label: 'Class Test (CT)', badge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-850' },
  exam: { label: 'Exam', badge: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-850' },
  project: { label: 'Project', badge: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-850' },
  presentation: { label: 'Presentation', badge: 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-850' },
  other: { label: 'Other', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700' },
};

const PRIORITY_CONFIG = {
  high: { label: 'High Priority', badge: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-850', dot: 'bg-rose-500' },
  medium: { label: 'Medium Priority', badge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-850', dot: 'bg-amber-500' },
  low: { label: 'Low Priority', badge: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-850', dot: 'bg-sky-500' },
};

const STATUS_CONFIG = {
  published: { label: 'Official Published', badge: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-850', dot: 'bg-emerald-500' },
  draft: { label: 'Draft', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-750', dot: 'bg-gray-400' },
  archived: { label: 'Archived', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-750', dot: 'bg-gray-400' },
};

function StudentDashboard() {
  const { user, token } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [coursesCount, setCoursesCount] = useState(0);
  const [recentNotice, setRecentNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // 'all', 'urgent', 'week', 'high_priority'

  // Modal state: See Details with Cards
  const [detailsModalTask, setDetailsModalTask] = useState(null);

  const fetchDashboardData = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [tasksRes, coursesRes, notifsRes] = await Promise.all([
        fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/courses', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/notifications?limit=1', { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const tasksData = await tasksRes.json();
      const coursesData = await coursesRes.json();
      const notifsData = await notifsRes.json();

      if (!tasksRes.ok) {
        throw new Error(tasksData.message || 'Failed to fetch academic tasks');
      }

      setTasks(tasksData.data || []);

      if (coursesRes.ok && coursesData.success) {
        setCoursesCount(coursesData.count || 0);
      }

      if (notifsRes.ok && notifsData.success && notifsData.data?.length > 0) {
        setRecentNotice(notifsData.data[0]);
      }
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
      setError(err.message || 'Unable to connect to the database');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  // Derived KPI Stats from live Atlas data
  const totalTasks = tasks.length;
  const now = Date.now();
  const urgentTasks = tasks.filter((t) => {
    const diffDays = (new Date(t.deadline).getTime() - now) / (1000 * 60 * 60 * 24);
    return diffDays > 0 && diffDays <= 3;
  });
  const completedTasks = tasks.filter((t) => t.userProgress?.status === 'Completed');
  const inProgressTasks = tasks.filter((t) => t.userProgress?.status === 'In Progress');
  const notStartedTasks = tasks.filter(
    (t) => !t.userProgress?.status || t.userProgress?.status === 'Not Started'
  );

  const stats = [
    {
      label: 'Official Tasks',
      value: totalTasks.toString(),
      icon: <ClipboardList size={22} />,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      label: 'My Completed Tasks',
      value: `${completedTasks.length}/${totalTasks}`,
      icon: <CheckCircle2 size={22} />,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'My In Progress',
      value: inProgressTasks.length.toString(),
      icon: <Clock size={22} />,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Urgent Deadlines (< 3d)',
      value: urgentTasks.length.toString(),
      icon: <AlertCircle size={22} />,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
    },
  ];

  // Callback to update local state when student changes their progress status
  const handlePersonalProgressChange = (taskId, newStatus, updatedDoc) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t._id === taskId) {
          return {
            ...t,
            userProgress: {
              ...(t.userProgress || {}),
              status: newStatus,
              notes: updatedDoc?.notes !== undefined ? updatedDoc.notes : t.userProgress?.notes,
              completedAt:
                updatedDoc?.completedAt !== undefined
                  ? updatedDoc.completedAt
                  : newStatus === 'Completed'
                  ? new Date().toISOString()
                  : null,
              updatedAt: updatedDoc?.updatedAt || new Date().toISOString(),
            },
          };
        }
        return t;
      })
    );

    setDetailsModalTask((prev) => {
      if (prev && prev._id === taskId) {
        return {
          ...prev,
          userProgress: {
            ...(prev.userProgress || {}),
            status: newStatus,
            notes: updatedDoc?.notes !== undefined ? updatedDoc.notes : prev.userProgress?.notes,
            completedAt:
              updatedDoc?.completedAt !== undefined
                ? updatedDoc.completedAt
                : newStatus === 'Completed'
                ? new Date().toISOString()
                : null,
          },
        };
      }
      return prev;
    });
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const compactQ = q.replace(/[\s\-]+/g, '');
      const matchTitle = t.title?.toLowerCase().includes(q);
      const matchDesc = t.description?.toLowerCase().includes(q);
      const matchLoc = t.location?.toLowerCase().includes(q);
      const matchType = t.type?.toLowerCase().includes(q) || (t.type === 'ct' && q.includes('class test'));
      const matchPriority = t.priority?.toLowerCase().includes(q);

      const courseCode = t.course?.courseCode || t.course?.code || (typeof t.course === 'string' ? t.course : '');
      const courseTitle = t.course?.courseName || t.course?.title || '';
      const teacher = t.course?.teacher || t.course?.instructor || '';

      const matchCourseCode =
        courseCode.toLowerCase().includes(q) ||
        (compactQ && courseCode.toLowerCase().replace(/[\s\-]+/g, '').includes(compactQ));
      const matchCourseTitle = courseTitle.toLowerCase().includes(q);
      const matchTeacher = teacher.toLowerCase().includes(q);

      if (
        !matchTitle &&
        !matchDesc &&
        !matchLoc &&
        !matchType &&
        !matchPriority &&
        !matchCourseCode &&
        !matchCourseTitle &&
        !matchTeacher
      ) {
        return false;
      }
    }

    const userStatus = t.userProgress?.status || 'Not Started';
    if (filterTab === 'in_progress') return userStatus === 'In Progress';
    if (filterTab === 'completed') return userStatus === 'Completed';
    if (filterTab === 'not_started') return userStatus === 'Not Started';

    const diffDays = (new Date(t.deadline).getTime() - now) / (1000 * 60 * 60 * 24);
    if (filterTab === 'urgent') return diffDays > 0 && diffDays <= 3;
    if (filterTab === 'week') return diffDays > 0 && diffDays <= 7;
    if (filterTab === 'high_priority') return t.priority === 'high';
    return true;
  });

  return (
    <PageContainer
      title="Student Dashboard"
      subtitle={`Welcome back, ${user?.name || 'Student'}! Here is your official academic task schedule.`}
    >
      {/* Real-time KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mb-6 sm:mb-8">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          : stats.map((stat) => (
              <Card
                key={stat.label}
                className="!p-0 overflow-hidden shadow-xs border border-gray-100 dark:border-gray-800"
              >
                <div className="flex items-center gap-2.5 sm:gap-4 p-3 sm:p-5">
                  <div
                    className={`p-2.5 sm:p-3 rounded-xl ${stat.bg} dark:bg-gray-800 ${stat.color} shadow-inner shrink-0`}
                  >
                    {stat.icon}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xl sm:text-2xl font-extrabold ${stat.color}`}>
                      {stat.value}
                    </div>
                    <div className="text-[11px] sm:text-xs md:text-sm font-semibold text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {stat.label}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
      </div>

      {/* Official Announcement Banner */}
      {recentNotice && (
        <div className="mb-6 sm:mb-8 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-blue-50/90 via-indigo-50/80 to-blue-50/90 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-blue-950/40 border border-blue-200/80 dark:border-blue-900/40 flex items-center justify-between gap-3 sm:gap-4 shadow-2xs">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="p-2 sm:p-2.5 bg-blue-600 text-white rounded-xl shadow-xs shrink-0">
              <Bell size={17} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-0.5">
                <span className="text-xs sm:text-sm font-bold text-blue-950 dark:text-blue-100 truncate">
                  {recentNotice.title}
                </span>
                <span className="text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 uppercase tracking-wide">
                  {recentNotice.type?.replace('_', ' ')}
                </span>
                {!recentNotice.isRead && (
                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" title="Unread" />
                )}
              </div>
              <p className="text-xs text-blue-800/80 dark:text-blue-200/70 truncate">{recentNotice.message}</p>
            </div>
          </div>
          <Link
            to="/notifications"
            className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 whitespace-nowrap hover:underline flex items-center gap-1 shrink-0"
          >
            <span>All Notices</span>
            <span>&rarr;</span>
          </Link>
        </div>
      )}

      {/* Main Section Header with Search and Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <span>Official Academic Tasks</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              Admin Assigned
            </span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Real-time synchronization with official admin postings
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            placeholder="Search by title, course..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-xs"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 scrollbar-hide">
        {[
          { id: 'all', label: `All Tasks (${tasks.length})` },
          { id: 'in_progress', label: `In Progress (${inProgressTasks.length})` },
          { id: 'completed', label: `Completed (${completedTasks.length})` },
          { id: 'not_started', label: `Not Started (${notStartedTasks.length})` },
          { id: 'urgent', label: `Urgent < 3 Days (${urgentTasks.length})` },
          { id: 'week', label: 'Due This Week' },
          { id: 'high_priority', label: 'High Priority' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id)}
            className={`
              px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer
              ${
                filterTab === tab.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-800'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <TaskCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load academic tasks"
          message={error}
          onRetry={fetchDashboardData}
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={48} />}
          title="No Academic Tasks Found"
          message={
            searchQuery || filterTab !== 'all'
              ? 'No tasks match your current search or filter criteria. Try resetting filters.'
              : 'There are currently no official academic tasks assigned by administrators.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTasks.map((task) => {
            const deadlineDate = new Date(task.deadline);
            const startDate = task.startDate ? new Date(task.startDate) : new Date(task.createdAt);
            const totalDays = Math.max(
              1,
              Math.ceil((deadlineDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
            );

            const typeConfig = TYPE_CONFIG[task.type] || {
              label: task.type || 'Task',
              badge: 'bg-gray-50 text-gray-700 border-gray-200',
            };
            const priorityConfig = PRIORITY_CONFIG[task.priority] || {
              label: task.priority || 'Medium',
              badge: 'bg-amber-50 text-amber-700 border-amber-200',
              dot: 'bg-amber-500',
            };
            const statusConfig = STATUS_CONFIG[task.status] || {
              label: 'Official Published',
              badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              dot: 'bg-emerald-500',
            };

            return (
              <Card
                key={task._id}
                className="flex flex-col justify-between bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer"
                onClick={() => setDetailsModalTask(task)}
              >
                <div>
                  {/* Card Header: Course + Official Status */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                      <BookOpen size={13} className="shrink-0" />
                      <span className="truncate max-w-[150px]">
                        {task.course?.courseCode || task.course?.code || 'General'}
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusConfig.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                      {statusConfig.label}
                    </span>
                  </div>

                  {/* Course Full Title */}
                  {(task.course?.courseName || task.course?.title) && (
                    <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2 truncate">
                      {task.course?.courseName || task.course?.title}
                    </div>
                  )}

                  {/* Badges: Task Type + Priority */}
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${typeConfig.badge}`}
                    >
                      {typeConfig.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${priorityConfig.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${priorityConfig.dot}`} />
                      {priorityConfig.label}
                    </span>
                  </div>

                  {/* Task Title */}
                  <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-2 leading-snug line-clamp-2">
                    {task.title}
                  </h3>

                  {/* Description snippet */}
                  {task.description && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 mb-4 leading-relaxed">
                      {task.description}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3.5 mt-auto">
                  {/* Deadline Date & Time */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                      <Clock size={14} className="text-gray-400 dark:text-gray-500" />
                      Deadline:
                    </span>
                    <span className="font-bold text-gray-800 dark:text-gray-200">
                      {deadlineDate.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {/* Real-time Ticking Countdown with Progress Bar */}
                  <div className="bg-gray-50/80 dark:bg-gray-800/40 p-2.5 rounded-xl border border-gray-100 dark:border-gray-800">
                    <Countdown startDate={startDate} deadline={task.deadline} />
                  </div>

                  {/* Student Personal Progress Toggle Bar */}
                  <div className="pt-1">
                    <PersonalProgressControl
                      taskId={task._id}
                      currentStatus={task.userProgress?.status || 'Not Started'}
                      onStatusChange={(newStatus, updatedDoc) => {
                        handlePersonalProgressChange(task._id, newStatus, updatedDoc);
                      }}
                      variant="toggle"
                    />
                  </div>

                  {/* Primary Action: See Details */}
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailsModalTask(task);
                      }}
                      className="text-xs font-bold py-2.5 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <FileText size={15} />
                      See Details
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ─── Task Details with Cards Modal ────────────────────────────────────── */}
      {detailsModalTask && (
        <Modal
          isOpen={!!detailsModalTask}
          onClose={() => setDetailsModalTask(null)}
          title={`Task Details: ${detailsModalTask.title}`}
          size="lg"
        >
          <div className="space-y-4">
            {/* Card 1: Task Overview & Instructions Card */}
            <div className="bg-gradient-to-r from-blue-50/90 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 p-4 rounded-xl border border-blue-100 dark:border-blue-900/40 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-gray-900 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 shadow-2xs">
                  <BookOpen size={14} />
                  {detailsModalTask.course?.courseCode || detailsModalTask.course?.code || 'General'}
                  {(detailsModalTask.course?.courseName || detailsModalTask.course?.title)
                    ? ` • ${detailsModalTask.course?.courseName || detailsModalTask.course?.title}`
                    : ''}
                </span>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                    {TYPE_CONFIG[detailsModalTask.type]?.label || detailsModalTask.type}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                    {PRIORITY_CONFIG[detailsModalTask.priority]?.label || detailsModalTask.priority}
                  </span>
                </div>
              </div>

              {/* Deadline & Location info */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-700 dark:text-gray-300 pt-1 border-t border-blue-100/60 dark:border-blue-900/30">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock size={14} className="text-blue-600 dark:text-blue-400" />
                  Due: {new Date(detailsModalTask.deadline).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
                {detailsModalTask.location && (
                  <span className="flex items-center gap-1.5 font-medium">
                    <MapPin size={14} className="text-blue-600 dark:text-blue-400" />
                    {detailsModalTask.location}
                  </span>
                )}
              </div>

              {/* Time Progress Bar in Modal */}
              <div className="pt-2 border-t border-blue-100/60 dark:border-blue-900/30 bg-white/60 dark:bg-gray-900/60 p-2.5 rounded-lg border border-blue-100/60 dark:border-blue-900/30">
                <Countdown
                  startDate={detailsModalTask.startDate || detailsModalTask.createdAt}
                  deadline={detailsModalTask.deadline}
                />
              </div>

              {/* Task Description Card */}
              {detailsModalTask.description && (
                <div className="pt-2 border-t border-blue-100/60 dark:border-blue-900/30">
                  <h5 className="text-[11px] font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider mb-1">
                    Instructions & Overview:
                  </h5>
                  <p className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed bg-white/80 dark:bg-gray-900/80 p-2.5 rounded-lg border border-blue-100/70 dark:border-gray-800">
                    {detailsModalTask.description}
                  </p>
                </div>
              )}
            </div>

            {/* Student Personal Progress Card in Modal */}
            <PersonalProgressControl
              taskId={detailsModalTask._id}
              currentStatus={detailsModalTask.userProgress?.status || 'Not Started'}
              initialNotes={detailsModalTask.userProgress?.notes || ''}
              completedAt={detailsModalTask.userProgress?.completedAt}
              onStatusChange={(newStatus, updatedDoc) => {
                handlePersonalProgressChange(detailsModalTask._id, newStatus, updatedDoc);
              }}
              variant="expanded"
            />

            {/* Card 2: Questions Section with Cards */}
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <HelpCircle size={16} className="text-blue-600" />
                <span>Task Questions</span>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 text-blue-800">
                  {detailsModalTask.questions?.length || 0}
                </span>
              </h4>

              {(() => {
                const totalMarks = (detailsModalTask.questions || []).reduce(
                  (sum, q) => sum + (typeof q.marks === 'number' ? q.marks : 0),
                  0
                );
                return totalMarks > 0 ? (
                  <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs font-bold shadow-2xs">
                    {totalMarks} Total Marks
                  </span>
                ) : null;
              })()}
            </div>

            {/* Questions Cards List */}
            {!detailsModalTask.questions || detailsModalTask.questions.length === 0 ? (
              <div className="text-center py-8 px-4 bg-gray-50 dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-800">
                <HelpCircle size={32} className="mx-auto text-gray-400 mb-2" />
                <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No Questions Attached</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
                  The administrator has not attached individual numbered questions to this task.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1 scrollbar-hide">
                {detailsModalTask.questions.map((q, idx) => (
                  <div
                    key={q._id || idx}
                    className="p-4 bg-white dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-800 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-all space-y-2"
                  >
                    {/* Question Card Top Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-extrabold text-xs">
                          {q.questionNumber ? `Q${q.questionNumber}` : `#${idx + 1}`}
                        </span>
                        {q.type && (
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-[10px] font-semibold uppercase tracking-wider">
                            {q.type.replace('_', ' ')}
                          </span>
                        )}
                      </div>

                      {typeof q.marks === 'number' && q.marks !== null ? (
                        <span className="px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold rounded-lg text-xs shrink-0 shadow-2xs">
                          {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium rounded-lg text-xs border border-gray-200 dark:border-gray-700 shrink-0">
                          Ungraded
                        </span>
                      )}
                    </div>

                    {/* Question Prompt */}
                    <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm leading-snug">
                      {q.title}
                    </h4>

                    {/* Question Description / Instructions */}
                    {q.description && (
                      <div className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed bg-gray-50/80 dark:bg-gray-900/70 p-2.5 rounded-lg border border-gray-100 dark:border-gray-800">
                        {q.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex justify-end pt-3 border-t border-gray-100">
              <Button variant="secondary" onClick={() => setDetailsModalTask(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </PageContainer>
  );
}

export default StudentDashboard;
