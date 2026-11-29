import { useState, useEffect, useCallback } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import ErrorState from '../../components/common/ErrorState';
import { StatCardSkeleton, ChartSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import {
  TrendingUp,
  PieChart,
  BookOpen,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

function AdminAnalytics() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async (isManual = false) => {
    if (!token) return;
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/analytics/admin', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAnalytics(data.data);
      } else {
        throw new Error(data.message || 'Failed to fetch analytics');
      }
    } catch (err) {
      console.error('Failed to load admin analytics:', err);
      setError(err.message || 'Failed to connect to analytics service');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const summary = analytics?.summary || {};
  const taskDistribution = analytics?.taskDistribution || { byType: [], byPriority: [], byStatus: [] };
  const courseDistribution = analytics?.courseDistribution || { tasksByCourse: [] };
  const taskCompletion = analytics?.taskCompletion || { completionRate: 0, completionByType: [] };
  const overdueMetrics = analytics?.overdueMetrics || { overdueRate: 0, onTimeRate: 100, overdueByType: [] };
  const upcomingDeadlines = analytics?.upcomingDeadlines || { breakdown: {}, list: [] };
  const studentActivity = analytics?.studentActivity || { dailyActivityTrend: [] };
  const taskCreationTrends = analytics?.taskCreationTrends || { dailyTrends: [], tasksLast7Days: 0 };

  return (
    <PageContainer
      title="Admin Analytics & System Intelligence"
      subtitle="System-wide academic metrics, curriculum distribution, and student progress aggregated live via MongoDB Atlas."
      actions={
        <button
          onClick={() => fetchAnalytics(true)}
          disabled={loading || refreshing}
          className="px-3 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-750 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          title="Refresh analytics data"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      {error && !loading ? (
        <Card className="mb-6 p-6 dark:bg-gray-850 dark:border-gray-750">
          <ErrorState
            title="Failed to Load Analytics"
            message={error}
            onRetry={() => fetchAnalytics(true)}
          />
        </Card>
      ) : loading ? (
        <div className="space-y-6">
          {/* Skeleton KPI row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>

          {/* Skeleton charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartSkeleton height="h-72" />
            <ChartSkeleton height="h-72" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartSkeleton height="h-72" />
            <ChartSkeleton height="h-72" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top KPI Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 bg-white dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-750 shadow-2xs">
              <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Academic Tasks</span>
              <span className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-1 block">{summary.totalAcademicTasks || 0}</span>
              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium mt-0.5 block">{summary.totalPublishedTasks || 0} Published</span>
            </div>
            <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">Completion Rate</span>
              <span className="text-2xl font-black text-indigo-900 dark:text-indigo-200 mt-1 block">{taskCompletion.completionRate || 0}%</span>
              <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium mt-0.5 block">{taskCompletion.completedCount || 0} Completed Tasks</span>
            </div>
            <div className="p-3.5 bg-rose-50/60 dark:bg-rose-950/30 rounded-xl border border-rose-100 dark:border-rose-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">Overdue Rate</span>
              <span className="text-2xl font-black text-rose-900 dark:text-rose-200 mt-1 block">{overdueMetrics.overdueRate || 0}%</span>
              <span className="text-[10px] text-rose-700 dark:text-rose-300 font-medium mt-0.5 block">{overdueMetrics.overdueTasksCount || 0} Past Deadline</span>
            </div>
            <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/30 rounded-xl border border-purple-100 dark:border-purple-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">Upcoming Deadlines</span>
              <span className="text-2xl font-black text-purple-900 dark:text-purple-200 mt-1 block">{summary.upcomingDeadlinesCount || 0}</span>
              <span className="text-[10px] text-purple-700 dark:text-purple-300 font-medium mt-0.5 block">{upcomingDeadlines.breakdown?.next24Hours || 0} Due in &lt;24h</span>
            </div>
            <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Course Load</span>
              <span className="text-2xl font-black text-emerald-900 dark:text-emerald-200 mt-1 block">{summary.totalCourses || 0}</span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5 block">Avg {summary.avgTasksPerCourse || 0} Tasks / Course</span>
            </div>
            <div className="p-3.5 bg-sky-50/60 dark:bg-sky-950/30 rounded-xl border border-sky-100 dark:border-sky-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block">Active Students</span>
              <span className="text-2xl font-black text-sky-900 dark:text-sky-200 mt-1 block">{studentActivity.activeStudents || 0}</span>
              <span className="text-[10px] text-sky-700 dark:text-sky-300 font-medium mt-0.5 block">{studentActivity.engagementRate || 0}% Engagement</span>
            </div>
          </div>

          {/* Section 1 & 2: Task Distribution and Course Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Task Distribution */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <PieChart size={18} className="text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Task Distribution by Type & Priority</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Curriculum Mix</span>
                </div>
              }
            >
              <div className="space-y-4">
                {/* Priority distribution chips */}
                <div className="flex items-center gap-2 flex-wrap pb-2 border-b border-gray-100 dark:border-gray-750">
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400 mr-1">Priorities:</span>
                  {taskDistribution.byPriority.map((p) => (
                    <span
                      key={p.priority}
                      className="px-2 py-0.5 rounded-md text-xs font-bold border"
                      style={{
                        backgroundColor: p.priority === 'high' ? 'rgba(239, 68, 68, 0.1)' : p.priority === 'medium' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                        color: p.color,
                        borderColor: `${p.color}40`,
                      }}
                    >
                      {p.label}: {p.count} ({p.pct}%)
                    </span>
                  ))}
                </div>

                {/* Type Distribution Bars */}
                <div className="space-y-3">
                  {taskDistribution.byType.map((item) => (
                    <div key={item.type}>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-gray-700 dark:text-gray-300">{item.label}</span>
                        <span className="text-gray-500 dark:text-gray-400">
                          {item.count} tasks <span className="text-gray-400 dark:text-gray-500 font-normal">({item.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden shadow-inner">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* 2. Course Distribution */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <BookOpen size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Course Distribution & Workload</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">{summary.totalCourses || 0} Courses</span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs bg-gray-50 dark:bg-gray-800 p-2.5 rounded-xl border border-gray-100 dark:border-gray-750 text-gray-700 dark:text-gray-300">
                  <span>Active Courses: <strong className="text-emerald-600 dark:text-emerald-400">{summary.activeCourses || 0}</strong></span>
                  <span>Inactive: <strong className="text-gray-600 dark:text-gray-400">{summary.inactiveCourses || 0}</strong></span>
                  <span>Workload Avg: <strong className="text-indigo-600 dark:text-indigo-400">{summary.avgTasksPerCourse || 0} tasks/course</strong></span>
                </div>

                <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-[310px] overflow-y-auto pr-1">
                  {courseDistribution.tasksByCourse.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400 dark:text-gray-500">No courses registered yet.</div>
                  ) : (
                    courseDistribution.tasksByCourse.map((c) => (
                      <div key={c.courseId || c.courseCode} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-gray-900 dark:text-gray-100 text-xs truncate">{c.courseCode}</span>
                            {!c.isActive && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-bold uppercase">
                                Inactive
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-gray-500 dark:text-gray-400 block truncate">{c.courseName}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs font-black text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-2 py-0.5 rounded-md">
                            {c.totalTasks} tasks
                          </span>
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 block mt-0.5">{c.pct}% of system</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Section 3 & 4: Task Completion and Overdue Rate */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3. Task Completion */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-indigo-600 dark:text-indigo-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Task Completion & Progress</span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{taskCompletion.completionRate}% Done</span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-750 flex items-center justify-around text-center">
                  <div>
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 block">{taskCompletion.completedCount || 0}</span>
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Completed</span>
                  </div>
                  <div className="h-8 w-px bg-gray-200 dark:bg-gray-700" />
                  <div>
                    <span className="text-2xl font-black text-amber-500 dark:text-amber-400 block">{taskCompletion.inProgressCount || 0}</span>
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">In Progress</span>
                  </div>
                  <div className="h-8 w-px bg-gray-200 dark:bg-gray-700" />
                  <div>
                    <span className="text-2xl font-black text-gray-400 dark:text-gray-500 block">{taskCompletion.notStartedCount || 0}</span>
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Not Started</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block">Completion by Academic Task Type:</span>
                  <div className="space-y-2">
                    {taskCompletion.completionByType.filter((t) => t.total > 0).map((t) => (
                      <div key={t.type} className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-300 font-medium truncate w-32">{t.label}</span>
                        <div className="flex-1 mx-3 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${t.rate}%`, backgroundColor: t.color }}
                          />
                        </div>
                        <span className="font-bold text-gray-800 dark:text-gray-200 shrink-0">{t.rate}% ({t.completed}/{t.total})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            {/* 4. Overdue Rate */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={18} className="text-rose-600 dark:text-rose-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Overdue Rate & On-Time Performance</span>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">{overdueMetrics.overdueRate}% Overdue</span>
                </div>
              }
            >
              <div className="space-y-4">
                {/* Visual Ratio Bar */}
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-emerald-700 dark:text-emerald-400">On-Time Tasks ({overdueMetrics.onTimeRate}%)</span>
                    <span className="text-rose-700 dark:text-rose-400">Past Deadline ({overdueMetrics.overdueRate}%)</span>
                  </div>
                  <div className="h-3.5 bg-rose-200 dark:bg-rose-950/60 rounded-full overflow-hidden flex shadow-inner">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-500"
                      style={{ width: `${overdueMetrics.onTimeRate}%` }}
                    />
                    <div
                      className="bg-rose-500 h-full transition-all duration-500"
                      style={{ width: `${overdueMetrics.overdueRate}%` }}
                    />
                  </div>
                </div>

                <div className="p-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 rounded-xl text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Total Published Tasks:</span>
                    <strong className="text-gray-900 dark:text-gray-100">{overdueMetrics.totalPublishedTasks}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-rose-700 dark:text-rose-400 font-semibold">Overdue Tasks (Passed Deadline):</span>
                    <strong className="text-rose-800 dark:text-rose-300">{overdueMetrics.overdueTasksCount}</strong>
                  </div>
                </div>

                {overdueMetrics.overdueByType.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block">Overdue Tasks by Type:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {overdueMetrics.overdueByType.map((t) => (
                        <span key={t.type} className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold">
                          {t.label}: {t.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Section 5: Upcoming Deadlines */}
          <Card
            className="dark:bg-gray-850 dark:border-gray-750"
            title={
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Clock size={18} className="text-purple-600 dark:text-purple-400" />
                  <span className="font-bold text-gray-900 dark:text-gray-100">Upcoming Deadlines & Schedule Forecast</span>
                </div>
                <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">{summary.upcomingDeadlinesCount || 0} Scheduled</span>
              </div>
            }
          >
            <div className="space-y-4">
              {/* Timeline Buckets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-xl">
                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">Critical (&lt;24h)</span>
                  <span className="text-xl font-black text-rose-800 dark:text-rose-200 mt-0.5 block">
                    {upcomingDeadlines.breakdown?.next24Hours || 0}
                  </span>
                </div>
                <div className="p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl">
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">Urgent (1-3 Days)</span>
                  <span className="text-xl font-black text-amber-800 dark:text-amber-200 mt-0.5 block">
                    {upcomingDeadlines.breakdown?.next3Days || 0}
                  </span>
                </div>
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl">
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">This Week (3-7d)</span>
                  <span className="text-xl font-black text-blue-800 dark:text-blue-200 mt-0.5 block">
                    {upcomingDeadlines.breakdown?.next7Days || 0}
                  </span>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl">
                  <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block">Later (&gt;7d)</span>
                  <span className="text-xl font-black text-gray-800 dark:text-gray-200 mt-0.5 block">
                    {upcomingDeadlines.breakdown?.later || 0}
                  </span>
                </div>
              </div>

              {/* Feed of upcoming deadlines */}
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {upcomingDeadlines.list.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400 dark:text-gray-500">No upcoming tasks scheduled.</div>
                ) : (
                  upcomingDeadlines.list.map((task) => (
                    <div key={task._id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded text-[10px] font-bold uppercase">
                            {task.courseCode}
                          </span>
                          <span className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-bold">
                            {task.typeLabel}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100 mt-0.5 truncate">{task.title}</h4>
                      </div>
                      <div className="text-right shrink-0 text-xs">
                        <span className="font-bold text-purple-700 dark:text-purple-400">
                          {task.diffDays === 0 ? `Due in ${task.diffHours}h` : `Due in ${task.diffDays}d`}
                        </span>
                        <span className="text-[10px] text-gray-400 dark:text-gray-500 block">
                          {new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>

          {/* Section 6 & 7: Student Activity and Task Creation Trends */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 6. Student Activity (Aggregated, Privacy-Preserving) */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <Users size={18} className="text-sky-600 dark:text-sky-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Student Activity & Engagement</span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <ShieldCheck size={12} /> Privacy Protected
                  </span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/50 rounded-xl">
                    <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block">Total Students</span>
                    <span className="text-xl font-black text-sky-900 dark:text-sky-200 mt-0.5 block">{studentActivity.totalStudents || 0}</span>
                  </div>
                  <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Active Accounts</span>
                    <span className="text-xl font-black text-emerald-900 dark:text-emerald-200 mt-0.5 block">{studentActivity.activeStudents || 0}</span>
                  </div>
                  <div className="p-3 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 rounded-xl">
                    <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">Last 7d Progress</span>
                    <span className="text-xl font-black text-purple-900 dark:text-purple-200 mt-0.5 block">+{studentActivity.completedLast7Days || 0}</span>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-750 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Student Engagement Ratio:</span>
                    <strong className="text-indigo-600 dark:text-indigo-400">{studentActivity.engagementRate || 0}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">30-Day Task Completion Velocity:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">{studentActivity.completedLast30Days || 0} submissions</strong>
                  </div>
                </div>

                {studentActivity.dailyActivityTrend.length > 0 && (
                  <div>
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1.5">14-Day Completion Momentum:</span>
                    <div className="flex items-end gap-1.5 h-16 pt-2 bg-gray-50/80 dark:bg-gray-800/60 rounded-xl px-2 border border-gray-100 dark:border-gray-750">
                      {studentActivity.dailyActivityTrend.map((d) => {
                        const maxCount = Math.max(1, ...studentActivity.dailyActivityTrend.map((x) => x.count));
                        const heightPct = Math.max(15, Math.round((d.count / maxCount) * 100));
                        return (
                          <div key={d.date} className="flex-1 flex flex-col items-center h-full justify-end group" title={`${d.date}: ${d.count} completions`}>
                            <div
                              className="w-full bg-sky-500 group-hover:bg-sky-600 dark:bg-sky-600 dark:group-hover:bg-sky-500 rounded-t transition-all"
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[8px] text-gray-400 dark:text-gray-500 mt-1 truncate">{d.date.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* 7. Task Creation Trends */}
            <Card
              className="dark:bg-gray-850 dark:border-gray-750"
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={18} className="text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Task Creation Trends (Last 30 Days)</span>
                  </div>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">+{taskCreationTrends.tasksLast7Days} This Week</span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                  <span>Creation Velocity over 30 Days</span>
                  <strong className="text-gray-800 dark:text-gray-200">
                    {taskCreationTrends.dailyTrends.reduce((sum, d) => sum + d.count, 0)} Total Created
                  </strong>
                </div>

                <div className="overflow-x-auto scrollbar-hide pb-1">
                  <div className="h-44 min-w-[420px] w-full flex items-end gap-1.5 pt-6 pb-2 px-2 bg-gray-50/80 dark:bg-gray-800/60 rounded-xl border border-gray-100 dark:border-gray-750">
                    {taskCreationTrends.dailyTrends.length === 0 ? (
                      <div className="w-full text-center text-xs text-gray-400 dark:text-gray-500 py-12">No tasks created in the last 30 days.</div>
                    ) : (
                      taskCreationTrends.dailyTrends.map((d) => {
                        const maxCount = Math.max(1, ...taskCreationTrends.dailyTrends.map((x) => x.count));
                        const heightPct = Math.max(15, Math.round((d.count / maxCount) * 100));
                        return (
                          <div key={d._id} className="flex-1 flex flex-col items-center h-full justify-end group">
                            <span className="text-[9px] font-bold text-blue-700 dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity mb-0.5">
                              {d.count}
                            </span>
                            <div
                              className="w-full bg-blue-600 group-hover:bg-indigo-600 dark:bg-blue-500 dark:group-hover:bg-indigo-400 rounded-t transition-all shadow-xs"
                              style={{ height: `${heightPct}%` }}
                              title={`${d._id}: ${d.count} tasks`}
                            />
                            <span className="text-[8px] text-gray-400 dark:text-gray-500 mt-1 truncate">{d._id.slice(5)}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </PageContainer>
  );
}

export default AdminAnalytics;
