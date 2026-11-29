import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from './Button';

function ErrorState({
  title = 'Something went wrong',
  message,
  error,
  onRetry,
  className = '',
}) {
  const rawText = error || message;
  const displayText =
    typeof rawText === 'object' && rawText !== null
      ? rawText.message || JSON.stringify(rawText)
      : rawText || 'An unexpected error occurred while communicating with the server. Please check your connection and try again.';

  return (
    <div
      className={`
        flex flex-col items-center justify-center p-8 sm:p-12 text-center
        bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50
        rounded-2xl animate-fadeInUp ${className}
      `}
    >
      <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400 mb-3.5">
        <AlertCircle size={26} />
      </div>

      <h3 className="text-base sm:text-lg font-bold text-red-900 dark:text-red-200 mb-1.5">
        {title}
      </h3>

      <p className="text-xs sm:text-sm text-red-700/80 dark:text-red-300/80 max-w-md mb-5 leading-relaxed">
        {displayText}
      </p>

      {onRetry && (
        <Button
          variant="secondary"
          onClick={onRetry}
          className="gap-2 shadow-sm text-xs sm:text-sm"
        >
          <RefreshCw size={14} /> Try Again
        </Button>
      )}
    </div>
  );
}

export default ErrorState;
