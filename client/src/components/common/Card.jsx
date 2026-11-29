function Card({ children, title, className = '', hoverEffect = true, onClick }) {
  const isClickable = !!onClick;
  const hasExplicitOverflow = className.includes('overflow-');

  return (
    <div
      className={`
        glass rounded-xl shadow-sm transition-all duration-200
        ${hoverEffect ? 'hover:shadow-md hover:-translate-y-0.5' : ''}
        ${isClickable ? 'cursor-pointer active:translate-y-0 active:scale-[0.99]' : ''}
        ${hasExplicitOverflow ? '' : 'overflow-visible'}
        ${className}
      `}
      onClick={onClick}
    >
      {title && (
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-gray-100/80 dark:border-gray-800/80 bg-white/40 dark:bg-gray-900/40 rounded-t-xl">
          <div className="text-base sm:text-lg font-semibold text-gray-850 dark:text-gray-100">
            {title}
          </div>
        </div>
      )}
      <div className={className.includes('!p-0') ? '' : 'p-3.5 sm:p-5'}>
        {children}
      </div>
    </div>
  );
}

export default Card;
