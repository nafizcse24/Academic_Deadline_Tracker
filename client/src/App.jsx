import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ErrorBoundary from './components/common/ErrorBoundary';

// Layouts
import StudentLayout from './layouts/StudentLayout';
import AdminLayout from './layouts/AdminLayout';

// Pages — Home & Auth
import Home from './pages/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

// Pages — Student
import StudentDashboard from './pages/student/Dashboard';
import StudentTasks from './pages/student/Tasks';
import StudentCalendar from './pages/student/Calendar';
import StudentCourses from './pages/student/Courses';
import StudentProfile from './pages/student/Profile';
import StudentNotifications from './pages/student/Notifications';
import StudentAnalytics from './pages/student/Analytics';
import StudentAIAssistant from './pages/student/AIAssistant';

// Pages — Admin
import AdminDashboard from './pages/admin/Dashboard';
import AdminTasks from './pages/admin/Tasks';
import AdminCourses from './pages/admin/Courses';
import AdminUsers from './pages/admin/Users';
import AdminNotifications from './pages/admin/Notifications';
import AdminAnalytics from './pages/admin/Analytics';
import AdminSettings from './pages/admin/Settings';
import AdminActivityLogs from './pages/admin/ActivityLogs';
import AdminAIAssistant from './pages/admin/AIAssistant';

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <ErrorBoundary>
              <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* ─── Protected Student Routes ─── */}
              <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                <Route element={<StudentLayout />}>
                  <Route path="/dashboard" element={<StudentDashboard />} />
                  <Route path="/tasks" element={<StudentTasks />} />
                  <Route path="/calendar" element={<StudentCalendar />} />
                  <Route path="/courses" element={<StudentCourses />} />
                  <Route path="/notifications" element={<StudentNotifications />} />
                  <Route path="/analytics" element={<StudentAnalytics />} />
                  <Route path="/student/analytics" element={<Navigate to="/analytics" replace />} />
                  <Route path="/ai-assistant" element={<StudentAIAssistant />} />
                  <Route path="/profile" element={<StudentProfile />} />
                </Route>
              </Route>

              {/* ─── Protected Admin Routes (Admin + Super Admin) ─── */}
              <Route element={<ProtectedRoute allowedRoles={['admin', 'super_admin']} />}>
                <Route element={<AdminLayout />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/tasks" element={<AdminTasks />} />
                  <Route path="/admin/courses" element={<AdminCourses />} />
                  <Route path="/admin/users" element={<AdminUsers />} />
                  <Route path="/admin/notifications" element={<AdminNotifications />} />
                  <Route path="/admin/analytics" element={<AdminAnalytics />} />
                  <Route path="/admin/logs" element={<AdminActivityLogs />} />
                  <Route path="/admin/activity-logs" element={<Navigate to="/admin/logs" replace />} />
                  <Route path="/admin/ai-assistant" element={<AdminAIAssistant />} />
                  <Route path="/admin/settings" element={<AdminSettings />} />
                </Route>
              </Route>

              {/* Catch-all redirect */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>
  );
}

export default App;
