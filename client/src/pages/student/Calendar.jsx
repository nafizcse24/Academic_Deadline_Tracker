import { useState, useEffect, useMemo } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import PersonalProgressControl from '../../components/common/PersonalProgressControl';
import { useAuth } from '../../context/AuthContext';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Calendar as CalendarIcon,
  Clock,
  ListChecks,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const TYPE_STYLES = {
  assignment: { color: 'text-blue-700 dark:text-blue-300', bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'border-blue-300 dark:border-blue-800/60', dot: 'bg-blue-600 dark:bg-blue-400', label: 'Assignment' },
  homework: { color: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-50 dark:bg-teal-900/30', border: 'border-teal-300 dark:border-teal-800/60', dot: 'bg-teal-600 dark:bg-teal-400', label: 'Homework' },
  lab_report: { color: 'text-purple-700 dark:text-purple-300', bg: 'bg-purple-50 dark:bg-purple-900/30', border: 'border-purple-300 dark:border-purple-800/60', dot: 'bg-purple-600 dark:bg-purple-400', label: 'Lab Report' },
  ct: { color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-900/30', border: 'border-amber-300 dark:border-amber-800/60', dot: 'bg-amber-600 dark:bg-amber-400', label: 'Class Test' },
  exam: { color: 'text-red-700 dark:text-red-300', bg: 'bg-red-50 dark:bg-red-900/30', border: 'border-red-300 dark:border-red-800/60', dot: 'bg-red-600 dark:bg-red-400', label: 'Exam' },
  project: { color: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-900/30', border: 'border-emerald-300 dark:border-emerald-800/60', dot: 'bg-emerald-600 dark:bg-emerald-400', label: 'Project' },
  presentation: { color: 'text-pink-700 dark:text-pink-300', bg: 'bg-pink-50 dark:bg-pink-900/30', border: 'border-pink-300 dark:border-pink-800/60', dot: 'bg-pink-600 dark:bg-pink-400', label: 'Presentation' },
  other: { color: 'text-gray-700 dark:text-gray-300', bg: 'bg-gray-50 dark:bg-gray-800', border: 'border-gray-300 dark:border-gray-700', dot: 'bg-gray-600 dark:bg-gray-400', label: 'Other' },
};

function StudentCalendar() {
  const { token } = useAuth();

  // Current view date (year & month)
  const [viewDate, setViewDate] = useState(() => new Date());
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selected date modal
  const [selectedDateEvents, setSelectedDateEvents] = useState(null); // { date: Date, events: [] }
  const [expandedEventIndex, setExpandedEventIndex] = useState(null);

  // ─── Fetch Tasks from API ───────────────────────────────────────────────────
  const fetchTasks = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/tasks', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTasks(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load tasks for calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [token]);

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
            },
          };
        }
        return t;
      })
    );

    setSelectedDateEvents((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        events: prev.events.map((t) => {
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
              },
            };
          }
          return t;
        }),
      };
    });
  };

  // ─── Month Navigation ───────────────────────────────────────────────────────
  const handlePrevMonth = () => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleGoToday = () => {
    setViewDate(new Date());
  };

  // ─── Calculate Days Grid for viewDate ───────────────────────────────────────
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    // Day of the week the month starts on (0=Sun, 1=Mon, ..., 6=Sat)
    const firstDayIndex = new Date(year, month, 1).getDay();
    // Total days in the month
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    // Padding for days before the 1st
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    // Month days
    for (let d = 1; d <= totalDays; d++) {
      days.push(d);
    }
    // Pad end of grid to complete the row
    while (days.length % 7 !== 0) {
      days.push(null);
    }

    return days;
  }, [viewDate]);

  // ─── Map Tasks by Day for Current Month ─────────────────────────────────────
  const tasksByDay = useMemo(() => {
    const map = {};
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    tasks.forEach((task) => {
      if (!task.deadline) return;
      const d = new Date(task.deadline);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const dayNum = d.getDate();
        if (!map[dayNum]) map[dayNum] = [];
        map[dayNum].push(task);
      }
    });

    return map;
  }, [tasks, viewDate]);

  // ─── Cell Click Handler ─────────────────────────────────────────────────────
  const handleCellClick = (day) => {
    if (!day) return;
    const dateObj = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
    const dayTasks = tasksByDay[day] || [];
    setSelectedDateEvents({
      day,
      date: dateObj,
      events: dayTasks,
    });
    setExpandedEventIndex(null);
  };

  const realToday = new Date();
  const isCurrentMonthToday =
    realToday.getFullYear() === viewDate.getFullYear() &&
    realToday.getMonth() === viewDate.getMonth();
  const todayDateNum = realToday.getDate();

  return (
    <PageContainer
      title="Academic Calendar"
      subtitle="Track your upcoming deadlines, exams, and milestones day-by-day."
      actions={
        <Button variant="secondary" size="sm" onClick={handleGoToday}>
          Today
        </Button>
      }
    >
      <div className="bg-white dark:bg-gray-850 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden max-w-5xl mx-auto">
        {/* Calendar Header with Navigation */}
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-gray-100 dark:border-gray-750">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <CalendarIcon size={20} />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100">
              {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevMonth}
              className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors text-gray-600 dark:text-gray-300 cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={handleNextMonth}
              className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors text-gray-600 dark:text-gray-300 cursor-pointer"
              title="Next Month"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Calendar Grid Container */}
        <div className="p-2 sm:p-4 bg-gray-50/50 dark:bg-gray-900/40">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 mb-2">
            {WEEKDAYS.map((w, idx) => (
              <div
                key={w}
                className={`text-center py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                  idx === 0 || idx === 6 ? 'text-gray-400 dark:text-gray-500' : 'text-gray-600 dark:text-gray-350'
                }`}
              >
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {calendarDays.map((day, i) => {
              const isWeekend = i % 7 === 0 || i % 7 === 6;
              const isToday = isCurrentMonthToday && day === todayDateNum;
              const dayTasks = day ? tasksByDay[day] || [] : [];

              return (
                <div
                  key={i}
                  onClick={() => handleCellClick(day)}
                  className={`
                    relative flex flex-col min-h-[52px] sm:min-h-[92px] p-1 sm:p-2 rounded-xl
                    transition-all duration-200 ease-out origin-center
                    ${day ? 'cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md hover:z-10' : ''}
                    ${day && isWeekend ? 'bg-gray-100/70 dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-800/80' : ''}
                    ${day && !isWeekend ? 'bg-white dark:bg-gray-800 border border-gray-200/90 dark:border-gray-700/80 shadow-xs' : ''}
                    ${!day ? 'bg-transparent' : ''}
                  `}
                >
                  {day && (
                    <>
                      {/* Day number badge */}
                      <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                        <span
                          className={`
                            flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-[10px] sm:text-xs font-bold
                            ${
                              isToday
                                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                                : isWeekend
                                ? 'text-gray-500 dark:text-gray-400'
                                : 'text-gray-800 dark:text-gray-200'
                            }
                          `}
                        >
                          {day}
                        </span>

                        {dayTasks.length > 0 && (
                          <span className="hidden sm:inline-block px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                            {dayTasks.length}
                          </span>
                        )}
                      </div>

                      {/* Event indicators: dots on mobile screens */}
                      <div className="flex flex-wrap gap-1 sm:hidden mt-0.5 justify-center">
                        {dayTasks.slice(0, 3).map((task) => {
                          const style = TYPE_STYLES[task.type] || TYPE_STYLES.other;
                          return (
                            <span
                              key={task._id}
                              className={`w-1.5 h-1.5 rounded-full ${style.dot}`}
                              title={task.title}
                            />
                          );
                        })}
                        {dayTasks.length > 3 && (
                          <span className="text-[8px] font-black text-gray-500 dark:text-gray-400 leading-none">
                            +{dayTasks.length - 3}
                          </span>
                        )}
                      </div>

                      {/* Event pills on tablet & desktop (sm+) screens */}
                      <div className="hidden sm:flex flex-col gap-1 overflow-y-auto max-h-[50px] scrollbar-hide">
                        {dayTasks.slice(0, 3).map((task) => {
                          const style = TYPE_STYLES[task.type] || TYPE_STYLES.other;
                          return (
                            <div
                              key={task._id}
                              className={`
                                flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] sm:text-[11px] font-semibold leading-tight truncate
                                ${style.bg} ${style.color} ${style.border}
                              `}
                              title={`${task.course?.courseCode || task.course?.code || ''}: ${task.title}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                              <span className="truncate">{task.title}</span>
                            </div>
                          );
                        })}
                        {dayTasks.length > 3 && (
                          <span className="text-[9px] font-bold text-gray-500 dark:text-gray-400 pl-1">
                            +{dayTasks.length - 3} more
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Selected Date Events Modal ────────────────────────────────────── */}
      <Modal
        isOpen={!!selectedDateEvents}
        title={
          selectedDateEvents
            ? `${MONTH_NAMES[selectedDateEvents.date.getMonth()]} ${selectedDateEvents.day}, ${selectedDateEvents.date.getFullYear()}`
            : ''
        }
        onClose={() => setSelectedDateEvents(null)}
        size="md"
      >
        {selectedDateEvents && (
          <div className="flex flex-col gap-3.5 p-1">
            {selectedDateEvents.events.length > 0 ? (
              selectedDateEvents.events.map((task, idx) => {
                const style = TYPE_STYLES[task.type] || TYPE_STYLES.other;
                const deadlineDate = new Date(task.deadline);
                const isExpanded = expandedEventIndex === idx;

                return (
                  <div
                    key={task._id || idx}
                    className={`p-4 rounded-xl border-l-4 ${style.bg} border-y border-r border-gray-200 dark:border-gray-700 shadow-sm`}
                  >
                    {/* Header: Course + Type Badge + Personal Progress */}
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-white dark:bg-gray-800 font-bold text-xs text-gray-800 dark:text-gray-200 rounded border border-gray-200 dark:border-gray-700">
                          {task.course?.courseCode || task.course?.code || 'Course'}
                        </span>
                        <span className={`text-xs font-bold uppercase tracking-wider ${style.color}`}>
                          {style.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <PersonalProgressControl
                          taskId={task._id}
                          currentStatus={task.userProgress?.status || 'Not Started'}
                          onStatusChange={(newStatus, updatedDoc) => {
                            handlePersonalProgressChange(task._id, newStatus, updatedDoc);
                          }}
                          variant="dropdown"
                        />
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                          <Clock size={13} />
                          {deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {/* Title + Toggle */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-1">
                      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">{task.title}</h3>
                      <button
                        onClick={() => setExpandedEventIndex(isExpanded ? null : idx)}
                        className="px-2.5 py-1 text-xs font-bold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors cursor-pointer w-fit"
                      >
                        {isExpanded ? 'Hide Details' : 'See Details'}
                      </button>
                    </div>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-black/5 dark:border-white/10 space-y-3">
                        {task.location && (
                          <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                            <MapPin size={15} className="text-gray-400 dark:text-gray-500 shrink-0" />
                            <span>
                              <strong>Location / Portal:</strong> {task.location}
                            </span>
                          </div>
                        )}

                        {task.description && (
                          <div>
                            <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mb-1">
                              Description & Instructions:
                            </span>
                            <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed bg-white/70 dark:bg-gray-900/60 p-2.5 rounded-lg border border-black/5 dark:border-white/10 whitespace-pre-wrap">
                              {task.description}
                            </p>
                          </div>
                        )}

                        {task.questions && task.questions.length > 0 && (
                          <div>
                            <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mb-1">
                              Attached Questions ({task.questions.length}):
                            </span>
                            <div className="space-y-1.5">
                              {task.questions.map((q, qIdx) => (
                                <div
                                  key={q._id || qIdx}
                                  className="p-2 bg-white/80 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 text-xs flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {q.questionNumber ? (
                                      <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-extrabold text-[10px]">
                                        Q{q.questionNumber}
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-750 text-gray-600 dark:text-gray-400 font-bold text-[10px]">
                                        #{qIdx + 1}
                                      </span>
                                    )}
                                    <span className="font-semibold text-gray-800 dark:text-gray-200">{q.title}</span>
                                  </div>
                                  {typeof q.marks === 'number' && q.marks !== null && (
                                    <span className="text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 px-1.5 py-0.5 rounded shrink-0">
                                      {q.marks} Marks
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10 text-gray-400 dark:text-gray-500 text-sm">
                <CalendarIcon size={32} className="mx-auto mb-2 opacity-40" />
                No tasks or deadlines scheduled for this day.
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedDateEvents(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}

export default StudentCalendar;
