import { isValidElement } from 'react';

function EmptyState({
  icon = '📭',
  title = 'Nothing here yet',
  message = '',
  description = '',
  action,
  actionText,
  onAction,
  className = '',
}) {
  const text = message || description;

  const renderIcon = () => {
    if (isValidElement(icon)) {
      return (
        <div className="p-3.5 bg-gray-100 dark:bg-gray-800 rounded-2xl">
          {icon}
        </div>
      );
    }

    // Check if icon is a React component (Function or forwardRef object with render / $$typeof)
    if (
      typeof icon === 'function' ||
      (typeof icon === 'object' && icon !== null && (icon.$$typeof || icon.render))
    ) {
      const IconComponent = icon;
      return (
        <div className="p-3.5 bg-gray-100 dark:bg-gray-800 rounded-2xl">
          <IconComponent size={36} className="text-gray-500 dark:text-gray-400 opacity-80" />
        </div>
      );
    }

    // Default string or emoji
    return <span className="text-4xl sm:text-5xl opacity-90">{icon}</span>;
  };

  return (
    <div
      className={`
        flex flex-col items-center justify-center p-8 sm:p-12 text-center
        glass rounded-xl animate-fadeInUp ${className}
      `}
    >
      <div className="mb-4 text-gray-400 dark:text-gray-500 flex items-center justify-center">
        {renderIcon()}
      </div>

      <h3 className="text-base sm:text-lg font-bold text-gray-850 dark:text-gray-100 mb-1.5">
        {title}
      </h3>

      {text && (
        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-sm mb-5 leading-relaxed">
          {text}
        </p>
      )}

      {action ? (
        <div className="mt-1">{action}</div>
      ) : actionText && onAction ? (
        <div className="mt-1">
          <button
            type="button"
            onClick={onAction}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm cursor-pointer"
          >
            {actionText}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default EmptyState;
