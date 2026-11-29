import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BookOpen, LogIn, UserPlus, ArrowRight, GraduationCap, ShieldCheck, LogOut } from 'lucide-react';

function Home() {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1e3a5f] to-[#312e81] p-5">
      <div className="text-center w-full max-w-3xl animate-fadeInUp">
        {/* Branding */}
        <div className="mb-10">
          <span className="inline-flex justify-center mb-4 p-4 bg-white/10 backdrop-blur-md rounded-3xl border border-white/20">
            <BookOpen size={56} strokeWidth={2} className="text-blue-400 drop-shadow-[0_0_15px_rgba(96,165,250,0.5)]" />
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-3 tracking-tight">
            Student Academic Tracker
          </h1>
          <p className="text-white/70 text-base md:text-lg max-w-xl mx-auto">
            Centralized deadline and academic task management platform with role-based access.
          </p>
        </div>

        {isAuthenticated ? (
          /* Authenticated Card */
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8 max-w-md mx-auto shadow-2xl mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-2xl font-bold mb-4">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <h2 className="text-xl font-bold text-white mb-1">Welcome back, {user?.name}!</h2>
            <p className="text-sm text-white/60 mb-6 capitalize">
              Logged in as <span className="text-blue-300 font-semibold">{user?.role}</span>
            </p>

            <div className="flex flex-col gap-3">
              <Link
                to={user?.role === 'admin' || user?.role === 'super_admin' ? '/admin' : '/dashboard'}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition-all"
              >
                <span>Go to {user?.role === 'admin' || user?.role === 'super_admin' ? 'Admin Panel' : 'Student Dashboard'}</span>
                <ArrowRight size={18} />
              </Link>
              <button
                onClick={logout}
                className="w-full py-2.5 px-4 bg-white/5 hover:bg-red-500/20 text-white/70 hover:text-red-200 border border-white/10 hover:border-red-400/30 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        ) : (
          /* Unauthenticated Actions */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6 max-w-xl mx-auto mb-10">
            {/* Sign In */}
            <Link
              to="/login"
              className="group bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:border-blue-400 hover:bg-white/15 flex flex-col items-center justify-between"
            >
              <div className="inline-flex p-3 rounded-xl bg-blue-500/20 text-blue-400 mb-3 group-hover:scale-110 transition-transform">
                <LogIn size={32} />
              </div>
              <h2 className="text-xl font-bold text-white mb-1">Sign In</h2>
              <p className="text-xs text-white/60 mb-4">
                Access your personalized dashboard with email and password.
              </p>
              <span className="text-sm font-semibold text-blue-400 group-hover:text-blue-300 inline-flex items-center gap-1">
                Enter Portal <ArrowRight size={14} />
              </span>
            </Link>

            {/* Register */}
            <Link
              to="/register"
              className="group bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:border-indigo-400 hover:bg-white/15 flex flex-col items-center justify-between"
            >
              <div className="inline-flex p-3 rounded-xl bg-indigo-500/20 text-indigo-400 mb-3 group-hover:scale-110 transition-transform">
                <UserPlus size={32} />
              </div>
              <h2 className="text-xl font-bold text-white mb-1">Register as Student</h2>
              <p className="text-xs text-white/60 mb-4">
                Create a student account to track upcoming academic deadlines.
              </p>
              <span className="text-sm font-semibold text-indigo-400 group-hover:text-indigo-300 inline-flex items-center gap-1">
                Create Account <ArrowRight size={14} />
              </span>
            </Link>
          </div>
        )}

        <div className="flex items-center justify-center gap-6 text-xs text-white/40">
          <span className="flex items-center gap-1.5">
            <GraduationCap size={14} /> Student Role
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={14} /> Admin Controlled
          </span>
        </div>
      </div>
    </div>
  );
}

export default Home;
