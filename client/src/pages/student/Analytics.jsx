import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import ErrorState from '../../components/common/ErrorState';
import { StatCardSkeleton, ChartSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import {
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BookOpen,
  PieChart,
  Calendar,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Flame,
  Award,
  Layers,
} from 'lucide-react';

function StudentAnalytics() {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState(null);

  const fetchStudentAnalytics = useCallback(async (isManual = false) => {
    if (!token) return;
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/analytics/student', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAnalytics(data.data);
      } else {
        throw new Error(data.message || 'Failed to fetch personal analytics');
      }
    } catch (err) {
      console.error('Failed to load student analytics:', err);
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchStudentAnalytics();
  }, [fetchStudentAnalytics]);

  const summary = analytics?.summary || {};
  const completion = analytics?.completionOverview || { rate: 0, completed: 0, inProgress: 0, notStarted: 0 };
  const overdueAlerts = analytics?.overdueAlerts || { count: 0, rate: 0, tasks: [] };
  const upcomingDeadlines = analytics?.upcomingDeadlines || { tasks: [] };
  const courseProgress = analytics?.courseProgress || [];
  const tasksByType = analytics?.tasksByType || [];
  const velocity = analytics?.productivityVelocity || { dailyCompletionTrend: [] };

  return (
    <PageContainer
      title="My Academic Analytics"
      subtitle={`Welcome, ${user?.name || 'Student'}! Your private academic performance, course milestones, and upcoming commitments.`}
      actions={
        <button
          onClick={() => fetchStudentAnalytics(true)}
          disabled={loading || refreshing}
          className="px-3 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          title="Refresh personal analytics"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin text-blue-600 dark:text-blue-400' : ''} />
          <span>Refresh</span>
        </button>
      }
    >
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => fetchStudentAnalytics()} />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <StatCardSkeleton key={n} />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top KPI Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-2xs">
              <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Official Tasks</span>
              <span className="text-2xl font-black text-gray-900 dark:text-gray-100 mt-1 block">{summary.totalPublishedTasks || 0}</span>
              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium mt-0.5 block">Published by faculty</span>
            </div>
            <div className="p-3.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/40 shadow-2xs">
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">Completion Rate</span>
              <span className="text-2xl font-black text-blue-900 dark:text-blue-200 mt-1 block">{completion.rate || 0}%</span>
              <span className="text-[10px] text-blue-700 dark:text-blue-300 font-medium mt-0.5 block">{completion.completed || 0} Tasks Done</span>
            </div>
            <div className="p-3.5 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-100 dark:border-amber-900/40 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">In Progress</span>
              <span className="text-2xl font-black text-amber-900 dark:text-amber-200 mt-1 block">{completion.inProgress || 0}</span>
              <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium mt-0.5 block">Active Work</span>
            </div>
            <div className="p-3.5 bg-rose-50/60 dark:bg-rose-950/30 rounded-xl border border-rose-100 dark:border-rose-900/40 shadow-2xs">
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">Needs Attention</span>
              <span className="text-2xl font-black text-rose-900 dark:text-rose-200 mt-1 block">{overdueAlerts.count || 0}</span>
              <span className="text-[10px] text-rose-700 dark:text-rose-300 font-medium mt-0.5 block">Past Deadline Pending</span>
            </div>
            <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/30 rounded-xl border border-purple-100 dark:border-purple-900/40 shadow-2xs">
              <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">Upcoming Due</span>
              <span className="text-2xl font-black text-purple-900 dark:text-purple-200 mt-1 block">{summary.pendingUpcomingCount || 0}</span>
              <span className="text-[10px] text-purple-700 dark:text-purple-300 font-medium mt-0.5 block">{upcomingDeadlines.next24Hours || 0} Due &lt;24h</span>
            </div>
            <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/40 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">7-Day Velocity</span>
              <span className="text-2xl font-black text-emerald-900 dark:text-emerald-200 mt-1 block">+{summary.completedLast7Days || 0}</span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5 block">Completions this week</span>
            </div>
          </div>

          {/* Section 1 & 2: Personal Progress Overview and Course Milestones */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Personal Progress Breakdown */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Personal Completion Overview</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{completion.rate}% Completed</span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="text-center py-4 bg-gray-50 dark:bg-gray-900/60 rounded-2xl border border-gray-100 dark:border-gray-750">
                  <div className="text-4xl font-black text-blue-600 dark:text-blue-400 mb-1">{completion.rate}%</div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {completion.completed} of {summary.totalPublishedTasks} academic tasks finished
                  </p>
                  <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded-full mt-4 mx-6 overflow-hidden flex shadow-inner">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-700"
                      style={{
                        width: `${summary.totalPublishedTasks > 0 ? (completion.completed / summary.totalPublishedTasks) * 100 : 0}%`,
                      }}
                      title={`Completed: ${completion.completed}`}
                    />
                    <div
                      className="bg-amber-500 h-full transition-all duration-700"
                      style={{
                        width: `${summary.totalPublishedTasks > 0 ? (completion.inProgress / summary.totalPublishedTasks) * 100 : 0}%`,
                      }}
                      title={`In Progress: ${completion.inProgress}`}
                    />
                    <div
                      className="bg-gray-300 dark:bg-gray-600 h-full transition-all duration-700"
                      style={{
                        width: `${summary.totalPublishedTasks > 0 ? (completion.notStarted / summary.totalPublishedTasks) * 100 : 0}%`,
                      }}
                      title={`Not Started: ${completion.notStarted}`}
                    />
                  </div>
                  <div className="flex justify-between text-xs font-bold px-6 mt-3 text-gray-500 dark:text-gray-400">
                    <span className="text-emerald-700 dark:text-emerald-400">● Completed ({completion.completed})</span>
                    <span className="text-amber-700 dark:text-amber-400">● In Progress ({completion.inProgress})</span>
                    <span className="text-gray-500 dark:text-gray-400">● Not Started ({completion.notStarted})</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 p-2.5 bg-blue-50/50 dark:bg-blue-950/20 rounded-xl border border-blue-100 dark:border-blue-900/40">
                  <span className="flex items-center gap-1.5 font-semibold text-blue-900 dark:text-blue-300">
                    <Flame size={15} className="text-amber-500" />
                    Keep up the momentum!
                  </span>
                  <Link to="/tasks" className="text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-bold flex items-center gap-1">
                    <span>Manage Tasks</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            </Card>

            {/* 2. Course-by-Course Personal Progress */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <BookOpen size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Course Milestones & Progress</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">{courseProgress.length} Courses</span>
                </div>
              }
            >
              <div className="space-y-3 max-h-[310px] overflow-y-auto pr-1">
                {courseProgress.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400 dark:text-gray-500">No active course tasks found.</div>
                ) : (
                  courseProgress.map((course) => (
                    <div key={course.courseId} className="p-3 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-750 hover:bg-white dark:hover:bg-gray-800 transition-colors">
                      <div className="flex justify-between items-center mb-1.5">
                        <div>
                          <span className="font-bold text-gray-900 dark:text-gray-100 text-xs block">{course.courseCode}</span>
                          <span className="text-[11px] text-gray-500 dark:text-gray-400 block line-clamp-1">{course.courseName}</span>
                        </div>
                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-2 py-0.5 rounded-md">
                          {course.completionRate}%
                        </span>
                      </div>
                      <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden shadow-inner">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${course.completionRate}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-400 dark:text-gray-500 font-semibold mt-1">
                        <span>Done: {course.completed}/{course.total}</span>
                        <span>In Progress: {course.inProgress}</span>
                        <span>Pending: {course.notStarted}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Section 3 & 4: Overdue Attention and Upcoming Deadlines */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3. Personal Overdue Alerts */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={18} className="text-rose-600 dark:text-rose-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Overdue Pending Tasks</span>
                  </div>
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400">{overdueAlerts.count} Tasks Overdue</span>
                </div>
              }
            >
              {overdueAlerts.tasks.length === 0 ? (
                <div className="py-12 text-center text-gray-400 dark:text-gray-500 text-xs">
                  <Award size={32} className="mx-auto mb-2 text-emerald-500 opacity-70" />
                  <p className="font-bold text-gray-700 dark:text-gray-300">All caught up!</p>
                  <p className="text-gray-400 dark:text-gray-500 mt-0.5">You have zero overdue pending tasks.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-750">
                  {overdueAlerts.tasks.map((task) => (
                    <div key={task._id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 rounded text-[10px] font-bold uppercase">
                            {task.courseCode}
                          </span>
                          <span className="px-1.5 py-0.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 rounded text-[10px] font-bold">
                            {task.typeLabel}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100 mt-0.5 truncate">{task.title}</h4>
                      </div>
                      <div className="text-right shrink-0 text-xs">
                        <span className="font-black text-rose-600 dark:text-rose-400 block">
                          Overdue by {task.overdueDays > 0 ? `${task.overdueDays}d` : `${task.overdueHours}h`}
                        </span>
                        <Link to="/tasks" className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold mt-0.5 block">
                          Complete Now &rarr;
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* 4. Upcoming Deadlines */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <Clock size={18} className="text-purple-600 dark:text-purple-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Upcoming Pending Deadlines</span>
                  </div>
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400">{summary.pendingUpcomingCount || 0} Due Soon</span>
                </div>
              }
            >
              {upcomingDeadlines.tasks.length === 0 ? (
                <div className="py-12 text-center text-gray-400 dark:text-gray-500 text-xs">
                  <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-500 opacity-70" />
                  <p className="font-bold text-gray-700 dark:text-gray-300">No Pending Deadlines</p>
                  <p className="text-gray-400 dark:text-gray-500 mt-0.5">All scheduled tasks have been concluded or marked complete.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-750">
                  {upcomingDeadlines.tasks.map((task) => (
                    <div key={task._id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 rounded text-[10px] font-bold uppercase">
                            {task.courseCode}
                          </span>
                          <span className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-bold">
                            {task.typeLabel}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100 mt-0.5 truncate">{task.title}</h4>
                      </div>
                      <div className="text-right shrink-0 text-xs">
                        <span className="font-bold text-purple-700 dark:text-purple-300 block">
                          {task.diffDays === 0 ? `Due in ${task.diffHours}h` : `Due in ${task.diffDays}d`}
                        </span>
                        <span className="text-[10px] text-gray-400 dark:text-gray-500 block">
                          {new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Section 5 & 6: Tasks by Category and Personal Momentum */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 5. Tasks by Type */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <PieChart size={18} className="text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Completion by Academic Category</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">Curriculum</span>
                </div>
              }
            >
              <div className="space-y-3">
                {tasksByType.map((item) => (
                  <div key={item.type}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-gray-700 dark:text-gray-200">{item.label}</span>
                      <span className="text-gray-500 dark:text-gray-400">
                        {item.completed} of {item.total} done <span className="text-gray-400 dark:text-gray-500">({item.rate}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden shadow-inner">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${item.rate}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* 6. Personal Momentum & Velocity */}
            <Card
              title={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="font-bold text-gray-900 dark:text-gray-100">Personal Completion Momentum</span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">30-Day Activity</span>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Last 7 Days</span>
                    <span className="text-2xl font-black text-emerald-800 dark:text-emerald-200 mt-1 block">+{summary.completedLast7Days || 0}</span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">Tasks marked completed</span>
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 rounded-xl">
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">Last 30 Days</span>
                    <span className="text-2xl font-black text-blue-800 dark:text-blue-200 mt-1 block">+{summary.completedLast30Days || 0}</span>
                    <span className="text-[10px] text-blue-700 dark:text-blue-300 font-medium">Total monthly output</span>
                  </div>
                </div>

                {velocity.dailyCompletionTrend.length > 0 ? (
                  <div>
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1.5">14-Day Activity Sparkline:</span>
                    <div className="flex items-end gap-1.5 h-16 pt-2 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl px-2 border border-gray-100 dark:border-gray-700/60">
                      {velocity.dailyCompletionTrend.map((d) => {
                        const maxCount = Math.max(1, ...velocity.dailyCompletionTrend.map((x) => x.count));
                        const heightPct = Math.max(20, Math.round((d.count / maxCount) * 100));
                        return (
                          <div key={d.date} className="flex-1 flex flex-col items-center h-full justify-end group" title={`${d.date}: ${d.count} tasks done`}>
                            <div
                              className="w-full bg-emerald-500 group-hover:bg-emerald-600 rounded-t transition-all"
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[8px] text-gray-400 dark:text-gray-500 mt-1 truncate">{d.date.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-gray-50 dark:bg-gray-900/40 rounded-xl text-center text-xs text-gray-400 dark:text-gray-500">
                    Complete tasks to start recording your personal momentum timeline!
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </PageContainer>
  );
}

export default StudentAnalytics;
