import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { TaskCardSkeleton } from '../../components/common/Skeleton';
import Countdown from '../../components/common/Countdown';
import PersonalProgressControl from '../../components/common/PersonalProgressControl';
import { useAuth } from '../../context/AuthContext';
import {
  X,
  Search,
  SearchX,
  BookOpen,
  Calendar,
  MapPin,
  Clock,
  HelpCircle,
  AlertCircle,
  FileText,
  CheckCircle2,
  ArrowUpDown,
  Filter,
  RefreshCw,
} from 'lucide-react';

const TASK_TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'homework', label: 'Homework' },
  { value: 'lab_report', label: 'Lab Report' },
  { value: 'ct', label: 'Class Test (CT)' },
  { value: 'exam', label: 'Exam' },
  { value: 'project', label: 'Project' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'other', label: 'Other' },
];

const TYPE_CONFIG = {
  assignment: { label: 'Assignment', badge: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/50' },
  homework: { label: 'Homework', badge: 'bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/50' },
  lab_report: { label: 'Lab Report', badge: 'bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/50' },
  ct: { label: 'Class Test (CT)', badge: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50' },
  exam: { label: 'Exam', badge: 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/50' },
  project: { label: 'Project', badge: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50' },
  presentation: { label: 'Presentation', badge: 'bg-pink-50 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-800/50' },
  other: { label: 'Other', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700' },
};

const PRIORITIES = [
  { value: 'all', label: 'All Priorities' },
  { value: 'high', label: 'High Priority' },
  { value: 'medium', label: 'Medium Priority' },
  { value: 'low', label: 'Low Priority' },
];

const PRIORITY_CONFIG = {
  high: { label: 'High Priority', badge: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50', dot: 'bg-rose-500' },
  medium: { label: 'Medium Priority', badge: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50', dot: 'bg-amber-500' },
  low: { label: 'Low Priority', badge: 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/50', dot: 'bg-sky-500' },
};

const STUDENT_STATUSES = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Not Started', label: 'Not Started' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Completed', label: 'Completed' },
];

const STATUS_CONFIG = {
  published: { label: 'Official Published', badge: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50', dot: 'bg-emerald-500' },
  draft: { label: 'Draft', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700', dot: 'bg-gray-400' },
  archived: { label: 'Archived', badge: 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700', dot: 'bg-gray-400' },
};

function StudentTasks() {
  const location = useLocation();
  const { token } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailsModalTask, setDetailsModalTask] = useState(null);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState(location.state?.courseFilter || 'all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [deadlineFilter, setDeadlineFilter] = useState('all');
  const [deadlineOrder, setDeadlineOrder] = useState('asc'); // 'asc' = earliest first, 'desc' = latest first

  // Fetch active courses for filter dropdown
  const fetchCourses = async () => {
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCourses(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load courses for filter:', err);
    }
  };

  // Fetch tasks with server-side search, filtering, and sorting
  const fetchTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (courseFilter && courseFilter !== 'all') params.append('course', courseFilter);
      if (typeFilter && typeFilter !== 'all') params.append('type', typeFilter);
      if (statusFilter && statusFilter !== 'all') params.append('studentStatus', statusFilter);
      if (priorityFilter && priorityFilter !== 'all') params.append('priority', priorityFilter);
      if (deadlineFilter && deadlineFilter !== 'all') params.append('deadlineFilter', deadlineFilter);
      params.append('sortBy', 'deadline');
      params.append('order', deadlineOrder);

      const res = await fetch(`/api/tasks?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to fetch tasks');
      }
      if (data.success) {
        const parsed = (data.data || []).map((t) => ({
          id: t._id,
          _id: t._id,
          title: t.title,
          course: t.course?.courseCode || t.course?.code || (typeof t.course === 'string' ? t.course : 'General'),
          courseId: t.course?._id || t.course,
          courseTitle: t.course?.courseName || t.course?.title || '',
          courseSemester: t.course?.semester || '',
          courseTeacher: t.course?.teacher || t.course?.instructor || '',
          type: t.type || 'assignment',
          priority: t.priority || 'medium',
          status: t.status || 'published',
          deadline: new Date(t.deadline),
          startDate: t.startDate ? new Date(t.startDate) : new Date(t.createdAt),
          location: t.location || '',
          description: t.description || '',
          questions: t.questions || [],
          rawQuestions: t.questions || [],
          userProgress: t.userProgress || {
            status: 'Not Started',
            notes: '',
            completedAt: null,
          },
        }));
        setTasks(parsed);
      }
    } catch (err) {
      console.error('Failed to fetch student tasks:', err);
      setError(err.message || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchCourses();
    }
  }, [token]);

  // Refetch when filters or sorting change
  useEffect(() => {
    if (token) {
      fetchTasks();
    }
  }, [token, courseFilter, typeFilter, statusFilter, priorityFilter, deadlineFilter, deadlineOrder]);

  // Live search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (token) fetchTasks();
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Consume incoming location state once on mount
  useEffect(() => {
    if (location.state?.courseFilter) {
      setCourseFilter(location.state.courseFilter);
    }
    if (location.state) {
      window.history.replaceState({}, document.title);
    }
  }, []);

  // Open modal if requested via location state
  useEffect(() => {
    if (location.state?.openTaskId && tasks.length > 0) {
      const taskToOpen = tasks.find((t) => t.id === location.state.openTaskId);
      if (taskToOpen) {
        setDetailsModalTask(taskToOpen);
      }
    }
  }, [location.state?.openTaskId, tasks]);

  // Handler for student changing their personal progress status
  const handlePersonalProgressChange = (taskId, newStatus, updatedDoc) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId || t._id === taskId) {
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
      if (prev && (prev.id === taskId || prev._id === taskId)) {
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

  const handleClearFilters = () => {
    setSearch('');
    setCourseFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDeadlineFilter('all');
    setDeadlineOrder('asc');
  };

  const isFiltered =
    Boolean(search.trim()) ||
    courseFilter !== 'all' ||
    typeFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    deadlineFilter !== 'all' ||
    deadlineOrder !== 'asc';

  const statusTabs = [
    { id: 'all', label: 'All Tasks' },
    { id: 'Not Started', label: 'Not Started' },
    { id: 'In Progress', label: 'In Progress' },
    { id: 'Completed', label: 'Completed' },
  ];

  return (
    <PageContainer
      title="Academic Tasks & Deadlines"
      subtitle="Official academic responsibilities and deadlines published by your course administrators."
    >
      {/* Quick Status Tabs and Urgency Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
        {/* Status Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`
                px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer
                ${
                  statusFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 scale-[1.02]'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-750 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-gray-750'
                }
              `}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Quick Deadline Urgency Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => setDeadlineFilter((prev) => (prev === 'less_than_3_days' ? 'all' : 'less_than_3_days'))}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 border ${
              deadlineFilter === 'less_than_3_days'
                ? 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-500/25 scale-[1.02]'
                : 'bg-white dark:bg-gray-800 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40'
            }`}
            title="Show tasks due within 3 days"
          >
            <span>⚡ Urgent &lt; 3 Days</span>
          </button>

          <button
            type="button"
            onClick={() => setDeadlineFilter((prev) => (prev === 'this_week' ? 'all' : 'this_week'))}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 border ${
              deadlineFilter === 'this_week'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/25 scale-[1.02]'
                : 'bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
            }`}
            title="Show tasks due this week"
          >
            <span>📅 Due This Week</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Card */}
      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  fetchTasks();
                }
              }}
              placeholder="Search tasks by title, course, type, description, location..."
              className="w-full pl-10 pr-9 py-2 bg-gray-50 dark:bg-gray-900/60 hover:bg-gray-100/70 dark:hover:bg-gray-900/90 focus:bg-white dark:focus:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs font-bold p-1"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {/* Filter by Course */}
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c.courseCode || c.code}>
                  {c.courseCode || c.code} — {c.courseName || c.title}{c.semester ? ` (${c.semester})` : ''}
                </option>
              ))}
            </select>

            {/* Filter by Type */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              {TASK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            {/* Filter by Personal Progress Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              {STUDENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            {/* Filter by Priority */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>

            {/* Filter by Deadline Range */}
            <select
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value)}
              className={`w-full sm:w-auto px-3 py-2 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-colors ${
                deadlineFilter !== 'all'
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-900 dark:text-blue-200 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
              }`}
            >
              <option value="all">All Deadlines</option>
              <option value="less_than_3_days">⚡ Urgent (&lt; 3 Days)</option>
              <option value="this_week">📅 Due This Week</option>
              <option value="today">Due Today</option>
              <option value="next_7_days">Next 7 Days</option>
              <option value="next_30_days">Next 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="overdue">Overdue</option>
            </select>

            {/* Sort by Deadline */}
            <div className="col-span-2 sm:col-span-1 flex items-center justify-between sm:justify-start gap-1.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl px-2.5 py-1.5">
              <span className="flex items-center gap-1.5">
                <ArrowUpDown size={14} className="text-gray-400 dark:text-gray-500" />
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Deadline:</span>
              </span>
              <button
                type="button"
                onClick={() => setDeadlineOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors cursor-pointer"
                title="Toggle deadline sort direction"
              >
                {deadlineOrder === 'asc' ? 'Earliest First ↑' : 'Latest First ↓'}
              </button>
            </div>

            {/* Clear Filters Button */}
            {isFiltered && (
              <button
                onClick={handleClearFilters}
                className="col-span-2 sm:col-span-1 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw size={12} /> Clear Filters
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Tasks List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <TaskCardSkeleton key={n} />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchTasks} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<SearchX size={48} />}
          title="No tasks found"
          message={
            isFiltered
              ? 'No tasks match your search or filter criteria. Try adjusting your filters or clearing search.'
              : 'There are currently no official academic tasks assigned. Check back later!'
          }
          action={
            isFiltered ? (
              <Button size="sm" variant="outline" onClick={handleClearFilters}>
                Clear All Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tasks.map((task) => {
            const totalDays = Math.max(
              1,
              Math.ceil((task.deadline.getTime() - task.startDate.getTime()) / (1000 * 60 * 60 * 24))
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
                key={task.id}
                className="flex flex-col justify-between bg-white dark:bg-gray-800/95 border border-gray-200 dark:border-gray-700/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer"
                onClick={() => setDetailsModalTask(task)}
              >
                <div>
                  {/* Course & Status Header */}
                  <div className="flex justify-between items-center gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                      <BookOpen size={13} className="shrink-0" />
                      <span className="truncate max-w-[150px]">{task.course}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusConfig.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                      {statusConfig.label}
                    </span>
                  </div>

                  {/* Course Title if present */}
                  {task.courseTitle && (
                    <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2 truncate">
                      {task.courseTitle}
                    </div>
                  )}

                  {/* Type & Priority Badges */}
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${typeConfig.badge}`}>
                      {typeConfig.label}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${priorityConfig.badge}`}>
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

                <div className="pt-4 border-t border-gray-100 dark:border-gray-700/80 space-y-3.5 mt-auto">
                  {/* Deadline */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                      <Clock size={14} className="text-gray-400 dark:text-gray-500" />
                      Deadline:
                    </span>
                    <span className="font-bold text-gray-800 dark:text-gray-200">
                      {task.deadline.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {/* Real-time Ticking Countdown */}
                  <div className="bg-gray-50/80 dark:bg-gray-900/60 p-2.5 rounded-xl border border-gray-100 dark:border-gray-700/70">
                    <Countdown startDate={task.startDate} deadline={task.deadline} />
                  </div>

                  {/* Student Personal Progress Toggle Bar */}
                  <div className="pt-1">
                    <PersonalProgressControl
                      taskId={task.id || task._id}
                      currentStatus={task.userProgress?.status || 'Not Started'}
                      onStatusChange={(newStatus, updatedDoc) => {
                        handlePersonalProgressChange(task.id || task._id, newStatus, updatedDoc);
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
            <div className="bg-gradient-to-r from-blue-50/90 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 p-4 rounded-xl border border-blue-100 dark:border-blue-900/50 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-gray-800 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-2xs">
                  <BookOpen size={14} />
                  {detailsModalTask.course}
                  {detailsModalTask.courseTitle ? ` • ${detailsModalTask.courseTitle}` : ''}
                </span>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                    {TYPE_CONFIG[detailsModalTask.type]?.label || detailsModalTask.type}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                    {PRIORITY_CONFIG[detailsModalTask.priority]?.label || detailsModalTask.priority}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-700 dark:text-gray-300 pt-1 border-t border-blue-100/60 dark:border-blue-900/40">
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
              <div className="pt-2 border-t border-blue-100/60 dark:border-blue-900/40 bg-white/60 dark:bg-gray-850/60 p-2.5 rounded-lg border border-blue-100 dark:border-blue-900/40">
                <Countdown
                  startDate={detailsModalTask.startDate}
                  deadline={detailsModalTask.deadline}
                />
              </div>

              {detailsModalTask.description && (
                <div className="pt-2 border-t border-blue-100/60 dark:border-blue-900/40">
                  <h5 className="text-[11px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider mb-1">
                    Instructions & Overview:
                  </h5>
                  <p className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed bg-white/80 dark:bg-gray-800/80 p-2.5 rounded-lg border border-blue-100/70 dark:border-blue-900/40">
                    {detailsModalTask.description}
                  </p>
                </div>
              )}
            </div>

            {/* Student Personal Progress Card in Modal */}
            <PersonalProgressControl
              taskId={detailsModalTask.id || detailsModalTask._id}
              currentStatus={detailsModalTask.userProgress?.status || 'Not Started'}
              initialNotes={detailsModalTask.userProgress?.notes || ''}
              completedAt={detailsModalTask.userProgress?.completedAt}
              onStatusChange={(newStatus, updatedDoc) => {
                handlePersonalProgressChange(detailsModalTask.id || detailsModalTask._id, newStatus, updatedDoc);
              }}
              variant="expanded"
            />

            {/* Card 2: Question Summary Header */}
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <HelpCircle size={16} className="text-blue-600 dark:text-blue-400" />
                <span>Task Questions</span>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                  {detailsModalTask.rawQuestions?.length || 0}
                </span>
              </h4>

              {(() => {
                const totalMarks = (detailsModalTask.rawQuestions || []).reduce(
                  (sum, q) => sum + (typeof q.marks === 'number' ? q.marks : 0),
                  0
                );
                return totalMarks > 0 ? (
                  <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 rounded-lg text-xs font-bold shadow-2xs">
                    {totalMarks} Total Marks
                  </span>
                ) : null;
              })()}
            </div>

            {/* Questions Cards List */}
            {!detailsModalTask.rawQuestions || detailsModalTask.rawQuestions.length === 0 ? (
              <div className="text-center py-8 px-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
                <HelpCircle size={32} className="mx-auto text-gray-400 dark:text-gray-500 mb-2" />
                <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No Questions Attached</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
                  The administrator has not added individual numbered questions to this task.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
                {detailsModalTask.rawQuestions.map((q, idx) => (
                  <div
                    key={q._id || idx}
                    className="p-4 bg-white dark:bg-gray-800/90 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-sm transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-extrabold text-xs">
                          {q.questionNumber ? `Q${q.questionNumber}` : `#${idx + 1}`}
                        </span>
                        {q.type && (
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 text-[10px] font-semibold uppercase tracking-wider">
                            {q.type.replace('_', ' ')}
                          </span>
                        )}
                      </div>

                      {typeof q.marks === 'number' && q.marks !== null ? (
                        <span className="px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 font-bold rounded-lg text-xs shrink-0 shadow-2xs">
                          {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium rounded-lg text-xs border border-gray-200 dark:border-gray-700 shrink-0">
                          Ungraded
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm leading-snug">
                      {q.title}
                    </h4>

                    {q.description && (
                      <div className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed bg-gray-50/80 dark:bg-gray-900/60 p-2.5 rounded-lg border border-gray-100 dark:border-gray-700/60">
                        {q.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-gray-750">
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

export default StudentTasks;
