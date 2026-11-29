import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import AcademicChat from '../../components/ai/AcademicChat';
import {
  Sparkles,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  Layers,
  BookOpen,
  RefreshCw,
  Lightbulb,
  CheckSquare,
  Square,
  MessageSquare,
  ArrowRight,
  Shield,
  Heart,
  Zap,
  Compass,
  Target,
} from 'lucide-react';

function StudentAIAssistant() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'qa' || tabParam === 'breakdown' || tabParam === 'study-plan') {
      return tabParam;
    }
    return 'study-plan';
  });

  // 1. Study Plan States
  const [studyPlan, setStudyPlan] = useState(null);
  const [studyPlanLoading, setStudyPlanLoading] = useState(false);

  // 2. Task Breakdown States
  const [studentTasks, setStudentTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [breakdownStrategy, setBreakdownStrategy] = useState('balanced');
  const [breakdown, setBreakdown] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [completedSteps, setCompletedSteps] = useState(new Set());

  // Fetch Study Plan
  const fetchStudyPlan = useCallback(async () => {
    setStudyPlanLoading(true);
    try {
      const res = await fetch('/api/ai/study-plan', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setStudyPlan(data.data);
      }
    } catch (_) {
      showToast('Error loading study plan', 'error');
    } finally {
      setStudyPlanLoading(false);
    }
  }, [token, showToast]);

  // Fetch Published Tasks for Breakdown
  const fetchStudentTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks?limit=40', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setStudentTasks(data.data || []);
      }
    } catch (_) {}
  }, [token]);

  useEffect(() => {
    fetchStudyPlan();
    fetchStudentTasks();
  }, [fetchStudyPlan, fetchStudentTasks]);

  // Generate Task Breakdown
  const handleGenerateBreakdown = async (overrideStrategy) => {
    if (!selectedTaskId) {
      showToast('Please select a task to breakdown', 'warning');
      return;
    }

    const strat = overrideStrategy || breakdownStrategy;
    setBreakdownLoading(true);
    setCompletedSteps(new Set());
    try {
      const res = await fetch('/api/ai/breakdown-task', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ taskId: selectedTaskId, strategy: strat }),
      });
      const data = await res.json();
      if (data.success) {
        setBreakdown(data.data);
      } else {
        showToast(data.message || 'Error generating task breakdown', 'error');
      }
    } catch (err) {
      showToast('Breakdown failed: ' + err.message, 'error');
    } finally {
      setBreakdownLoading(false);
    }
  };

  const toggleStepCompleted = (stepIdx) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepIdx)) {
        next.delete(stepIdx);
      } else {
        next.add(stepIdx);
      }
      return next;
    });
  };

  return (
    <PageContainer
      title="AI Study & Academic Assistant"
      subtitle="Personalized study timetables, smart task breakdowns, and exam preparation advice"
    >
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-3 mb-6">
        <button
          onClick={() => setActiveTab('study-plan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'study-plan'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Calendar size={16} />
          Personalized Study Plan
        </button>

        <button
          onClick={() => setActiveTab('breakdown')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'breakdown'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Layers size={16} />
          Task Breakdown Checklist
        </button>

        <button
          onClick={() => setActiveTab('qa')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'qa'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <MessageSquare size={16} />
          Academic Q&A Assistant
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: PERSONALIZED STUDY PLAN                                      */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'study-plan' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-blue-600" />
                Your AI Academic Schedule
              </h3>
              <p className="text-xs text-gray-500">
                Generated based on your active deadlines, pending submissions, and courses.
              </p>
            </div>

            <button
              type="button"
              disabled={studyPlanLoading}
              onClick={fetchStudyPlan}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 transition-all shadow-xs disabled:opacity-50"
            >
              <RefreshCw size={13} className={studyPlanLoading ? 'animate-spin' : ''} />
              Refresh My Study Plan
            </button>
          </div>

          {studyPlanLoading ? (
            <Card className="p-8 text-center text-xs text-gray-500">
              <RefreshCw className="animate-spin mx-auto mb-2 text-blue-600" size={24} />
              Analyzing your pending tasks and calculating optimal study slots...
            </Card>
          ) : studyPlan ? (
            <div className="space-y-6">
              {/* Summary Banner */}
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 text-sm text-blue-900 dark:text-blue-200 flex items-center gap-3">
                <Lightbulb size={20} className="text-blue-600 dark:text-blue-400 flex-shrink-0" />
                <div className="font-medium">{studyPlan.focusSummary}</div>
              </div>

              {/* Today's Focus Blocks */}
              <Card className="p-6">
                <h4 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
                  <Clock size={18} className="text-blue-600" />
                  Today's Recommended Study Blocks
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(studyPlan.todayFocus || []).map((slot, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 space-y-2 hover:border-blue-300 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                          {slot.timeSlot}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-medium">
                          {slot.duration}
                        </span>
                      </div>

                      <h5 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                        {slot.taskTitle}
                      </h5>

                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        {slot.action}
                      </p>

                      <div className="text-[11px] font-semibold text-gray-500 pt-1">
                        Course: {slot.course}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Priority Action Items */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6">
                  <h4 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
                    <AlertCircle size={18} className="text-amber-500" />
                    Priority Ranking (What to Do First)
                  </h4>

                  <div className="space-y-3">
                    {(studyPlan.priorityRecommendations || []).map((item, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 flex items-start gap-3"
                      >
                        <span className="flex h-6 w-6 rounded-full bg-amber-500 text-white items-center justify-center font-bold text-xs flex-shrink-0">
                          {item.rank || i + 1}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-gray-900 dark:text-gray-100">
                            {item.taskTitle}
                          </div>
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                            {item.reason}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6">
                  <h4 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
                    <Heart size={18} className="text-rose-500" />
                    Academic Wellness & Pace Advice
                  </h4>

                  <div className="space-y-4">
                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed bg-gray-50 dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
                      {studyPlan.wellnessAdvice}
                    </p>

                    <div>
                      <h5 className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                        Upcoming Days Preview:
                      </h5>
                      <div className="space-y-2">
                        {(studyPlan.upcomingSchedule || []).map((sched, idx) => (
                          <div
                            key={idx}
                            className="text-xs p-2.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/50"
                          >
                            <span className="font-semibold text-gray-800 dark:text-gray-200 block">
                              {sched.day}:
                            </span>
                            <span className="text-gray-500">{sched.recommendedGoal}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<Calendar size={36} />}
              title="No Study Plan Generated"
              description="Click the refresh button above to generate an intelligent study plan."
            />
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: TASK BREAKDOWN CHECKLIST                                     */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'breakdown' && (
        <Card className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-500" />
              Interactive Task Breakdown
            </h3>
            <p className="text-xs text-gray-500">
              Pick any assignment or project to turn it into manageable sub-steps with an interactive progress checklist.
            </p>
          </div>

          {/* Strategy Selection */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Select Pacing Strategy:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('balanced');
                  if (selectedTaskId) handleGenerateBreakdown('balanced');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'balanced'
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 ring-2 ring-indigo-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Compass size={14} className="text-indigo-600 dark:text-indigo-400" />
                  ⚖️ Balanced
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Evenly spaced milestones for steady, balanced progress.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('sprint');
                  if (selectedTaskId) handleGenerateBreakdown('sprint');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'sprint'
                    ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100 ring-2 ring-amber-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Zap size={14} className="text-amber-600 dark:text-amber-400" />
                  ⚡ High-Yield Sprint
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Urgent deadlines; front-loads highest marks & experiments.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('deep_focus');
                  if (selectedTaskId) handleGenerateBreakdown('deep_focus');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'deep_focus'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-900 dark:text-purple-100 ring-2 ring-purple-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Target size={14} className="text-purple-600 dark:text-purple-400" />
                  🧠 Deep-Focus Mastery
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  In-depth step-by-step breakdown with revision and deep study.
                </p>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            >
              <option value="">-- Choose one of your active tasks --</option>
              {studentTasks.map((t) => (
                <option key={t._id} value={t._id}>
                  [{t.course?.courseCode || 'Task'}] {t.title} (Due: {new Date(t.deadline).toLocaleDateString()})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={breakdownLoading || !selectedTaskId}
              onClick={() => handleGenerateBreakdown()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all disabled:opacity-50"
            >
              {breakdownLoading ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  Generating Steps...
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  Break Down This Task
                </>
              )}
            </button>
          </div>

          {breakdown && (
            <div className="space-y-6 border-t border-gray-200 dark:border-gray-800 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-indigo-800 dark:text-indigo-300 font-semibold">
                      Estimated Effort:
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                      {breakdown.pacingStrategy === 'sprint'
                        ? '⚡ High-Yield Sprint'
                        : breakdown.pacingStrategy === 'deep_focus'
                        ? '🧠 Deep-Focus Mastery'
                        : '⚖️ Balanced Progression'}
                    </span>
                  </div>
                  <div className="text-xl font-extrabold text-indigo-900 dark:text-indigo-100">
                    {breakdown.totalEstimatedHours || 4} Total Hours • {breakdown.difficulty || 'Medium'} Difficulty
                  </div>
                </div>

                <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  Completed: {completedSteps.size} of {(breakdown.steps || []).length} steps
                </div>
              </div>

              {/* Checklist */}
              <div className="space-y-3">
                {(breakdown.steps || []).map((step, idx) => {
                  const isDone = completedSteps.has(idx);
                  return (
                    <div
                      key={idx}
                      onClick={() => toggleStepCompleted(idx)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                        isDone
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 opacity-80'
                          : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 hover:border-indigo-300'
                      }`}
                    >
                      <button type="button" className="mt-0.5 text-indigo-600 dark:text-indigo-400">
                        {isDone ? (
                          <CheckSquare size={18} className="text-emerald-600" />
                        ) : (
                          <Square size={18} className="text-gray-400" />
                        )}
                      </button>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-sm font-semibold ${
                              isDone ? 'line-through text-gray-500' : 'text-gray-900 dark:text-gray-100'
                            }`}
                          >
                            Step {step.step || idx + 1}: {step.title}
                          </span>
                          <span className="text-xs text-gray-400">~{step.estimatedHours} hrs</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{step.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Key Tips */}
              {breakdown.keyTips && (
                <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20 text-xs">
                  <span className="font-bold text-blue-900 dark:text-blue-300 block mb-1">
                    Study Checklist Tips:
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-blue-800 dark:text-blue-300">
                    {breakdown.keyTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: ACADEMIC ASSISTANT Q&A                                      */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'qa' && (
        <Card className="p-4 md:p-6">
          <AcademicChat
            role="student"
            user={user}
            token={token}
            title="Academic Q&A Assistant"
            subtitle="Ask questions about course material, algorithms, formulas, or academic strategies"
            contextData={{
              studentName: user?.name,
              tasks: studentTasks.slice(0, 6).map((t) => ({ title: t.title, deadline: t.deadline })),
            }}
          />
        </Card>
      )}
    </PageContainer>
  );
}

export default StudentAIAssistant;
