import { useState, useEffect } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

/**
 * Time Progress Bar & Countdown Component
 *
 * Calculates available time elapsed from:
 *   task creation/start time (startDate / createdAt)
 *             ↓
 *      deadline (deadline)
 *
 * Tracks how much of the available time has passed (0% at start -> 100% at deadline).
 *
 * Color rules according to time remaining:
 *   - Expired / Overdue: deep dark red (bg-red-700)
 *   - Less than 48 hours left: deep red (bg-red-600)
 *   - Less time left within 3 days (48h - 72h): faded red (bg-rose-400)
 *   - In range (3 - 5 days left): yellow / amber (bg-amber-400)
 *   - More than 5 days left: green (bg-emerald-500)
 *   - Other (future / before start time): cool slate (bg-slate-300)
 */
function Countdown({
  startDate,
  createdAt,
  deadline,
  compact = false,
  label = 'Time Elapsed',
}) {
  const [timeState, setTimeState] = useState({
    percentage: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    hoursLeft: 0,
    isExpired: false,
    isBeforeStart: false,
    barColorClass: 'bg-emerald-500',
    badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    dotClass: 'bg-emerald-500',
  });

  useEffect(() => {
    const calculateProgress = () => {
      const now = Date.now();
      const end = new Date(deadline).getTime();

      // Resolve start time: explicit startDate, fallback to createdAt, or default to 7 days before deadline
      let start = startDate
        ? new Date(startDate).getTime()
        : createdAt
        ? new Date(createdAt).getTime()
        : end - 7 * 24 * 60 * 60 * 1000;

      // Handle edge cases where start is NaN or start >= end
      if (isNaN(start) || start >= end) {
        start = end - 7 * 24 * 60 * 60 * 1000;
      }

      const totalDuration = end - start;
      const timeLeftMs = end - now;
      const hoursLeft = timeLeftMs / (1000 * 60 * 60);

      // ─── 1. Calculate Time Elapsed Progress (0% to 100%) ──────────────────
      let percentage = 0;
      let isExpired = false;
      let isBeforeStart = false;

      if (now <= start) {
        isBeforeStart = true;
        percentage = 0;
      } else if (now >= end || timeLeftMs <= 0) {
        isExpired = true;
        percentage = 100;
      } else if (totalDuration > 0) {
        const elapsed = now - start;
        percentage = Math.max(0, Math.min(100, (elapsed / totalDuration) * 100));
      }

      // ─── 2. Calculate Remaining Time Digits ────────────────────────────────
      let d = 0;
      let h = 0;
      let m = 0;
      let s = 0;

      if (!isExpired && timeLeftMs > 0) {
        d = Math.floor(timeLeftMs / (1000 * 60 * 60 * 24));
        h = Math.floor((timeLeftMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        m = Math.floor((timeLeftMs % (1000 * 60 * 60)) / (1000 * 60));
        s = Math.floor((timeLeftMs % (1000 * 60)) / 1000);
      }

      // ─── 3. Assign Colors According to Time Left ──────────────────────────
      // Rules:
      //  - Expired: deep dark red
      //  - Less than 48 hours left: deep red
      //  - Less time left within 3 days (48h - 72h): faded red
      //  - In range (3 - 5 days / 72h - 120h): yellow
      //  - More than 5 days left (> 120h): green
      //  - Other (e.g. before start): cool slate
      let barColorClass = 'bg-emerald-500';
      let badgeClass = 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60';
      let dotClass = 'bg-emerald-500';

      if (isExpired) {
        // Expired task: Deep dark red with pulse
        barColorClass = 'bg-red-700';
        badgeClass = 'text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-950/60 border-red-300 dark:border-red-800 font-extrabold';
        dotClass = 'bg-red-700 animate-pulse';
      } else if (hoursLeft < 48) {
        // Less than 48 hours left: Deep red
        barColorClass = 'bg-red-600';
        badgeClass = 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 font-bold';
        dotClass = 'bg-red-600 animate-pulse';
      } else if (hoursLeft <= 72) {
        // Less time left within 3 days (48h - 72h): Faded red
        barColorClass = 'bg-rose-400';
        badgeClass = 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 font-bold';
        dotClass = 'bg-rose-400';
      } else if (hoursLeft <= 120) {
        // In range 3 - 5 days (72h - 120h): Yellow / Amber
        barColorClass = 'bg-amber-400';
        badgeClass = 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 font-bold';
        dotClass = 'bg-amber-500';
      } else if (hoursLeft > 120) {
        // More than 5 days left (> 120h): Green
        barColorClass = 'bg-emerald-500';
        badgeClass = 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 font-bold';
        dotClass = 'bg-emerald-500';
      } else if (isBeforeStart) {
        // Before start / Other: Neutral slate
        barColorClass = 'bg-slate-300 dark:bg-slate-700';
        badgeClass = 'text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800';
        dotClass = 'bg-slate-400';
      }

      setTimeState({
        percentage,
        days: d,
        hours: h,
        minutes: m,
        seconds: s,
        hoursLeft,
        isExpired,
        isBeforeStart,
        barColorClass,
        badgeClass,
        dotClass,
      });
    };

    calculateProgress();
    const intervalId = setInterval(calculateProgress, 1000);
    return () => clearInterval(intervalId);
  }, [startDate, createdAt, deadline]);

  const {
    percentage,
    days,
    hours,
    minutes,
    seconds,
    isExpired,
    isBeforeStart,
    barColorClass,
    badgeClass,
    dotClass,
  } = timeState;

  const pad = (num) => String(num).padStart(2, '0');

  // Format readable time left
  const formatTimeLeft = () => {
    if (isExpired) return 'Expired / Overdue';
    if (isBeforeStart) return 'Scheduled / Upcoming';
    if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s left`;
    if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(seconds)}s left`;
    return `${minutes}m ${pad(seconds)}s left`;
  };

  // Compact Mode (inline badge pill)
  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs whitespace-nowrap tabular-nums shadow-2xs ${badgeClass}`}
        title={`Time elapsed: ${Math.round(percentage)}%`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
        <span>{formatTimeLeft()}</span>
      </div>
    );
  }

  // Full Time-Progress Bar Mode
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {/* Top Header: Time Elapsed % and Time Left Pill */}
      <div className="flex justify-between items-center text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-gray-600 dark:text-gray-300">
          <Clock size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
          <span className="text-[11px] uppercase tracking-wider">{label}:</span>
          <span className="font-extrabold text-gray-900 dark:text-gray-100 tabular-nums">
            {Math.round(percentage)}%
          </span>
        </div>

        {/* Live Countdown Pill with Dynamic Urgency Colors */}
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] tabular-nums shadow-2xs ${badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
          <span>{formatTimeLeft()}</span>
        </div>
      </div>

      {/* Progress Bar Track (Elapsed available time: 0% -> 100%) */}
      <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden shadow-inner relative">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${barColorClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Expiry Warning Callout if Overdue */}
      {isExpired && (
        <div className="flex items-center gap-1 text-[11px] font-bold text-red-700 dark:text-red-400 mt-0.5">
          <AlertTriangle size={12} className="shrink-0 text-red-600 dark:text-red-400" />
          <span>Deadline has passed. 100% of available time elapsed.</span>
        </div>
      )}
    </div>
  );
}

export default Countdown;
