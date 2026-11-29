function PageContainer({ title, subtitle, actions, children }) {
  return (
    <div className="p-3.5 sm:p-5 md:p-6 lg:p-8 animate-fadeInUp">
      {(title || actions) && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3 sm:gap-4">
          <div className="min-w-0">
            {title && (
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 leading-tight">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
              {actions}
            </div>
          )}
        </div>
      )}
      <div className="w-full">{children}</div>
    </div>
  );
}

export default PageContainer;
