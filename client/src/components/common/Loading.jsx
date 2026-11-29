import { Loader2 } from 'lucide-react';

function Loading({ message = 'Loading...', size = 'md', fullScreen = false }) {
  const sizeClasses = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  }[size] || 'w-8 h-8';

  const content = (
    <div className="flex flex-col items-center justify-center p-8 gap-3 animate-fadeInUp">
      <Loader2 className={`${sizeClasses} text-indigo-600 dark:text-indigo-400 animate-spin`} />
      {message && (
        <p className="text-gray-500 dark:text-gray-400 font-medium text-xs sm:text-sm animate-pulse tracking-wide">
          {message}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}

export default Loading;
