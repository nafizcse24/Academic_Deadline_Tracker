import { Loader2 } from 'lucide-react';

function Button({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  disabled = false,
  loading = false,
  type = 'button',
  fullWidth = false,
  className = '',
  role = 'student',
}) {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none outline-none focus-visible:ring-2 focus-visible:ring-offset-2 select-none';

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs sm:text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  }[size] || 'px-4 py-2 text-sm';

  const primaryGradient =
    role === 'admin'
      ? 'bg-admin-gradient text-white shadow-sm hover:shadow-md hover:brightness-105 focus-visible:ring-indigo-500'
      : 'bg-student-gradient text-white shadow-sm hover:shadow-md hover:brightness-105 focus-visible:ring-blue-500';

  const variantClasses = {
    primary: primaryGradient,
    secondary:
      'bg-gray-100 hover:bg-gray-200 text-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-gray-200 border border-gray-200/80 dark:border-gray-700 focus-visible:ring-gray-400',
    danger:
      'bg-red-600 hover:bg-red-700 text-white shadow-sm hover:shadow-md focus-visible:ring-red-500',
    ghost:
      'bg-transparent text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800/80 focus-visible:ring-gray-400',
    outline:
      'bg-transparent border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60',
  }[variant] || primaryGradient;

  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      type={type}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${widthClass} ${className}`}
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading && <Loader2 size={16} className="animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export default Button;
