import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`
        relative inline-flex items-center justify-center gap-2 p-2 rounded-xl
        text-white/80 hover:text-white hover:bg-white/10
        dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-800/80
        transition-all duration-200 cursor-pointer border border-transparent hover:border-white/10
        focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400
        ${className}
      `}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <Sun size={19} className="text-amber-300 animate-scaleIn" />
        ) : (
          <Moon size={19} className="text-blue-100 animate-scaleIn" />
        )}
      </span>
      {showLabel && (
        <span className="text-xs font-semibold">
          {isDark ? 'Light Mode' : 'Dark Mode'}
        </span>
      )}
    </button>
  );
}

export default ThemeToggle;
