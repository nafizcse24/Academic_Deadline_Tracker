import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';

function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  loading = false,
  children,
}) {
  const iconConfig = {
    danger: {
      icon: <AlertCircle size={22} className="text-red-600 dark:text-red-400 shrink-0" />,
      bg: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50 text-red-900 dark:text-red-200',
      btnVariant: 'danger',
    },
    warning: {
      icon: <AlertTriangle size={22} className="text-amber-600 dark:text-amber-400 shrink-0" />,
      bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200',
      btnVariant: 'primary',
    },
    primary: {
      icon: <Info size={22} className="text-indigo-600 dark:text-indigo-400 shrink-0" />,
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-900/50 text-indigo-900 dark:text-indigo-200',
      btnVariant: 'primary',
    },
  }[variant] || {
    icon: <AlertCircle size={22} className="text-red-600 shrink-0" />,
    bg: 'bg-red-50 border-red-200 text-red-900',
    btnVariant: 'danger',
  };

  return (
    <Modal isOpen={isOpen} onClose={() => !loading && onClose()} title={title} size="sm">
      <div className="space-y-4">
        <div className={`p-3.5 rounded-xl border flex items-start gap-3 ${iconConfig.bg}`}>
          {iconConfig.icon}
          <div className="text-xs sm:text-sm leading-relaxed">
            <p className="font-bold">{title}</p>
            <p className="mt-1 opacity-90">{message}</p>
          </div>
        </div>

        {children && <div>{children}</div>}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={iconConfig.btnVariant}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
