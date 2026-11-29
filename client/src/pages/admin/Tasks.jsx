import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { TableRowSkeleton, TaskCardSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Plus,
  Edit2,
  Trash2,
  Copy,
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Clock,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  FileText,
  HelpCircle,
  Layers,
  Sparkles,
  UserCheck,
  User,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  X,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  CheckCircle,
} from 'lucide-react';

const TASK_TYPES = [
  { value: 'assignment', label: 'Assignment', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  { value: 'homework', label: 'Homework', badge: 'bg-teal-100 text-teal-800 border-teal-200' },
  { value: 'lab_report', label: 'Lab Report', badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'ct', label: 'Class Test (CT)', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'exam', label: 'Exam', badge: 'bg-red-100 text-red-800 border-red-200' },
  { value: 'project', label: 'Project', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { value: 'presentation', label: 'Presentation', badge: 'bg-pink-100 text-pink-800 border-pink-200' },
  { value: 'other', label: 'Other', badge: 'bg-gray-100 text-gray-800 border-gray-200' },
];

const PRIORITIES = [
  { value: 'low', label: 'Low', color: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'medium', label: 'Medium', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'high', label: 'High', color: 'bg-red-50 text-red-700 border-red-200' },
];

const STATUSES = [
  { value: 'published', label: 'Published', badge: 'bg-emerald-100 text-emerald-800' },
  { value: 'draft', label: 'Draft', badge: 'bg-amber-100 text-amber-800' },
  { value: 'archived', label: 'Archived', badge: 'bg-gray-100 text-gray-700' },
];

const QUESTION_TYPES = [
  { value: 'text', label: 'Text Question', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  { value: 'multiple_choice', label: 'Multiple Choice (MCQ)', badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'short_answer', label: 'Short Answer', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { value: 'code', label: 'Code Snippet', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'file_upload', label: 'File Upload', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
];

function AdminTasks() {
  const { token, user } = useAuth();
  const toast = useToast();

  // State: Data
  const [tasks, setTasks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }

  // State: Filters, Search & Sorting
  const [search, setSearch] = useState('');
  const [filterCourse, setFilterCourse] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDeadline, setFilterDeadline] = useState('all');
  const [deadlineFrom, setDeadlineFrom] = useState('');
  const [deadlineTo, setDeadlineTo] = useState('');
  const [filterCreator, setFilterCreator] = useState('all');
  const [creators, setCreators] = useState([]);
  const [sortBy, setSortBy] = useState('deadline');
  const [sortOrder, setSortOrder] = useState('asc');

  // State: Server-side Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalPages: 1,
    totalTasks: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

  // State: Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isQuestionsModalOpen, setIsQuestionsModalOpen] = useState(false);

  // State: Selected Task for Action
  const [editingTask, setEditingTask] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [taskForQuestions, setTaskForQuestions] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // State: Questions Manager
  const [taskQuestions, setTaskQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionsFeedback, setQuestionsFeedback] = useState(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionFormData, setQuestionFormData] = useState({
    title: '',
    description: '',
    marks: '',
    questionNumber: '',
    type: 'text',
  });
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState('');
  const [questionToDelete, setQuestionToDelete] = useState(null);
  const [deletingQuestion, setDeletingQuestion] = useState(false);
  const [reordering, setReordering] = useState(false);

  // Form State
  const initialFormState = {
    course: '',
    type: 'assignment',
    title: '',
    description: '',
    priority: 'medium',
    status: 'published',
    startDate: new Date().toISOString().slice(0, 16),
    deadline: '',
    location: '',
    questions: [],
    notifyStudents: false,
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');

  // ─── Fetch Courses, Creators & Tasks ─────────────────────────────────────────
  const fetchCourses = async () => {
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCourses(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load courses:', err);
    }
  };

  const fetchCreators = async () => {
    try {
      const res = await fetch('/api/tasks/creators', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCreators(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load creators:', err);
    }
  };

  const fetchTasks = async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.append('page', String(targetPage));
      params.append('limit', String(limit));
      if (search.trim()) params.append('search', search.trim());
      if (filterCourse !== 'all') params.append('course', filterCourse);
      if (filterType !== 'all') params.append('type', filterType);
      if (filterPriority !== 'all') params.append('priority', filterPriority);
      if (filterStatus !== 'all') params.append('status', filterStatus);
      if (filterDeadline !== 'all') params.append('deadlineFilter', filterDeadline);
      if (filterDeadline === 'custom') {
        if (deadlineFrom) params.append('deadlineFrom', deadlineFrom);
        if (deadlineTo) params.append('deadlineTo', deadlineTo);
      }
      if (filterCreator !== 'all') params.append('creator', filterCreator);
      params.append('sortBy', sortBy);
      params.append('order', sortOrder);

      const res = await fetch(`/api/tasks?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTasks(data.data || []);
        if (data.pagination) {
          setPagination(data.pagination);
        } else {
          setPagination({
            page: targetPage,
            limit,
            totalPages: 1,
            totalTasks: data.count || (data.data || []).length,
            hasNextPage: false,
            hasPrevPage: false,
          });
        }
      } else {
        setError(data.message || 'Failed to fetch tasks');
      }
    } catch (err) {
      setError('Network error while fetching tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchCourses();
      fetchCreators();
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchTasks(page);
    }
  }, [
    token,
    page,
    limit,
    filterCourse,
    filterType,
    filterPriority,
    filterStatus,
    filterDeadline,
    deadlineFrom,
    deadlineTo,
    filterCreator,
    sortBy,
    sortOrder,
  ]);

  // Handle live search debounce: reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      if (token) {
        setPage(1);
        fetchTasks(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Filter change helper: updates state and resets to page 1
  const handleFilterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearch('');
    setFilterCourse('all');
    setFilterType('all');
    setFilterPriority('all');
    setFilterStatus('all');
    setFilterDeadline('all');
    setDeadlineFrom('');
    setDeadlineTo('');
    setFilterCreator('all');
    setSortBy('deadline');
    setSortOrder('asc');
    setPage(1);
  };

  // Feedback timer
  useEffect(() => {
    if (feedback) {
      const t = setTimeout(() => setFeedback(null), 4000);
      return () => clearTimeout(t);
    }
  }, [feedback]);

  // ─── Course Resolution Helpers ──────────────────────────────────────────────
  const getCourse = (taskCourse) => {
    if (!taskCourse) return null;
    if (typeof taskCourse === 'object' && (taskCourse.courseCode || taskCourse.code)) return taskCourse;
    const courseId = typeof taskCourse === 'object' ? (taskCourse._id || taskCourse.id) : taskCourse;
    return (
      courses.find(
        (c) =>
          String(c._id) === String(courseId) ||
          (c.courseCode && c.courseCode === String(taskCourse)) ||
          c.code === String(taskCourse)
      ) || null
    );
  };

  const getCourseCode = (taskCourse) => {
    const c = getCourse(taskCourse);
    if (c?.courseCode || c?.code) return c.courseCode || c.code;
    if (typeof taskCourse === 'string' && !taskCourse.match(/^[0-9a-fA-F]{24}$/)) {
      return taskCourse;
    }
    return 'N/A';
  };

  const getCourseTitle = (taskCourse) => {
    const c = getCourse(taskCourse);
    return c?.courseName || c?.title || '';
  };

  // ─── Modal Openers ──────────────────────────────────────────────────────────
  const openCreateModal = () => {
    setEditingTask(null);
    setFormData({
      ...initialFormState,
      course: courses.length > 0 ? String(courses[0]._id) : '',
      startDate: new Date().toISOString().slice(0, 16),
      deadline: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 16),
      questions: [],
      notifyStudents: false,
    });
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    const resolvedCourseId =
      typeof task.course === 'object' && task.course !== null
        ? String(task.course._id || task.course.id || '')
        : String(task.course || '');

    const matched = courses.find(
      (c) => String(c._id) === resolvedCourseId || c.code === resolvedCourseId
    );
    const finalCourseId = matched ? String(matched._id) : resolvedCourseId;

    setFormData({
      course: finalCourseId,
      type: task.type || 'assignment',
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'medium',
      status: task.status || 'published',
      startDate: task.startDate ? new Date(task.startDate).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
      deadline: task.deadline ? new Date(task.deadline).toISOString().slice(0, 16) : '',
      location: task.location || '',
      questions: Array.isArray(task.questions)
        ? task.questions.map((q, idx) => ({
            questionNumber: q.questionNumber || idx + 1,
            title: q.title || '',
            description: q.description || '',
            marks: q.marks || 0,
          }))
        : [],
      notifyStudents: false,
    });
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openDeleteModal = (task) => {
    setTaskToDelete(task);
    setIsDeleteModalOpen(true);
  };

  const fetchTaskQuestions = async (taskId) => {
    setLoadingQuestions(true);
    try {
      const res = await fetch(`/api/questions/task/${taskId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTaskQuestions(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load questions:', err);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const openQuestionsModal = (task) => {
    setTaskForQuestions(task);
    setTaskQuestions(Array.isArray(task.questions) ? task.questions : []);
    setShowQuestionForm(false);
    setEditingQuestion(null);
    setQuestionError('');
    setQuestionsFeedback(null);
    setIsQuestionsModalOpen(true);
    fetchTaskQuestions(task._id);
  };

  const openAddQuestionForm = () => {
    setEditingQuestion(null);
    setQuestionFormData({
      title: '',
      description: '',
      marks: '',
      questionNumber: String(taskQuestions.length + 1),
      type: 'text',
    });
    setQuestionError('');
    setShowQuestionForm(true);
  };

  const openEditQuestionForm = (q) => {
    setEditingQuestion(q);
    setQuestionFormData({
      title: q.title || '',
      description: q.description || '',
      marks: q.marks !== null && q.marks !== undefined ? String(q.marks) : '',
      questionNumber: q.questionNumber !== null && q.questionNumber !== undefined ? String(q.questionNumber) : '',
      type: q.type || 'text',
    });
    setQuestionError('');
    setShowQuestionForm(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setQuestionError('');

    if (!questionFormData.title.trim()) {
      setQuestionError('Question prompt / title is required.');
      return;
    }

    setSavingQuestion(true);
    try {
      const isEditing = !!editingQuestion;
      const url = isEditing ? `/api/questions/${editingQuestion._id}` : '/api/questions';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = {
        title: questionFormData.title.trim(),
        description: questionFormData.description.trim(),
        marks: questionFormData.marks !== '' ? Number(questionFormData.marks) : null,
        questionNumber: questionFormData.questionNumber.trim() ? questionFormData.questionNumber.trim() : null,
        type: questionFormData.type,
      };

      if (!isEditing) {
        payload.task = taskForQuestions._id;
      }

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
        throw new Error(data.message || 'Failed to save question');
      }

      const successMsg = isEditing ? 'Question updated successfully!' : 'Question added successfully!';
      setQuestionsFeedback({
        type: 'success',
        message: successMsg,
      });
      toast.success(successMsg);
      setTimeout(() => setQuestionsFeedback(null), 3500);

      setShowQuestionForm(false);
      setEditingQuestion(null);
      await fetchTaskQuestions(taskForQuestions._id);
      fetchTasks();
    } catch (err) {
      setQuestionError(err.message || 'Failed to save question');
      toast.error(err.message || 'Failed to save question');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!questionToDelete) return;
    setDeletingQuestion(true);
    try {
      const res = await fetch(`/api/questions/${questionToDelete._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete question');
      }

      setQuestionsFeedback({
        type: 'success',
        message: 'Question deleted successfully.',
      });
      toast.success('Question deleted successfully.');
      setTimeout(() => setQuestionsFeedback(null), 3500);

      setQuestionToDelete(null);
      await fetchTaskQuestions(taskForQuestions._id);
      fetchTasks();
    } catch (err) {
      setQuestionsFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to delete question');
    } finally {
      setDeletingQuestion(false);
    }
  };

  const handleMoveQuestion = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= taskQuestions.length) return;

    const newQuestions = [...taskQuestions];
    const [moved] = newQuestions.splice(index, 1);
    newQuestions.splice(targetIndex, 0, moved);

    setTaskQuestions(newQuestions);
    setReordering(true);

    try {
      const orderedIds = newQuestions.map((q) => q._id);
      const res = await fetch(`/api/questions/task/${taskForQuestions._id}/reorder`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to reorder questions');
      }
      fetchTasks();
    } catch (err) {
      console.error('Reordering failed:', err);
      fetchTaskQuestions(taskForQuestions._id);
    } finally {
      setReordering(false);
    }
  };

  // ─── Questions In Form Handlers ─────────────────────────────────────────────
  const addQuestionToForm = () => {
    setFormData((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          questionNumber: prev.questions.length + 1,
          title: '',
          description: '',
          marks: 5,
        },
      ],
    }));
  };

  const updateQuestionInForm = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.questions];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, questions: updated };
    });
  };

  const removeQuestionFromForm = (index) => {
    setFormData((prev) => {
      const filtered = prev.questions.filter((_, i) => i !== index);
      // Renumber
      const renumbered = filtered.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
      return { ...prev, questions: renumbered };
    });
  };

  // ─── Form Submission (Create / Update) ──────────────────────────────────────
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.title.trim()) {
      setFormError('Task title is required.');
      return;
    }
    if (!formData.course) {
      setFormError('Please select a course.');
      return;
    }
    if (!formData.deadline) {
      setFormError('Please specify a valid deadline.');
      return;
    }

    setSubmitting(true);
    try {
      const url = editingTask ? `/api/tasks/${editingTask._id}` : '/api/tasks';
      const method = editingTask ? 'PUT' : 'POST';

      const payload = {
        title: formData.title.trim(),
        type: formData.type,
        course: formData.course,
        description: formData.description.trim(),
        priority: formData.priority,
        status: formData.status,
        startDate: formData.startDate ? new Date(formData.startDate).toISOString() : new Date().toISOString(),
        deadline: new Date(formData.deadline).toISOString(),
        location: formData.location.trim(),
        questions: formData.questions.filter((q) => q.title.trim()),
        notifyStudents: Boolean(formData.notifyStudents),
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
        throw new Error(data.message || 'Failed to save task.');
      }

      const successMsg = editingTask
        ? `Task "${data.data.title}" updated successfully!`
        : `Task "${data.data.title}" created successfully!`;
      setFeedback({
        type: 'success',
        message: successMsg,
      });
      toast.success(successMsg);

      if (editingTask) {
        setTasks((prev) => prev.map((t) => (t._id === data.data._id ? data.data : t)));
      } else {
        // Clear filters so the newly created task is immediately displayed
        setSearch('');
        setFilterCourse('all');
        setFilterType('all');
        setFilterPriority('all');
        setFilterStatus('all');
        setTasks((prev) => [data.data, ...prev]);
      }

      setIsFormModalOpen(false);
      fetchTasks();
      fetchCourses();
    } catch (err) {
      const errMsg = err.message || 'Operation failed. Please verify task parameters.';
      setFormError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Delete Handler ─────────────────────────────────────────────────────────
  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${taskToDelete._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete task');
      }

      const successMsg = `Task "${taskToDelete.title}" and associated questions deleted successfully.`;
      setFeedback({
        type: 'success',
        message: successMsg,
      });
      toast.success(successMsg);
      setIsDeleteModalOpen(false);
      setTaskToDelete(null);
      fetchTasks();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to delete task');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Duplicate Handler ──────────────────────────────────────────────────────
  const handleDuplicateTask = async (task) => {
    try {
      const res = await fetch(`/api/tasks/${task._id}/duplicate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to duplicate task');
      }

      const successMsg = `Cloned "${task.title}" as draft!`;
      setFeedback({
        type: 'success',
        message: successMsg,
      });
      toast.success(successMsg);
      fetchTasks();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      toast.error(err.message || 'Failed to duplicate task');
    }
  };

  // ─── Calculations / Stats ───────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = pagination?.totalTasks !== undefined ? pagination.totalTasks : tasks.length;
    const published = tasks.filter((t) => t.status === 'published').length;
    const drafts = tasks.filter((t) => t.status === 'draft').length;
    const highPriority = tasks.filter((t) => t.priority === 'high').length;
    return { total, published, drafts, highPriority };
  }, [tasks, pagination]);

  const formatDeadline = (isoString) => {
    if (!isoString) return 'No deadline';
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const getPriorityStyle = (priority) => {
    const p = PRIORITIES.find((item) => item.value === priority);
    return p ? p.color : 'bg-gray-50 text-gray-700 border-gray-200';
  };

  const getTypeStyle = (type) => {
    const t = TASK_TYPES.find((item) => item.value === type);
    return t ? t.badge : 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getTypeLabel = (type) => {
    const t = TASK_TYPES.find((item) => item.value === type);
    return t ? t.label : type;
  };

  return (
    <PageContainer
      title="Manage Academic Tasks"
      subtitle="Create, publish, edit, duplicate, and monitor official academic tasks and questions."
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/admin/ai-assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-sm font-semibold hover:bg-purple-100 transition-colors shadow-xs"
          >
            <Sparkles size={16} />
            AI Document Drafter
          </Link>
          <Button onClick={openCreateModal} className="gap-2 shadow-lg shadow-indigo-500/20" role="admin">
            <Plus size={18} /> Create Task
          </Button>
        </div>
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

      {/* No Courses Warning Banner */}
      {!loading && courses.length === 0 && (
        <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-3">
            <AlertCircle size={22} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <p className="font-bold text-sm">No Academic Courses Available</p>
              <p className="text-xs text-amber-700 dark:text-amber-400/90">
                You must add at least one course before creating official academic tasks.
              </p>
            </div>
          </div>
          <Link
            to="/admin/courses"
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors shrink-0 shadow-sm"
          >
            Go to Manage Courses →
          </Link>
        </div>
      )}

      {/* Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white dark:bg-gray-850 p-4 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-sm flex flex-col">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Total Tasks</span>
          <span className="text-2xl font-black text-gray-900 dark:text-gray-100">{stats.total}</span>
        </div>
        <div className="bg-white dark:bg-gray-850 p-4 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-sm flex flex-col">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">Published</span>
          <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{stats.published}</span>
        </div>
        <div className="bg-white dark:bg-gray-850 p-4 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-sm flex flex-col">
          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1">Drafts</span>
          <span className="text-2xl font-black text-amber-700 dark:text-amber-400">{stats.drafts}</span>
        </div>
        <div className="bg-white dark:bg-gray-850 p-4 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-sm flex flex-col">
          <span className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mb-1">High Priority</span>
          <span className="text-2xl font-black text-red-700 dark:text-red-400">{stats.highPriority}</span>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3.5">
          {/* Top Row: Full-width Search Bar */}
          <div className="relative flex items-center">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPage(1);
                  fetchTasks(1);
                }
              }}
              placeholder="Search all tasks by title, course, type, description, location, or question..."
              className="w-full pl-10 pr-24 py-2.5 bg-gray-50/90 dark:bg-gray-900 hover:bg-gray-100/70 dark:hover:bg-gray-800/80 focus:bg-white dark:focus:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200/60 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  fetchTasks(1);
                }}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs hidden sm:flex items-center gap-1"
                title="Search tasks"
              >
                Search
              </button>
            </div>
          </div>

          {/* Bottom Row: Filters Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-1 text-xs font-bold text-gray-400 uppercase tracking-wider mr-1">
              <Filter size={13} className="text-indigo-500" />
              <span>Filter:</span>
            </div>

            {/* Course Filter */}
            <select
              value={filterCourse}
              onChange={handleFilterChange(setFilterCourse)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterCourse !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={String(c._id)}>
                  {c.courseCode || c.code} — {c.courseName || c.title}{c.semester ? ` (${c.semester})` : ''}
                </option>
              ))}
            </select>

            {/* Type Filter */}
            <select
              value={filterType}
              onChange={handleFilterChange(setFilterType)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterType !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Types</option>
              {TASK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            {/* Deadline Filter */}
            <select
              value={filterDeadline}
              onChange={handleFilterChange(setFilterDeadline)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterDeadline !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Deadlines</option>
              <option value="today">Due Today</option>
              <option value="less_than_3_days">⚡ Urgent (&lt; 3 Days)</option>
              <option value="this_week">📅 Due This Week</option>
              <option value="next_7_days">Next 7 Days</option>
              <option value="next_30_days">Next 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="overdue">Overdue</option>
              <option value="custom">Custom Date Range...</option>
            </select>

            {/* Creator Filter */}
            <select
              value={filterCreator}
              onChange={handleFilterChange(setFilterCreator)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterCreator !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Creators</option>
              {creators.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name || c.email} ({c.role === 'super_admin' ? 'Super Admin' : 'Admin'})
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={filterStatus}
              onChange={handleFilterChange(setFilterStatus)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterStatus !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            {/* Priority Filter */}
            <select
              value={filterPriority}
              onChange={handleFilterChange(setFilterPriority)}
              className={`px-3 py-1.5 border rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer transition-colors ${
                filterPriority !== 'all'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-300 font-bold'
                  : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100/70 dark:hover:bg-gray-800'
              }`}
            >
              <option value="all">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>

            {/* Sort Order Selector */}
            <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1">
              <ArrowUpDown size={13} className="text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-none cursor-pointer"
              >
                <option value="deadline">Deadline</option>
                <option value="createdAt">Created Date</option>
                <option value="priority">Priority</option>
                <option value="title">Title</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                  setPage(1);
                }}
                className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase rounded bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                title="Toggle sort direction"
              >
                {sortOrder}
              </button>
            </div>

            {/* Reset Button */}
            {(filterCourse !== 'all' ||
              filterType !== 'all' ||
              filterPriority !== 'all' ||
              filterStatus !== 'all' ||
              filterDeadline !== 'all' ||
              deadlineFrom ||
              deadlineTo ||
              filterCreator !== 'all' ||
              search) && (
              <button
                onClick={handleClearFilters}
                className="px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={12} /> Clear Filters
              </button>
            )}
          </div>

          {/* Custom Date Range Picker when filterDeadline === 'custom' */}
          {filterDeadline === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 dark:border-gray-800 text-xs">
              <span className="font-semibold text-gray-600 dark:text-gray-400 flex items-center gap-1">
                <Calendar size={13} className="text-indigo-500" /> Deadline Range:
              </span>
              <label className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                <span>From:</span>
                <input
                  type="date"
                  value={deadlineFrom}
                  onChange={(e) => {
                    setDeadlineFrom(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </label>
              <label className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                <span>To:</span>
                <input
                  type="date"
                  value={deadlineTo}
                  onChange={(e) => {
                    setDeadlineTo(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-medium text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </label>
              {(deadlineFrom || deadlineTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDeadlineFrom('');
                    setDeadlineTo('');
                    setPage(1);
                  }}
                  className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 underline cursor-pointer"
                >
                  Clear dates
                </button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Tasks Table */}
      <Card className="!p-0 overflow-hidden shadow-sm">
        {loading ? (
          <>
            <div className="block md:hidden p-3 space-y-3">
              <TaskCardSkeleton />
              <TaskCardSkeleton />
              <TaskCardSkeleton />
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-750">
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Task Title</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Course</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Priority</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Deadline</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created By</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  <TableRowSkeleton rows={5} cols={8} />
                </tbody>
              </table>
            </div>
          </>
        ) : error ? (
          <ErrorState error={error} onRetry={() => fetchTasks(page)} />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No Academic Tasks Found"
            description={
              search || filterCourse !== 'all' || filterType !== 'all' || filterPriority !== 'all' || filterStatus !== 'all'
                ? 'Try adjusting your filters or search keywords.'
                : 'Get started by creating the first official task for your students.'
            }
            action={
              <Button onClick={openCreateModal} size="sm" role="admin">
                <Plus size={16} /> Create Task
              </Button>
            }
          />
        ) : (
          <>
            {/* Mobile Card List View (Phones & small screens) */}
            <div className="block md:hidden divide-y divide-gray-100 dark:divide-gray-800 p-3 space-y-3">
              {tasks.map((task) => (
                <div key={task._id} className="bg-white dark:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-750 p-3.5 shadow-2xs space-y-2.5">
                  {/* Top Bar: Course, Type, Status & Priority */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide">
                      {getCourseCode(task.course)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getTypeStyle(task.type)}`}>
                        {getTypeLabel(task.type)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide border ${getPriorityStyle(task.priority)}`}>
                        {task.priority}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                          task.status === 'published'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            : task.status === 'draft'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                  </div>

                  {/* Task Title & Description */}
                  <div>
                    <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm leading-snug">
                      {task.title}
                    </h4>
                    {task.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1 leading-relaxed">
                        {task.description}
                      </p>
                    )}
                  </div>

                  {/* Deadline & Created By Info */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Clock size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
                      <span>{formatDeadline(task.deadline)}</span>
                    </div>
                    <div className="flex items-center gap-1 text-gray-600 dark:text-gray-300 font-semibold" title={task.createdBy?.email}>
                      <UserCheck size={13} className="text-indigo-500 shrink-0" />
                      <span>{task.createdBy?.name || 'Admin'}</span>
                    </div>
                  </div>

                  {/* Questions link (if any) & Mobile Actions Toolbar */}
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800 gap-2">
                    {task.questions && task.questions.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => openQuestionsModal(task)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 cursor-pointer"
                      >
                        <ListChecks size={14} />
                        <span>{task.questions.length} Question{task.questions.length > 1 ? 's' : ''}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-gray-400 dark:text-gray-500 font-medium">No questions</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openQuestionsModal(task)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors border border-gray-200 dark:border-gray-700"
                        title="Manage Questions"
                      >
                        <HelpCircle size={15} />
                      </button>
                      <button
                        onClick={() => handleDuplicateTask(task)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 rounded-lg transition-colors border border-gray-200 dark:border-gray-700"
                        title="Duplicate Task"
                      >
                        <Copy size={15} />
                      </button>
                      <button
                        onClick={() => openEditModal(task)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors border border-gray-200 dark:border-gray-700"
                        title="Edit Task"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => openDeleteModal(task)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors border border-gray-200 dark:border-gray-700"
                        title="Delete Task"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-750">
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Task Title</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Course</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Priority</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Deadline</th>
                    <th className="px-4 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created By</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {tasks.map((task) => (
                    <tr key={task._id} className="hover:bg-gray-50/60 dark:hover:bg-gray-850/60 transition-colors group">
                      {/* Title & Questions badge */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-gray-900 dark:text-gray-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {task.title}
                          </span>
                          {task.description && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5">
                              {task.description}
                            </span>
                          )}
                          {task.questions && task.questions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openQuestionsModal(task)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 mt-1 cursor-pointer w-fit"
                            >
                              <ListChecks size={13} />
                              <span>{task.questions.length} Question{task.questions.length > 1 ? 's' : ''}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Course */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col">
                          <span className="bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-md text-xs font-bold tracking-wide w-fit">
                            {getCourseCode(task.course)}
                          </span>
                          {getCourseTitle(task.course) && (
                            <span className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5" title={getCourseTitle(task.course)}>
                              {getCourseTitle(task.course)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Task Type */}
                      <td className="px-4 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getTypeStyle(task.type)}`}>
                          {getTypeLabel(task.type)}
                        </span>
                      </td>

                      {/* Priority */}
                      <td className="px-4 py-4">
                        <span className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wide border ${getPriorityStyle(task.priority)}`}>
                          {task.priority}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide ${
                            task.status === 'published'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                              : task.status === 'draft'
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                          }`}
                        >
                          {task.status}
                        </span>
                      </td>

                      {/* Deadline */}
                      <td className="px-5 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300">
                        <div className="flex items-center gap-1.5">
                          <Clock size={14} className="text-gray-400 dark:text-gray-500 shrink-0" />
                          <span>{formatDeadline(task.deadline)}</span>
                        </div>
                      </td>

                      {/* Created By Admin */}
                      <td className="px-4 py-4 text-xs text-gray-500 dark:text-gray-400 font-medium">
                        <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300" title={task.createdBy?.email}>
                          <UserCheck size={14} className="text-indigo-500 shrink-0" />
                          <span className="font-semibold">{task.createdBy?.name || 'Admin'}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          {/* View Questions Button */}
                          <button
                            onClick={() => openQuestionsModal(task)}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors cursor-pointer"
                            title="View Questions"
                          >
                            <HelpCircle size={16} />
                          </button>

                          {/* Duplicate Button */}
                          <button
                            onClick={() => handleDuplicateTask(task)}
                            className="p-1.5 text-gray-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Duplicate Task"
                          >
                            <Copy size={16} />
                          </button>

                          {/* Edit Button */}
                          <button
                            onClick={() => openEditModal(task)}
                            className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Task"
                          >
                            <Edit2 size={16} />
                          </button>

                          {/* Delete Button */}
                          <button
                            onClick={() => openDeleteModal(task)}
                            className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Task"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Server-Side Pagination Bar */}
        {!loading && (tasks.length > 0 || pagination.totalTasks > 0) && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 sm:px-6 py-3 sm:py-4 bg-gray-50 dark:bg-gray-900/60 border-t border-gray-100 dark:border-gray-800 gap-3 text-xs text-gray-600 dark:text-gray-400">
            <div className="flex flex-wrap items-center gap-2.5">
              <span>
                Showing{' '}
                <span className="font-bold text-gray-900 dark:text-gray-100">
                  {pagination.totalTasks === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
                </span>{' '}
                to{' '}
                <span className="font-bold text-gray-900 dark:text-gray-100">
                  {Math.min(pagination.page * pagination.limit, pagination.totalTasks)}
                </span>{' '}
                of{' '}
                <span className="font-bold text-gray-900 dark:text-gray-100">{pagination.totalTasks}</span> tasks
              </span>
              <span className="text-gray-300 dark:text-gray-600">|</span>
              <label className="flex items-center gap-1.5 font-medium">
                <span>Per page:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-medium text-gray-500 dark:text-gray-400">
                Page <span className="font-bold text-gray-800 dark:text-gray-200">{pagination.page}</span> of{' '}
                <span className="font-bold text-gray-800 dark:text-gray-200">{Math.max(1, pagination.totalPages)}</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* ─── CREATE / EDIT MODAL ─────────────────────────────────────────────── */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => !submitting && setIsFormModalOpen(false)}
        title={editingTask ? 'Edit Academic Task' : 'Create New Academic Task'}
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-700 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-500" />
              <span>{formError}</span>
            </div>
          )}

          {/* Row 1: Course & Task Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Course *
              </label>
              <select
                required
                value={String(formData.course || '')}
                onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="" disabled>
                  {courses.length === 0 ? 'No courses available (Add a course first)' : 'Select Course'}
                </option>
                {courses.map((c) => (
                  <option key={c._id} value={String(c._id)}>
                    {c.courseCode || c.code} — {c.courseName || c.title}{c.semester ? ` (${c.semester})` : ''}{!c.isActive ? ' [Inactive]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Task Type *
              </label>
              <select
                required
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {TASK_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Title */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Assignment 4: Binary Search Trees"
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {/* Row 3: Description */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Description & Instructions
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide detailed submission instructions, tools, or references..."
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {/* Row 4: Priority, Status, Location */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Publish Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Location / Portal
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g. Moodle / Room 402"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Row 5: Start / Created Date & Deadline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Start / Created Date
              </label>
              <input
                type="datetime-local"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Deadline Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Row 5b: Official Announcement Notification Toggle */}
          <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 rounded-xl">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.notifyStudents}
                onChange={(e) => setFormData({ ...formData, notifyStudents: e.target.checked })}
                className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-gray-300 dark:border-gray-600 dark:bg-gray-800 focus:ring-indigo-500 cursor-pointer"
              />
              <div className="text-xs">
                <span className="font-bold text-indigo-950 dark:text-indigo-200 block">
                  {editingTask ? 'Notify students of this deadline change / update' : 'Broadcast new task announcement to students'}
                </span>
                <span className="text-gray-600 dark:text-gray-400 font-medium">
                  {editingTask
                    ? 'Generates an official "Deadline changed" announcement in students’ notification feed.'
                    : 'Publishes an official "New assignment" announcement directly to student accounts.'}
                </span>
              </div>
            </label>
          </div>

          {/* Row 6: Questions Section */}
          <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ListChecks size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  Questions ({formData.questions.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={addQuestionToForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus size={14} /> Add Question
              </button>
            </div>

            {formData.questions.length === 0 ? (
              <div className="p-4 bg-gray-50 dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl text-center text-xs text-gray-500 dark:text-gray-400">
                No questions added to this task yet. Click "+ Add Question" above to include specific problems or prompts.
              </div>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {formData.questions.map((q, idx) => (
                  <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-750 rounded-xl relative group">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950 px-2 py-0.5 rounded">
                        Q#{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeQuestionFromForm(idx)}
                        className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                        title="Remove question"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-2">
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          required
                          value={q.title}
                          onChange={(e) => updateQuestionInForm(idx, 'title', e.target.value)}
                          placeholder="Question Title / Prompt *"
                          className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          min="0"
                          value={q.marks}
                          onChange={(e) => updateQuestionInForm(idx, 'marks', Number(e.target.value))}
                          placeholder="Marks"
                          className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={q.description}
                      onChange={(e) => updateQuestionInForm(idx, 'description', e.target.value)}
                      placeholder="Optional notes or sub-instructions..."
                      className="w-full px-3 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-600 dark:text-gray-300 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Actions */}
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
              {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── DELETE CONFIRMATION MODAL ──────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={isDeleteModalOpen}
        onClose={() => !submitting && setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteTask}
        title="Confirm Task Deletion"
        message={
          taskToDelete
            ? `Permanently delete official task "${taskToDelete.title}"? This action cannot be undone and will remove it from all student feeds along with all associated questions.`
            : 'Are you sure you want to permanently delete this task?'
        }
        confirmText="Delete Task"
        confirmVariant="danger"
        loading={submitting}
      />

      {/* ─── QUESTIONS MANAGER MODAL ───────────────────────────────────────── */}
      <Modal
        isOpen={isQuestionsModalOpen}
        onClose={() => {
          if (!savingQuestion && !deletingQuestion) {
            setIsQuestionsModalOpen(false);
            setShowQuestionForm(false);
            setEditingQuestion(null);
          }
        }}
        title={taskForQuestions ? `Manage Questions: ${taskForQuestions.title}` : 'Task Questions'}
        size="lg"
      >
        <div className="space-y-4 p-1">
          {taskForQuestions && (
            <>
              {/* Header Info & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                  <span>
                    Course: <strong className="text-indigo-700">{getCourseCode(taskForQuestions.course)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Total Questions: <strong className="text-gray-900">{taskQuestions.length}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Total Marks:{' '}
                    <strong className="text-indigo-700">
                      {taskQuestions.reduce((acc, q) => acc + (typeof q.marks === 'number' ? q.marks : 0), 0)}
                    </strong>
                  </span>
                </div>

                {!showQuestionForm && (
                  <Button
                    onClick={openAddQuestionForm}
                    size="sm"
                    role="admin"
                    className="gap-1.5 shadow-sm text-xs shrink-0"
                  >
                    <Plus size={15} /> Add Question
                  </Button>
                )}
              </div>

              {/* Feedback Alert within Modal */}
              {questionsFeedback && (
                <div
                  className={`p-3 rounded-xl flex items-center justify-between text-xs font-semibold ${
                    questionsFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {questionsFeedback.type === 'success' ? (
                      <CheckCircle size={15} className="text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle size={15} className="text-red-600 shrink-0" />
                    )}
                    <span>{questionsFeedback.message}</span>
                  </div>
                  <button onClick={() => setQuestionsFeedback(null)} className="text-gray-400 hover:text-gray-600">✕</button>
                </div>
              )}

              {/* Add / Edit Question Form Panel */}
              {showQuestionForm && (
                <form
                  onSubmit={handleSaveQuestion}
                  className="p-4 bg-indigo-50/50 dark:bg-gray-900 border border-indigo-200 dark:border-indigo-900/60 rounded-2xl space-y-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={14} className="text-indigo-600 dark:text-indigo-400" />
                      {editingQuestion ? 'Edit Question' : 'Add New Question'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuestionForm(false);
                        setEditingQuestion(null);
                      }}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  {questionError && (
                    <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center gap-2 rounded-xl">
                      <AlertCircle size={14} className="shrink-0 text-red-500" />
                      <span>{questionError}</span>
                    </div>
                  )}

                  {/* Title / Prompt */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Question Prompt / Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={questionFormData.title}
                      onChange={(e) => setQuestionFormData({ ...questionFormData, title: e.target.value })}
                      placeholder="e.g. Implement a Binary Search Tree deletion algorithm..."
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  {/* Description / Instructions */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Description / Supplementary Details (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={questionFormData.description}
                      onChange={(e) => setQuestionFormData({ ...questionFormData, description: e.target.value })}
                      placeholder="Provide additional instructions, constraints, or hints..."
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                    />
                  </div>

                  {/* Row: Question Number, Marks, Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Question Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={questionFormData.questionNumber}
                        onChange={(e) => setQuestionFormData({ ...questionFormData, questionNumber: e.target.value })}
                        placeholder="e.g. 1, 1(a), or blank"
                        className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Marks (Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={questionFormData.marks}
                        onChange={(e) => setQuestionFormData({ ...questionFormData, marks: e.target.value })}
                        placeholder="e.g. 5, 10, or blank"
                        className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Question Type
                      </label>
                      <select
                        value={questionFormData.type}
                        onChange={(e) => setQuestionFormData({ ...questionFormData, type: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={savingQuestion}
                      onClick={() => {
                        setShowQuestionForm(false);
                        setEditingQuestion(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" role="admin" disabled={savingQuestion}>
                      {savingQuestion ? 'Saving...' : editingQuestion ? 'Update Question' : 'Save Question'}
                    </Button>
                  </div>
                </form>
              )}

              {/* Questions List */}
              {loadingQuestions ? (
                <div className="p-8 text-center text-xs font-semibold text-gray-400">
                  <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading questions from Atlas...
                </div>
              ) : taskQuestions.length === 0 ? (
                <div className="p-8 text-center text-gray-400 dark:text-gray-500 text-xs bg-gray-50/50 dark:bg-gray-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-750">
                  <HelpCircle size={28} className="mx-auto mb-2 opacity-50 text-indigo-400" />
                  <p className="font-bold text-gray-700 dark:text-gray-200 mb-1">No questions attached to this task</p>
                  <p className="text-gray-500 dark:text-gray-400 mb-3">Add questions to structure assignments, lab reports, or exam sheets.</p>
                  {!showQuestionForm && (
                    <Button onClick={openAddQuestionForm} size="sm" role="admin">
                      <Plus size={14} /> Add First Question
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {taskQuestions.map((q, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === taskQuestions.length - 1;
                    const typeMeta = QUESTION_TYPES.find((t) => t.value === q.type) || QUESTION_TYPES[0];

                    return (
                      <div
                        key={q._id || idx}
                        className="p-3.5 bg-gray-50 dark:bg-gray-900 hover:bg-white dark:hover:bg-gray-850 border border-gray-200 dark:border-gray-750 hover:border-indigo-200 dark:hover:border-indigo-800 rounded-xl transition-all shadow-2xs group"
                      >
                        <div className="flex items-start justify-between gap-3">
                          {/* Reorder Buttons & Badge */}
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            {/* Reorder Arrows */}
                            <div className="flex flex-col gap-0.5 shrink-0 pt-0.5">
                              <button
                                type="button"
                                disabled={isFirst || reordering}
                                onClick={() => handleMoveQuestion(idx, 'up')}
                                className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                                title="Move question up"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={isLast || reordering}
                                onClick={() => handleMoveQuestion(idx, 'down')}
                                className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                                title="Move question down"
                              >
                                <ArrowDown size={13} />
                              </button>
                            </div>

                            {/* Question Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                {q.questionNumber ? (
                                  <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold">
                                    Q{q.questionNumber}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-[11px] font-bold">
                                    #{idx + 1}
                                  </span>
                                )}

                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${typeMeta.badge}`}>
                                  {typeMeta.label}
                                </span>

                                {typeof q.marks === 'number' && q.marks !== null ? (
                                  <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold rounded-md">
                                    {q.marks} Marks
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 text-[10px] font-semibold rounded-md">
                                    Ungraded
                                  </span>
                                )}
                              </div>

                              <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100 break-words leading-snug">
                                {q.title}
                              </h4>

                              {q.description && (
                                <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed whitespace-pre-wrap">
                                  {q.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            <button
                              type="button"
                              onClick={() => openEditQuestionForm(q)}
                              className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Edit question"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuestionToDelete(q)}
                              className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete question"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Tip: Use the <strong className="text-gray-700 dark:text-gray-200">↑ / ↓</strong> arrows to reorder questions for students.
                </span>
                <Button variant="secondary" onClick={() => setIsQuestionsModalOpen(false)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* ─── CONFIRM DELETE QUESTION SUB-MODAL ─────────────────────────────── */}
      <ConfirmDialog
        isOpen={!!questionToDelete}
        onClose={() => !deletingQuestion && setQuestionToDelete(null)}
        onConfirm={handleDeleteQuestion}
        title="Delete Question"
        message={
          questionToDelete
            ? `Permanently delete question "${questionToDelete.title}"? This action cannot be undone and will permanently remove it from MongoDB Atlas.`
            : 'Are you sure you want to delete this question?'
        }
        confirmText="Delete Question"
        confirmVariant="danger"
        loading={deletingQuestion}
      />
    </PageContainer>
  );
}

export default AdminTasks;
