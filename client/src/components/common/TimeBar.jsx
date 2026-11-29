import { Clock, AlertTriangle } from 'lucide-react';

function TimeBar({ start, end, current, label = 'Time Elapsed' }) {
  const startDate = new Date(start).getTime();
  const endDate = new Date(end).getTime();
  const currentDate = current ? new Date(current).getTime() : Date.now();

  const totalDuration = endDate - startDate;
  const timeLeftMs = endDate - currentDate;
  const hoursLeft = timeLeftMs / (1000 * 60 * 60);

  let percentage = 0;
  let isExpired = false;
  let isBeforeStart = false;

  if (currentDate <= startDate) {
    isBeforeStart = true;
    percentage = 0;
  } else if (currentDate >= endDate || timeLeftMs <= 0) {
    isExpired = true;
    percentage = 100;
  } else if (totalDuration > 0) {
    const elapsed = currentDate - startDate;
    percentage = Math.max(0, Math.min(100, (elapsed / totalDuration) * 100));
  }

  // Color assignments
  let barColorClass = 'bg-emerald-500';
  let badgeClass = 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60';
  let dotClass = 'bg-emerald-500';

  if (isExpired) {
    barColorClass = 'bg-red-700';
    badgeClass = 'text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-950/60 border-red-300 dark:border-red-800 font-extrabold';
    dotClass = 'bg-red-700 animate-pulse';
  } else if (hoursLeft < 48) {
    barColorClass = 'bg-red-600';
    badgeClass = 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 font-bold';
    dotClass = 'bg-red-600 animate-pulse';
  } else if (hoursLeft <= 72) {
    barColorClass = 'bg-rose-400';
    badgeClass = 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 font-bold';
    dotClass = 'bg-rose-400';
  } else if (hoursLeft <= 120) {
    barColorClass = 'bg-amber-400';
    badgeClass = 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 font-bold';
    dotClass = 'bg-amber-500';
  } else if (hoursLeft > 120) {
    barColorClass = 'bg-emerald-500';
    badgeClass = 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 font-bold';
    dotClass = 'bg-emerald-500';
  } else if (isBeforeStart) {
    barColorClass = 'bg-slate-300 dark:bg-slate-700';
    badgeClass = 'text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800';
    dotClass = 'bg-slate-400';
  }

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex justify-between items-center text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-gray-600 dark:text-gray-300">
          <Clock size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
          <span className="text-[11px] uppercase tracking-wider">{label}:</span>
          <span className="font-extrabold text-gray-900 dark:text-gray-100 tabular-nums">
            {Math.round(percentage)}%
          </span>
        </div>

        <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] tabular-nums shadow-2xs ${badgeClass}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
          <span>{isExpired ? 'Expired' : `${Math.round(hoursLeft)}h left`}</span>
        </div>
      </div>

      <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden shadow-inner relative">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${barColorClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {isExpired && (
        <div className="flex items-center gap-1 text-[11px] font-bold text-red-700 dark:text-red-400 mt-0.5">
          <AlertTriangle size={12} className="shrink-0 text-red-600 dark:text-red-400" />
          <span>Deadline expired. 100% of available time elapsed.</span>
        </div>
      )}
    </div>
  );
}

export default TimeBar;
