import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Circle,
  Clock,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Save,
  Check,
  AlertCircle,
} from 'lucide-react';

const PROGRESS_CONFIG = {
  'Not Started': {
    label: 'Not Started',
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-750',
    activeBtn: 'bg-slate-700 dark:bg-slate-600 text-white border-slate-700 dark:border-slate-600 shadow-md shadow-slate-500/20',
    icon: Circle,
    color: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-slate-400',
    description: 'Not yet started working on this task',
  },
  'In Progress': {
    label: 'In Progress',
    badge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50',
    activeBtn: 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-500/20',
    icon: Clock,
    color: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
    description: 'Currently working on questions or assignments',
  },
  'Completed': {
    label: 'Completed',
    badge: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50',
    activeBtn: 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20',
    icon: CheckCircle2,
    color: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    description: 'All questions finished and submitted/ready',
  },
};

const STATUS_KEYS = ['Not Started', 'In Progress', 'Completed'];

function PersonalProgressControl({
  taskId,
  currentStatus = 'Not Started',
  initialNotes = '',
  completedAt = null,
  onStatusChange,
  variant = 'dropdown',
}) {
  const { token } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState(currentStatus || 'Not Started');
  const [notes, setNotes] = useState(initialNotes || '');
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedSuccess, setNotesSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    setStatus(currentStatus || 'Not Started');
  }, [currentStatus]);

  useEffect(() => {
    setNotes(initialNotes || '');
  }, [initialNotes]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleStatusSelect = async (newStatus, e) => {
    if (e) e.stopPropagation();
    if (newStatus === status || saving) {
      setIsOpen(false);
      return;
    }

    const prevStatus = status;
    setStatus(newStatus);
    setIsOpen(false);
    setSaving(true);
    setErrorMsg('');

    try {
      const res = await fetch(`/api/tasks/${taskId}/progress`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update personal progress');
      }

      toast?.success(`Task marked as "${newStatus}"`, 'Personal Progress');

      if (onStatusChange) {
        onStatusChange(newStatus, data.data);
      }
    } catch (err) {
      console.error('Failed to update task progress:', err);
      setStatus(prevStatus);
      setErrorMsg(err.message || 'Failed to save status');
      toast?.error(err.message || 'Failed to update status');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async (e) => {
    if (e) e.stopPropagation();
    setSavingNotes(true);
    setErrorMsg('');
    setNotesSavedSuccess(false);

    try {
      const res = await fetch(`/api/tasks/${taskId}/progress`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, notes }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save notes');
      }

      setNotesSavedSuccess(true);
      toast?.success('Personal notes saved!', 'Notes');
      setTimeout(() => setNotesSavedSuccess(false), 2500);

      if (onStatusChange) {
        onStatusChange(status, data.data);
      }
    } catch (err) {
      console.error('Failed to save notes:', err);
      setErrorMsg(err.message || 'Failed to save personal notes');
      toast?.error(err.message || 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const activeConfig = PROGRESS_CONFIG[status] || PROGRESS_CONFIG['Not Started'];
  const StatusIcon = activeConfig.icon;

  // Segmented Toggle Bar Variant (for Cards)
  if (variant === 'toggle') {
    return (
      <div className="w-full space-y-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-gray-400 dark:text-gray-500" />
            My Progress:
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${activeConfig.badge}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${activeConfig.dot}`} />
            {status}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100/90 dark:bg-gray-800/90 rounded-xl border border-slate-200 dark:border-gray-700 shadow-2xs">
          {STATUS_KEYS.map((key) => {
            const item = PROGRESS_CONFIG[key];
            const ItemIcon = item.icon;
            const isSelected = status === key;

            return (
              <button
                key={key}
                type="button"
                onClick={(e) => handleStatusSelect(key, e)}
                disabled={saving}
                className={`
                  flex items-center justify-center gap-1.5 py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate
                  ${
                    isSelected
                      ? `${item.activeBtn} shadow-xs scale-[1.02]`
                      : 'text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-gray-700 hover:text-slate-900 dark:hover:text-white hover:shadow-2xs'
                  }
                  ${saving ? 'opacity-70 cursor-wait' : ''}
                `}
                title={`Mark as ${item.label}`}
              >
                {isSelected && saving ? (
                  <Loader2 size={12} className="animate-spin text-white shrink-0" />
                ) : (
                  <ItemIcon
                    size={12}
                    className={isSelected ? 'text-white shrink-0' : `${item.color} shrink-0`}
                  />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Compact Card Dropdown Variant
  if (variant === 'dropdown') {
    return (
      <div className="relative inline-block text-left" ref={dropdownRef} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(!isOpen);
          }}
          disabled={saving}
          className={`
            inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-2xs
            ${activeConfig.badge}
            ${saving ? 'opacity-70 cursor-wait' : ''}
          `}
          title="Click to toggle your personal progress status"
        >
          {saving ? (
            <Loader2 size={13} className="animate-spin text-blue-600 dark:text-blue-400" />
          ) : (
            <StatusIcon size={13} className={activeConfig.color} />
          )}
          <span>{status}</span>
          <ChevronDown
            size={12}
            className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <div
            className="absolute right-0 bottom-full mb-1.5 w-48 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 py-1.5 z-50 animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1 border-b border-gray-100 dark:border-gray-800 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Update Personal Status
            </div>
            {STATUS_KEYS.map((key) => {
              const item = PROGRESS_CONFIG[key];
              const ItemIcon = item.icon;
              const isSelected = status === key;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={(e) => handleStatusSelect(key, e)}
                  className={`
                    w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer
                    ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }
                  `}
                >
                  <span className="flex items-center gap-2">
                    <ItemIcon size={14} className={item.color} />
                    <span>{item.label}</span>
                  </span>
                  {isSelected && <Check size={14} className="text-blue-600 dark:text-blue-400" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Expanded Modal Variant
  return (
    <div
      className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-xs space-y-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <StatusIcon size={16} className={activeConfig.color} />
            <span>My Personal Progress</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold border ${activeConfig.badge}`}
            >
              {status}
            </span>
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Your personal progress is private to you and does not alter the official academic task.
          </p>
        </div>

        {status === 'Completed' && completedAt && (
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
            Completed on{' '}
            {new Date(completedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle size={14} className="text-red-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3 Status Selector Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {STATUS_KEYS.map((key) => {
          const item = PROGRESS_CONFIG[key];
          const ItemIcon = item.icon;
          const isSelected = status === key;

          return (
            <button
              key={key}
              type="button"
              onClick={(e) => handleStatusSelect(key, e)}
              disabled={saving}
              className={`
                flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer
                ${
                  isSelected
                    ? item.activeBtn
                    : 'bg-gray-50/70 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-750'
                }
              `}
            >
              <div className="flex items-center justify-between w-full mb-1">
                <span className="flex items-center gap-1.5 font-bold text-xs">
                  <ItemIcon size={15} className={isSelected ? 'text-white' : item.color} />
                  {item.label}
                </span>
                {isSelected && <Check size={14} className="text-white" />}
              </div>
              <span
                className={`text-[11px] leading-tight ${
                  isSelected ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                {item.description}
              </span>
            </button>
          );
        })}
      </div>

      {/* Personal Notes Textarea */}
      <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
          Personal Notes (Private to you):
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add reminders, problem notes, or checklist items..."
          className="w-full p-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-gray-800 transition-all resize-y"
          maxLength={1000}
        />
        <div className="flex items-center justify-between mt-2">
          <span className="text-[10px] text-gray-400 dark:text-gray-500">
            {notes.length}/1000 characters
          </span>

          <button
            type="button"
            onClick={handleSaveNotes}
            disabled={savingNotes}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingNotes ? (
              <Loader2 size={13} className="animate-spin" />
            ) : notesSavedSuccess ? (
              <Check size={13} className="text-emerald-300" />
            ) : (
              <Save size={13} />
            )}
            <span>{notesSavedSuccess ? 'Saved!' : 'Save Notes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default PersonalProgressControl;
export { PROGRESS_CONFIG, STATUS_KEYS };
