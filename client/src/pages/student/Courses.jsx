import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { Skeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { ClipboardList, BookOpen, GraduationCap, Calendar } from 'lucide-react';

function StudentCourses() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCourses = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCourses(data.data || []);
      } else {
        throw new Error(data.message || 'Failed to fetch courses');
      }
    } catch (err) {
      console.error('Failed to load courses:', err);
      setError(err.message || 'Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [token]);

  return (
    <PageContainer
      title="Academic Courses"
      subtitle="View all official courses and click to inspect their assigned tasks."
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-750 space-y-4">
              <div className="flex justify-between items-start">
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchCourses} />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={48} />}
          title="No Courses Available"
          message="Your university administrator has not published any active courses yet. Please check back later."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {courses.map((course) => {
            const courseCode = course.courseCode || course.code;
            const courseName = course.courseName || course.title;
            const teacher = course.teacher || course.instructor;
            const semester = course.semester;

            return (
              <Card
                key={course._id}
                className="group cursor-pointer hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all"
                onClick={() => navigate('/tasks', { state: { courseFilter: courseCode } })}
              >
                <div className="flex flex-col h-full justify-between gap-4">
                  <div>
                    <div className="flex justify-between items-start mb-3 gap-2">
                      <span className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800/50 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full text-xs font-bold tracking-wide">
                        {courseCode}
                      </span>
                      {semester && (
                        <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                          <Calendar size={12} className="text-amber-600 dark:text-amber-400" />
                          <span>{semester}</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {courseName}
                    </h3>

                    {teacher && (
                      <div className="flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
                        <GraduationCap size={16} />
                        <span>{teacher}</span>
                      </div>
                    )}

                    {course.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                        {course.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-700/60 group-hover:bg-blue-50/50 dark:group-hover:bg-blue-950/30 group-hover:border-blue-100 dark:group-hover:border-blue-800/50 transition-colors">
                    <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                      <ClipboardList size={16} className="text-blue-500" />
                      <span>{course.tasksCount || 0} task{(course.tasksCount || 0) === 1 ? '' : 's'} assigned</span>
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 font-bold group-hover:translate-x-0.5 transition-transform">
                      View Tasks →
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}

export default StudentCourses;

