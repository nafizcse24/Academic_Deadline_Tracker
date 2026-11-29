import { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { TaskCardSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Plus,
  Edit2,
  Trash2,
  BookOpen,
  GraduationCap,
  ClipboardList,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  Calendar,
  Power,
  ShieldAlert,
} from 'lucide-react';

function AdminCourses() {
  const { token } = useAuth();
  const toast = useToast();

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }
  const [search, setSearch] = useState('');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State using required fields: courseCode, courseName, teacher, semester, description, isActive
  const initialForm = {
    courseCode: '',
    courseName: '',
    teacher: '',
    semester: '',
    description: '',
    isActive: true,
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState('');

  // ─── Fetch Courses ──────────────────────────────────────────────────────────
  const fetchCourses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCourses(data.data || []);
      } else {
        setError(data.message || 'Failed to fetch courses');
      }
    } catch (err) {
      setError('Network error while fetching courses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchCourses();
  }, [token]);

  // Feedback timer
  useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => setFeedback(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  // ─── Modal Openers ──────────────────────────────────────────────────────────
  const openCreateModal = () => {
    setEditingCourse(null);
    setFormData(initialForm);
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourse(course);
    setFormData({
      courseCode: course.courseCode || course.code || '',
      courseName: course.courseName || course.title || '',
      teacher: course.teacher || course.instructor || '',
      semester: course.semester || '',
      description: course.description || '',
      isActive: course.isActive !== undefined ? course.isActive : true,
    });
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openDeleteModal = (course) => {
    setCourseToDelete(course);
    setIsDeleteModalOpen(true);
  };

  // ─── Form Submit (Create / Edit) ────────────────────────────────────────────
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedCode = formData.courseCode.trim().toUpperCase();
    const trimmedName = formData.courseName.trim();

    if (!trimmedCode) {
      setFormError('Course code is required (e.g. CSE 205)');
      return;
    }
    if (!trimmedName) {
      setFormError('Course name is required');
      return;
    }

    setSubmitting(true);
    try {
      const url = editingCourse ? `/api/courses/${editingCourse._id}` : '/api/courses';
      const method = editingCourse ? 'PUT' : 'POST';

      const payload = {
        courseCode: trimmedCode,
        courseName: trimmedName,
        teacher: formData.teacher.trim(),
        semester: formData.semester.trim(),
        description: formData.description.trim(),
        isActive: formData.isActive,
      };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save course');
      }

      const successMsg = editingCourse
        ? `Course "${data.data.courseCode || data.data.code}" updated successfully!`
        : `Course "${data.data.courseCode || data.data.code}" created successfully!`;
      setFeedback({
        type: 'success',
        message: successMsg,
      });
      toast.success(successMsg);

      setIsFormModalOpen(false);
      fetchCourses();
    } catch (err) {
      setFormError(err.message || 'Operation failed');
      toast.error(err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Toggle Active Handler (Deactivate / Reactivate) ────────────────────────
  const handleToggleActive = async (course) => {
    const nextState = !course.isActive;
    const courseLabel = course.courseCode || course.code;
    try {
      const res = await fetch(`/api/courses/${course._id}/toggle-active`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: nextState }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to toggle status');
      }

      const msg = `Course "${courseLabel}" is now ${nextState ? 'active' : 'deactivated'}.`;
      setFeedback({
        type: 'success',
        message: msg,
      });
      toast.success(msg);
      fetchCourses();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to toggle course state');
    }
  };

  // ─── Delete Handler (Guarded against breaking academic data) ────────────────
  const handleDeleteCourse = async () => {
    if (!courseToDelete) return;

    if (courseToDelete.tasksCount > 0) {
      const errMsg = `Cannot delete course "${courseToDelete.courseCode || courseToDelete.code}": It has ${courseToDelete.tasksCount} linked task(s). Deactivate the course instead.`;
      setFeedback({
        type: 'error',
        message: errMsg,
      });
      toast.error(errMsg);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/courses/${courseToDelete._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete course');
      }

      const msg = data.message || `Course "${courseToDelete.courseCode || courseToDelete.code}" deleted successfully.`;
      setFeedback({
        type: 'success',
        message: msg,
      });
      toast.success(msg);
      setIsDeleteModalOpen(false);
      setCourseToDelete(null);
      fetchCourses();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to delete course');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Deactivate from inside Delete Modal ────────────────────────────────────
  const handleDeactivateFromModal = async () => {
    if (!courseToDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/courses/${courseToDelete._id}/toggle-active`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: false }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to deactivate course');
      }

      const msg = `Course "${courseToDelete.courseCode || courseToDelete.code}" was successfully deactivated. Students can no longer view it, and all existing tasks remain safe.`;
      setFeedback({
        type: 'success',
        message: msg,
      });
      toast.success(msg);
      setIsDeleteModalOpen(false);
      setCourseToDelete(null);
      fetchCourses();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to deactivate course');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered courses by search query
  const filteredCourses = courses.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const code = (c.courseCode || c.code || '').toLowerCase();
    const name = (c.courseName || c.title || '').toLowerCase();
    const teacher = (c.teacher || c.instructor || '').toLowerCase();
    const semester = (c.semester || '').toLowerCase();
    return (
      code.includes(q) ||
      name.includes(q) ||
      teacher.includes(q) ||
      semester.includes(q)
    );
  });

  return (
    <PageContainer
      title="Manage Academic Courses"
      subtitle="Only admins can create, modify, activate/deactivate, and delete courses."
      actions={
        <Button onClick={openCreateModal} className="gap-2 shadow-lg shadow-indigo-500/20" role="admin">
          <Plus size={18} /> Add Course
        </Button>
      }
    >
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`mb-6 p-4 rounded-xl flex items-center justify-between border shadow-sm transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-red-600 shrink-0" />
            )}
            <span className="text-sm font-semibold">{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="p-1 hover:bg-black/5 rounded-lg text-gray-500 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
        <div className="relative w-full sm:w-80">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, name, teacher, semester..."
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-start gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
          <span>Total Courses: {courses.length}</span>
          <button
            onClick={fetchCourses}
            className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-600 dark:text-gray-400 transition-colors cursor-pointer"
            title="Refresh courses"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Courses List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <TaskCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={fetchCourses} />
      ) : filteredCourses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={search ? 'No matching courses found' : 'No Courses Created Yet'}
          description={
            search
              ? 'Try adjusting your search terms.'
              : 'As an admin, you can create and organize university courses here. Tasks can then be attached to these courses.'
          }
          action={
            <Button onClick={openCreateModal} size="sm" role="admin">
              <Plus size={16} /> Add First Course
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {filteredCourses.map((course) => {
            const courseCode = course.courseCode || course.code;
            const courseName = course.courseName || course.title;
            const teacher = course.teacher || course.instructor;
            const semester = course.semester;

            return (
              <Card
                key={course._id}
                className={`group hover:border-indigo-300 dark:hover:border-indigo-600 transition-all ${
                  !course.isActive ? 'bg-gray-50/60 dark:bg-gray-900/60 border-dashed border-gray-300 dark:border-gray-700 opacity-90' : ''
                }`}
              >
                <div className="flex flex-col h-full justify-between gap-4">
                  <div>
                    <div className="flex justify-between items-start mb-3 gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 px-3 py-1 rounded-full text-xs font-bold tracking-wide">
                          {courseCode}
                        </span>
                        {semester && (
                          <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                            <Calendar size={12} className="text-amber-600 dark:text-amber-400" />
                            <span>{semester}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {/* Toggle Active Button */}
                        <button
                          onClick={() => handleToggleActive(course)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            course.isActive
                              ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                              : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'
                          }`}
                          title={course.isActive ? 'Click to Deactivate Course' : 'Click to Activate Course'}
                        >
                          <Power size={15} />
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => openEditModal(course)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                          title="Edit course"
                        >
                          <Edit2 size={15} />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => openDeleteModal(course)}
                          className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                          title="Delete course"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {courseName}
                    </h3>

                    {teacher && (
                      <div className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 mb-2">
                        <GraduationCap size={16} className="text-gray-400 dark:text-gray-500 shrink-0" />
                        <span>{teacher}</span>
                      </div>
                    )}

                    {course.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1 mb-3">
                        {course.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold bg-gray-50/80 dark:bg-gray-900/60 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                    <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                      <ClipboardList size={15} className="text-indigo-500 shrink-0" />
                      <span>{course.tasksCount || 0} task{(course.tasksCount || 0) === 1 ? '' : 's'} attached</span>
                    </span>

                    <button
                      onClick={() => handleToggleActive(course)}
                      className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-extrabold tracking-wider transition-colors cursor-pointer ${
                        course.isActive
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900'
                          : 'bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-700'
                      }`}
                      title={course.isActive ? 'Deactivate course' : 'Activate course'}
                    >
                      {course.isActive ? 'Active' : 'Deactivated'}
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ─── ADD / EDIT COURSE MODAL ─────────────────────────────────────────── */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => !submitting && setIsFormModalOpen(false)}
        title={editingCourse ? 'Edit Academic Course' : 'Add New Academic Course'}
        size="md"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-500" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Course Code *
              </label>
              <input
                type="text"
                required
                value={formData.courseCode}
                onChange={(e) => setFormData({ ...formData, courseCode: e.target.value })}
                placeholder="e.g. CSE 205"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-900 dark:text-gray-100 uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Teacher
              </label>
              <input
                type="text"
                value={formData.teacher}
                onChange={(e) => setFormData({ ...formData, teacher: e.target.value })}
                placeholder="e.g. Dr. Ahmed"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Course Name *
            </label>
            <input
              type="text"
              required
              value={formData.courseName}
              onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
              placeholder="e.g. Data Structures & Algorithms"
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Semester
            </label>
            <input
              type="text"
              value={formData.semester}
              onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
              placeholder="e.g. Fall 2026 or 4th Semester"
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Course Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Course overview, syllabus objectives, or prerequisite details..."
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-gray-600 dark:bg-gray-800 focus:ring-indigo-500 cursor-pointer"
            />
            <label htmlFor="isActive" className="text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
              Course is active and visible to students
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button
              variant="secondary"
              type="button"
              disabled={submitting}
              onClick={() => setIsFormModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} role="admin">
              {submitting ? 'Saving...' : editingCourse ? 'Save Changes' : 'Add Course'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── DELETE COURSE MODALS (WITH ACADEMIC INTEGRITY PROTECTION) ─────────── */}
      {courseToDelete && courseToDelete.tasksCount > 0 ? (
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => !submitting && setIsDeleteModalOpen(false)}
          title="Manage / Delete Course"
          size="md"
        >
          <div className="p-1 space-y-4">
            <div className="p-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-750 rounded-xl">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Target Course:
              </span>
              <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {courseToDelete.courseCode || courseToDelete.code} — {courseToDelete.courseName || courseToDelete.title}
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 flex items-center gap-2">
                <span>Tasks linked: <strong className="text-indigo-600 dark:text-indigo-400">{courseToDelete.tasksCount || 0}</strong></span>
                <span>•</span>
                <span>Status: <strong className={courseToDelete.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500'}>
                  {courseToDelete.isActive ? 'Active' : 'Deactivated'}
                </strong></span>
              </p>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-3 text-amber-900 dark:text-amber-200 text-xs">
                <ShieldAlert size={22} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-900 dark:text-amber-200 text-sm">Deletion Blocked: Preserving Academic History</p>
                  <p className="text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
                    This course cannot be deleted because it is linked to{' '}
                    <strong>{courseToDelete.tasksCount} existing academic task(s)</strong> and student submissions.
                    Deleting it would break academic history.
                  </p>
                  <p className="text-amber-800 dark:text-amber-300 font-semibold mt-2">
                    Recommended action: Deactivate the course instead.
                  </p>
                  <p className="text-amber-700 dark:text-amber-400/90 mt-0.5">
                    Deactivating will hide this course from students while safely preserving all task history, questions, and personal progress records.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setIsDeleteModalOpen(false)}
                >
                  Close
                </Button>
                {courseToDelete.isActive && (
                  <Button
                    onClick={handleDeactivateFromModal}
                    disabled={submitting}
                    className="bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {submitting ? 'Deactivating...' : 'Deactivate Course Instead'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      ) : (
        <ConfirmDialog
          isOpen={isDeleteModalOpen && !!courseToDelete}
          onClose={() => !submitting && setIsDeleteModalOpen(false)}
          onConfirm={handleDeleteCourse}
          title="Delete Course"
          message={
            courseToDelete
              ? `Are you sure you want to permanently delete course "${courseToDelete.courseCode || courseToDelete.code}"? This course has 0 linked tasks. This action cannot be undone.`
              : 'Are you sure you want to permanently delete this course?'
          }
          confirmText="Delete Course"
          confirmVariant="danger"
          loading={submitting}
        />
      )}
    </PageContainer>
  );
}

export default AdminCourses;

