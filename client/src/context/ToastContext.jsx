import { createContext, useContext, useState, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ type = 'info', message, title, duration = 4000 }) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 7);
    const newToast = { id, type, message, title, duration };

    setToasts((prev) => [newToast, ...prev].slice(0, 5)); // Keep max 5 visible

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
    return id;
  }, [removeToast]);

  const showToast = useCallback((message, type = 'info', title) => {
    if (type === 'success') return addToast({ type: 'success', message, title });
    if (type === 'error') return addToast({ type: 'error', message, title: title || 'Error', duration: 5000 });
    if (type === 'warning') return addToast({ type: 'warning', message, title });
    return addToast({ type: 'info', message, title });
  }, [addToast]);

  const toast = {
    success: (message, title) => addToast({ type: 'success', message, title }),
    error: (message, title) => addToast({ type: 'error', message, title: title || 'Error', duration: 5000 }),
    warning: (message, title) => addToast({ type: 'warning', message, title }),
    info: (message, title) => addToast({ type: 'info', message, title }),
    dismiss: removeToast,
    showToast,
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed top-4 right-4 z-[999999] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
            aria-live="polite"
          >
            {toasts.map((t) => (
              <ToastItem key={t.id} toast={t} onDismiss={() => removeToast(t.id)} />
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }) {
  const { type, message, title } = toast;

  const typeConfig = {
    success: {
      icon: <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />,
      border: 'border-emerald-500/20 dark:border-emerald-500/30',
      bg: 'bg-white/95 dark:bg-gray-900/95',
      accent: 'bg-emerald-500',
    },
    error: {
      icon: <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />,
      border: 'border-rose-500/20 dark:border-rose-500/30',
      bg: 'bg-white/95 dark:bg-gray-900/95',
      accent: 'bg-rose-500',
    },
    warning: {
      icon: <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />,
      border: 'border-amber-500/20 dark:border-amber-500/30',
      bg: 'bg-white/95 dark:bg-gray-900/95',
      accent: 'bg-amber-500',
    },
    info: {
      icon: <Info size={18} className="text-blue-500 shrink-0 mt-0.5" />,
      border: 'border-blue-500/20 dark:border-blue-500/30',
      bg: 'bg-white/95 dark:bg-gray-900/95',
      accent: 'bg-blue-500',
    },
  }[type] || {
    icon: <Info size={18} className="text-gray-500 shrink-0 mt-0.5" />,
    border: 'border-gray-200 dark:border-gray-800',
    bg: 'bg-white/95 dark:bg-gray-900/95',
    accent: 'bg-gray-500',
  };

  return (
    <div
      className={`
        pointer-events-auto flex items-start gap-3 p-3.5 sm:p-4 rounded-xl shadow-xl
        border ${typeConfig.border} ${typeConfig.bg} backdrop-blur-xl
        text-gray-900 dark:text-gray-100 animate-slideUp transition-all duration-200
        relative overflow-hidden
      `}
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${typeConfig.accent}`} />
      {typeConfig.icon}
      <div className="flex-1 min-w-0 pr-1">
        {title && (
          <h4 className="text-xs font-bold uppercase tracking-wider mb-0.5 text-gray-900 dark:text-gray-100">
            {title}
          </h4>
        )}
        <p className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 leading-snug break-words">
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg transition-colors cursor-pointer shrink-0"
        aria-label="Dismiss toast"
      >
        <X size={15} />
      </button>
    </div>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
