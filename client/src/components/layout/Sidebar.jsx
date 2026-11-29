import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, Shield, BookOpen } from 'lucide-react';

function Sidebar({
  items = [],
  role = 'student',
  isCollapsed = false,
  onToggle,
  mobileOpen = false,
  onCloseMobile,
}) {
  const isAdmin = role === 'admin' || role === 'super_admin';

  // Mobile Drawer for Admin
  if (isAdmin) {
    return (
      <>
        {/* Mobile Backdrop Overlay */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[9998] md:hidden transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        )}

        {/* Mobile Slide-Over Drawer (Admin Only) */}
        <div
          className={`
            fixed top-0 bottom-0 left-0 w-[280px] z-[9999] md:hidden
            bg-admin-sidebarBg dark:bg-gray-950 text-white
            shadow-2xl flex flex-col p-4 transition-transform duration-300 ease-in-out
            border-r border-indigo-400/20 dark:border-gray-800
            ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <Shield size={20} className="text-indigo-400" />
              <span className="font-bold text-base tracking-wide">Administration</span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          {/* Drawer Navigation Links */}
          <nav className="flex-1 space-y-1.5 overflow-y-auto scrollbar-hide">
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) => `
                  flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all
                  ${
                    isActive
                      ? 'bg-admin-gradient text-white shadow-md shadow-indigo-500/25'
                      : 'text-white/70 hover:bg-white/10 hover:text-white dark:hover:bg-gray-850'
                  }
                `}
              >
                <span className="shrink-0">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Desktop Sidebar (Admin) */}
        <aside
          className={`
            hidden md:flex flex-col fixed top-[var(--navbar-height)] bottom-0 left-0
            z-40 p-3 transition-all duration-300 ease-in-out
            bg-admin-sidebarBg dark:bg-gray-950 border-r border-indigo-400/20 dark:border-gray-800
            ${isCollapsed ? 'w-[80px]' : 'w-[var(--sidebar-width)]'}
          `}
        >
          <nav className="flex flex-col gap-1.5 w-full">
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) => `
                  flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                  transition-all duration-150 whitespace-nowrap overflow-hidden
                  ${isCollapsed ? 'justify-center px-0' : 'justify-start'}
                  ${
                    isActive
                      ? 'bg-admin-gradient text-white shadow-md shadow-indigo-500/25'
                      : 'text-white/70 hover:bg-white/10 hover:text-white dark:hover:bg-gray-800'
                  }
                `}
                title={isCollapsed ? item.label : undefined}
              >
                <span className="shrink-0 text-lg">{item.icon}</span>
                <span
                  className={`transition-all duration-200 ${
                    isCollapsed ? 'w-0 opacity-0' : 'w-full opacity-100'
                  } truncate`}
                >
                  {item.label}
                </span>
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            className={`
              mt-auto flex items-center gap-2.5 px-3 py-2.5
              bg-white/5 hover:bg-white/15 dark:hover:bg-gray-800 text-white/70 hover:text-white
              rounded-xl text-xs font-semibold transition-all duration-150 whitespace-nowrap overflow-hidden cursor-pointer
              ${isCollapsed ? 'justify-center' : 'justify-start'}
            `}
            onClick={onToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight size={17} className="shrink-0" />
            ) : (
              <ChevronLeft size={17} className="shrink-0" />
            )}
            <span
              className={`transition-all duration-200 ${
                isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
              }`}
            >
              Collapse
            </span>
          </button>
        </aside>
      </>
    );
  }

  // Student Navigation (Responsive Bottom Bar on mobile, Sidebar on desktop)
  return (
    <aside
      className={`
        fixed md:top-[var(--navbar-height)] bottom-0 left-0 w-full md:w-auto
        h-[64px] md:h-auto md:bottom-0 z-40
        flex flex-row md:flex-col items-center md:items-stretch
        p-0 md:py-4 md:px-3
        transition-all duration-300 ease-in-out
        border-t md:border-t-0 md:border-r border-gray-200/80 dark:border-gray-800
        bg-white/95 dark:bg-gray-950/95 backdrop-blur-lg md:bg-student-sidebarBg md:dark:bg-gray-950 md:text-white
        ${isCollapsed ? 'md:w-[80px]' : 'md:w-[var(--sidebar-width)]'}
      `}
    >
      <nav className="flex flex-row md:flex-col w-full justify-around md:justify-start gap-1 md:gap-1.5 px-1 sm:px-2 md:px-0 overflow-x-auto scrollbar-hide touch-pan-x">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) => `
              flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3
              px-2 py-1 md:px-3 md:py-2.5 rounded-xl
              text-[0.65rem] sm:text-xs md:text-sm font-semibold
              transition-all duration-150 shrink-0 min-w-[50px] sm:min-w-[60px] md:min-w-0 md:flex-none whitespace-nowrap overflow-hidden
              ${isCollapsed ? 'md:justify-center md:px-0' : ''}
              ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400 md:bg-student-gradient md:text-white md:shadow-md md:shadow-blue-500/25 font-bold'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 md:text-white/70 md:hover:bg-white/10 md:hover:text-white'
              }
            `}
            title={isCollapsed ? item.label : undefined}
          >
            <span className="flex items-center justify-center text-lg md:text-xl shrink-0">
              {item.icon}
            </span>
            <span
              className={`transition-all duration-200 ${
                isCollapsed ? 'md:w-0 md:opacity-0' : 'md:w-full md:opacity-100'
              } block truncate`}
            >
              {item.label}
            </span>
          </NavLink>
        ))}
      </nav>

      {/* Desktop Collapse Toggle */}
      <button
        type="button"
        className={`
          hidden md:flex items-center gap-2.5 mt-auto px-3 py-2.5
          bg-white/5 hover:bg-white/15 dark:hover:bg-gray-800 text-white/70 hover:text-white
          rounded-xl text-xs font-semibold transition-all duration-150 whitespace-nowrap overflow-hidden cursor-pointer
          ${isCollapsed ? 'justify-center' : 'justify-start'}
        `}
        onClick={onToggle}
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {isCollapsed ? (
          <ChevronRight size={17} className="shrink-0" />
        ) : (
          <ChevronLeft size={17} className="shrink-0" />
        )}
        <span
          className={`transition-all duration-200 ${
            isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
          }`}
        >
          Collapse
        </span>
      </button>
    </aside>
  );
}

export default Sidebar;
