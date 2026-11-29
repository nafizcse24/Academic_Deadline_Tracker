import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import {
  Sparkles,
  Upload,
  FileText,
  Image as ImageIcon,
  CheckCircle,
  Clock,
  AlertTriangle,
  Trash2,
  Edit3,
  Plus,
  BookOpen,
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Eye,
  FileCheck,
  Check,
  X,
  HelpCircle,
  MessageSquare,
  Zap,
  Compass,
  Target,
} from 'lucide-react';
import AcademicChat from '../../components/ai/AcademicChat';

const SAMPLE_ASSIGNMENT = `Course: CSE 401 - Machine Learning & Neural Networks
Assignment 2: Deep Learning Models & Convolutional Networks
Due Date: 2026-11-20 23:59:00
Priority: High

Instructions: Implement models in PyTorch or NumPy. Show all derivation steps.

Question 1: Convolution Operations & Pooling [15 marks]
Explain the difference between valid and same padding. Compute the output dimensions for a 32x32x3 input convolved with a 5x5 kernel with stride 2 and padding 1.

Question 2: Backpropagation in Recurrent Cells [20 marks]
Derive the gradient update formula for hidden state h_t across time steps. Explain vanishing gradients and how LSTM cells alleviate the issue.

Question 3: Practical Implementation Project [25 marks]
Train a CNN model on Fashion-MNIST dataset. Report validation accuracy, confusion matrix, and training curves.`;

const SAMPLE_LAB = `Course: EEE 201 - Electrical Circuits & Digital Electronics
Lab Report 4: Operational Amplifiers & Active Filter Design
Due Date: 2026-11-18 17:00:00
Priority: Medium
Lab Room: Electronics Lab 304

Question 1: Inverting & Non-Inverting Op-Amp Analysis [10 marks]
Derive the closed-loop voltage gain for both configurations using virtual ground concepts.

Question 2: Active Low-Pass Filter Frequency Response [15 marks]
Plot magnitude response from 10Hz to 100kHz. Calculate cutoff frequency (-3dB point).

Question 3: Laboratory Observations & Error Discussion [15 marks]
Compare theoretical calculations with oscilloscope measurements. Discuss sources of component tolerance errors.`;

function AIAssistant() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Active Main Tab
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    if (['extractor', 'queue', 'breakdown', 'qa'].includes(tabParam)) {
      return tabParam;
    }
    return 'extractor';
  });

  // Courses state for assignment matching
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');

  // Input states for extractor
  const [inputMode, setInputMode] = useState('text'); // 'text' | 'file'
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileBase64, setFileBase64] = useState(null);
  const [fileMimeType, setFileMimeType] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);

  // Active Draft in Review Panel
  const [activeDraft, setActiveDraft] = useState(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [notifyStudents, setNotifyStudents] = useState(true);

  // Drafts Queue states
  const [drafts, setDrafts] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueFilter, setQueueFilter] = useState('all');

  // Breakdown helper states
  const [existingTasks, setExistingTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [breakdownStrategy, setBreakdownStrategy] = useState('balanced');
  const [breakdownResult, setBreakdownResult] = useState(null);
  const [isBreakingDown, setIsBreakingDown] = useState(false);

  // Discard Confirmation Modal
  const [isDiscardModalOpen, setIsDiscardModalOpen] = useState(false);
  const [draftToDiscard, setDraftToDiscard] = useState(null);

  const fileInputRef = useRef(null);

  // 1. Fetch available courses
  const fetchCourses = useCallback(async () => {
    try {
      const res = await fetch('/api/courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setCourses(data.data || []);
      }
    } catch (_) {}
  }, [token]);

  // 2. Fetch existing drafts
  const fetchDrafts = useCallback(async () => {
    setQueueLoading(true);
    try {
      const res = await fetch('/api/ai/drafts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setDrafts(data.data || []);
      }
    } catch (_) {
      showToast('Error loading drafts queue', 'error');
    } finally {
      setQueueLoading(false);
    }
  }, [token, showToast]);

  // 3. Fetch existing tasks for breakdown helper
  const fetchExistingTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks?limit=50', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setExistingTasks(data.data || []);
      }
    } catch (_) {}
  }, [token]);

  useEffect(() => {
    fetchCourses();
    fetchDrafts();
    fetchExistingTasks();
  }, [fetchCourses, fetchDrafts, fetchExistingTasks]);

  // Handle File Selection (PDF, Image, Text)
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      showToast('File size must be under 8MB', 'error');
      return;
    }

    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        setFileBase64(result);
        setFileMimeType(file.type || 'application/pdf');
      }
    };
    reader.readAsDataURL(file);
  };

  // Trigger AI Extraction
  const handleExtractAI = async () => {
    if (inputMode === 'text' && !rawText.trim()) {
      showToast('Please paste assignment text to extract', 'warning');
      return;
    }
    if (inputMode === 'file' && !selectedFile) {
      showToast('Please select a document or image file', 'warning');
      return;
    }

    setIsExtracting(true);
    try {
      const payload = {
        text: rawText.trim(),
        fileBase64: inputMode === 'file' ? fileBase64 : null,
        mimeType: inputMode === 'file' ? fileMimeType : null,
        fileName: selectedFile ? selectedFile.name : '',
        courseId: selectedCourseId || null,
        autoSaveDraft: true,
      };

      const res = await fetch('/api/ai/parse-document', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.data) {
        showToast('Document extracted & saved to Drafts queue! Review below.', 'success');
        setActiveDraft(data.data);
        fetchDrafts();
      } else {
        showToast(data.message || 'AI extraction failed', 'error');
      }
    } catch (err) {
      showToast('Extraction failed: ' + err.message, 'error');
    } finally {
      setIsExtracting(false);
    }
  };

  // Save changes made in Draft Review Panel
  const handleSaveDraftChanges = async () => {
    if (!activeDraft?._id) return;
    setIsSavingDraft(true);
    try {
      const res = await fetch(`/api/ai/drafts/${activeDraft._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: activeDraft.extractedData.title,
          type: activeDraft.extractedData.type,
          course: activeDraft.extractedData.course?._id || activeDraft.extractedData.course,
          deadline: activeDraft.extractedData.deadline,
          priority: activeDraft.extractedData.priority,
          description: activeDraft.extractedData.description,
          location: activeDraft.extractedData.location,
          questions: activeDraft.extractedData.questions,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Draft updates saved successfully', 'success');
        setActiveDraft(data.data);
        fetchDrafts();
      } else {
        showToast(data.message || 'Error saving draft updates', 'error');
      }
    } catch (err) {
      showToast('Failed to save draft: ' + err.message, 'error');
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Critical Workflow: Approve & Publish as Official AcademicTask
  const handleApproveDraft = async () => {
    if (!activeDraft?._id) return;

    const courseId = activeDraft.extractedData.course?._id || activeDraft.extractedData.course;
    if (!courseId) {
      showToast('Please assign an official Course before publishing', 'warning');
      return;
    }

    if (!activeDraft.extractedData.title?.trim()) {
      showToast('Task title is required', 'warning');
      return;
    }

    if (!activeDraft.extractedData.deadline) {
      showToast('Please set a valid deadline date and time', 'warning');
      return;
    }

    setIsApproving(true);
    try {
      const res = await fetch(`/api/ai/drafts/${activeDraft._id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          course: courseId,
          title: activeDraft.extractedData.title,
          type: activeDraft.extractedData.type,
          deadline: activeDraft.extractedData.deadline,
          priority: activeDraft.extractedData.priority,
          description: activeDraft.extractedData.description,
          location: activeDraft.extractedData.location,
          questions: activeDraft.extractedData.questions,
          notifyStudents,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast('🎉 Official Academic Task approved & published to students!', 'success');
        setActiveDraft(null);
        fetchDrafts();
        // Option to navigate to tasks list
        navigate('/admin/tasks');
      } else {
        showToast(data.message || 'Approval failed', 'error');
      }
    } catch (err) {
      showToast('Error approving draft: ' + err.message, 'error');
    } finally {
      setIsApproving(false);
    }
  };

  // Discard draft
  const handleConfirmDiscard = async () => {
    if (!draftToDiscard?._id) return;
    try {
      const res = await fetch(`/api/ai/drafts/${draftToDiscard._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        showToast('Task draft discarded', 'info');
        if (activeDraft?._id === draftToDiscard._id) {
          setActiveDraft(null);
        }
        fetchDrafts();
      }
    } catch (_) {
      showToast('Failed to discard draft', 'error');
    } finally {
      setIsDiscardModalOpen(false);
      setDraftToDiscard(null);
    }
  };

  // Generate breakdown for an existing task
  const handleGenerateBreakdown = async (overrideStrategy) => {
    if (!selectedTaskId) {
      showToast('Please select a task to breakdown', 'warning');
      return;
    }

    const strat = overrideStrategy || breakdownStrategy;
    setIsBreakingDown(true);
    try {
      const res = await fetch('/api/ai/breakdown-task', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ taskId: selectedTaskId, strategy: strat }),
      });
      const data = await res.json();
      if (data.success) {
        setBreakdownResult(data.data);
      } else {
        showToast(data.message || 'Error generating breakdown', 'error');
      }
    } catch (err) {
      showToast('Breakdown failed: ' + err.message, 'error');
    } finally {
      setIsBreakingDown(false);
    }
  };

  // Question editing helpers
  const handleAddQuestion = () => {
    if (!activeDraft) return;
    const currentQuestions = activeDraft.extractedData.questions || [];
    const nextNumber = currentQuestions.length + 1;
    const newQ = {
      questionNumber: nextNumber,
      title: `Question ${nextNumber}`,
      description: '',
      totalMarks: 10,
    };
    setActiveDraft({
      ...activeDraft,
      extractedData: {
        ...activeDraft.extractedData,
        questions: [...currentQuestions, newQ],
      },
    });
  };

  const handleUpdateQuestion = (index, field, value) => {
    if (!activeDraft) return;
    const updated = [...activeDraft.extractedData.questions];
    updated[index] = { ...updated[index], [field]: value };
    setActiveDraft({
      ...activeDraft,
      extractedData: {
        ...activeDraft.extractedData,
        questions: updated,
      },
    });
  };

  const handleRemoveQuestion = (index) => {
    if (!activeDraft) return;
    const updated = activeDraft.extractedData.questions.filter((_, i) => i !== index);
    setActiveDraft({
      ...activeDraft,
      extractedData: {
        ...activeDraft.extractedData,
        questions: updated,
      },
    });
  };

  const filteredDrafts = drafts.filter((d) => {
    if (queueFilter === 'all') return true;
    return d.status === queueFilter;
  });

  const pendingCount = drafts.filter((d) => d.status === 'pending_review').length;

  return (
    <PageContainer
      title="AI Academic Task Drafter"
      subtitle="Extract assignments and syllabus sheets into structured drafts for review and approval"
    >
      {/* Zero-Trust Security Protocol Notice Banner */}
      <div className="mb-6 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200 shadow-sm flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
        <div>
          <span className="font-semibold">Security Enforcement:</span> AI models can suggest
          structured task data (title, deadline, questions, type), but cannot directly publish official tasks.
          Every extraction enters the <strong>Draft Queue</strong> for administrator review and manual approval before students can see it.
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-3 mb-6">
        <button
          onClick={() => setActiveTab('extractor')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'extractor'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Sparkles size={16} />
          Document & Question Extractor
        </button>

        <button
          onClick={() => setActiveTab('queue')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'queue'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Clock size={16} />
          Drafts Review Queue
          {pendingCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-amber-500 text-white rounded-full">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('breakdown')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'breakdown'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Layers size={16} />
          Task Breakdown & Time Estimates
        </button>

        <button
          onClick={() => setActiveTab('qa')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'qa'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <MessageSquare size={16} />
          Academic & Rubric Assistant
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: DOCUMENT EXTRACTOR & REVIEW PANEL                            */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'extractor' && (
        <div className="space-y-6">
          {/* Input Source Selector Card */}
          <Card className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  Extract Assignment Document
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Upload an assignment PDF, image of a question paper, or paste syllabus text.
                </p>
              </div>

              {/* Mode switch */}
              <div className="inline-flex rounded-lg border border-gray-200 dark:border-gray-700 p-1 bg-gray-50 dark:bg-gray-900 self-start">
                <button
                  type="button"
                  onClick={() => setInputMode('text')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    inputMode === 'text'
                      ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}
                >
                  Paste Text / Prompt
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('file')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    inputMode === 'file'
                      ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}
                >
                  Upload PDF / Image
                </button>
              </div>
            </div>

            {/* Course pre-selection */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Assign to Course (Optional - AI will auto-detect if left blank)
              </label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full md:w-96 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Auto-detect course from document text</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.courseCode || c.code} - {c.courseName || c.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Mode A: Text Input */}
            {inputMode === 'text' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-gray-500 font-medium">Quick Templates:</span>
                  <button
                    type="button"
                    onClick={() => setRawText(SAMPLE_ASSIGNMENT)}
                    className="px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 transition-colors"
                  >
                    Sample Machine Learning Assignment
                  </button>
                  <button
                    type="button"
                    onClick={() => setRawText(SAMPLE_LAB)}
                    className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors"
                  >
                    Sample Circuits Lab Sheet
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste the assignment description, exam paper text, or task instructions here..."
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-3 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            )}

            {/* Mode B: File Upload */}
            {inputMode === 'file' && (
              <div className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl p-8 text-center cursor-pointer bg-gray-50 dark:bg-gray-900/50 transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.md"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-full">
                      <Upload size={24} />
                    </div>
                    <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      {selectedFile ? selectedFile.name : 'Click to select or drop assignment file'}
                    </div>
                    <p className="text-xs text-gray-500">
                      Supports PDF documents, question sheet photos (PNG/JPG), and text files up to 8MB
                    </p>
                  </div>
                </div>

                {selectedFile && (
                  <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs">
                    <div className="flex items-center gap-2">
                      {selectedFile.type?.includes('image') ? (
                        <ImageIcon size={16} className="text-purple-500" />
                      ) : (
                        <FileText size={16} className="text-blue-500" />
                      )}
                      <span className="font-medium text-gray-800 dark:text-gray-200">{selectedFile.name}</span>
                      <span className="text-gray-400">({Math.round(selectedFile.size / 1024)} KB)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setFileBase64(null);
                      }}
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Extract Trigger Button */}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={isExtracting}
                onClick={handleExtractAI}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-all shadow-sm disabled:opacity-50"
              >
                {isExtracting ? (
                  <>
                    <RefreshCw className="animate-spin" size={16} />
                    Extracting Task & Questions...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Extract Task & Questions with AI
                  </>
                )}
              </button>
            </div>
          </Card>

          {/* DRAFT REVIEW & APPROVAL PANEL */}
          {activeDraft && activeDraft.extractedData && (
            <Card className="p-6 border-2 border-blue-500/30 dark:border-blue-400/30 shadow-lg">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                      Draft Under Review
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                      Confidence: {Math.round((activeDraft.extractedData.confidenceScore || 0.85) * 100)}%
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                    Review AI-Generated Task Draft
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Source: {activeDraft.sourceName || 'Uploaded Document'}
                  </p>
                </div>

                {/* Status message */}
                <div className="text-xs text-gray-500 dark:text-gray-400 md:text-right">
                  Draft ID: <code className="font-mono text-gray-700 dark:text-gray-300">{activeDraft._id}</code>
                </div>
              </div>

              {/* Editable Fields Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Task Title *
                  </label>
                  <input
                    type="text"
                    value={activeDraft.extractedData.title || ''}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: { ...activeDraft.extractedData, title: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Task Type
                  </label>
                  <select
                    value={activeDraft.extractedData.type || 'assignment'}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: { ...activeDraft.extractedData, type: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="assignment">Assignment</option>
                    <option value="homework">Homework</option>
                    <option value="lab_report">Lab Report</option>
                    <option value="ct">Class Test (CT)</option>
                    <option value="exam">Semester Exam</option>
                    <option value="project">Project</option>
                    <option value="presentation">Presentation</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Official Course *
                  </label>
                  <select
                    value={activeDraft.extractedData.course?._id || activeDraft.extractedData.course || ''}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: { ...activeDraft.extractedData, course: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Select Course --</option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.courseCode || c.code} - {c.courseName || c.title}
                      </option>
                    ))}
                  </select>
                  {activeDraft.extractedData.courseSuggestion?.code && (
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1">
                      Detected: {activeDraft.extractedData.courseSuggestion.code}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Deadline Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={
                      activeDraft.extractedData.deadline
                        ? new Date(new Date(activeDraft.extractedData.deadline).getTime() - new Date().getTimezoneOffset() * 60000)
                            .toISOString()
                            .slice(0, 16)
                        : ''
                    }
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: {
                          ...activeDraft.extractedData,
                          deadline: e.target.value ? new Date(e.target.value).toISOString() : null,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={activeDraft.extractedData.priority || 'medium'}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: { ...activeDraft.extractedData, priority: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Description & Instructions
                  </label>
                  <textarea
                    rows={6}
                    value={activeDraft.extractedData.description || ''}
                    onChange={(e) =>
                      setActiveDraft({
                        ...activeDraft,
                        extractedData: { ...activeDraft.extractedData, description: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 p-3 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-xs leading-relaxed"
                  />
                </div>
              </div>

              {/* Questions Section */}
              <div className="mb-6 border-t border-gray-200 dark:border-gray-800 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="text-base font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                      <HelpCircle size={18} className="text-blue-500" />
                      Extracted Questions ({(activeDraft.extractedData.questions || []).length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Total Points:{' '}
                      <span className="font-semibold text-gray-700 dark:text-gray-300">
                        {(activeDraft.extractedData.questions || []).reduce(
                          (acc, q) => acc + (Number(q.totalMarks) || 0),
                          0
                        )}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-medium hover:bg-blue-100 transition-colors"
                  >
                    <Plus size={14} />
                    Add Question
                  </button>
                </div>

                <div className="space-y-3">
                  {(activeDraft.extractedData.questions || []).map((q, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/60 flex flex-col md:flex-row gap-3 items-start"
                    >
                      <div className="flex items-center gap-2 w-full md:w-32 flex-shrink-0">
                        <span className="font-bold text-xs text-gray-500">Q{idx + 1}:</span>
                        <input
                          type="number"
                          value={q.totalMarks ?? 10}
                          onChange={(e) => handleUpdateQuestion(idx, 'totalMarks', Number(e.target.value))}
                          placeholder="Marks"
                          className="w-20 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-xs text-center"
                        />
                        <span className="text-[11px] text-gray-400">pts</span>
                      </div>

                      <div className="flex-1 w-full space-y-2">
                        <input
                          type="text"
                          value={q.title || ''}
                          onChange={(e) => handleUpdateQuestion(idx, 'title', e.target.value)}
                          placeholder="Question Title or Prompt"
                          className="w-full rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 py-1 text-xs font-medium text-gray-900 dark:text-gray-100"
                        />
                        <textarea
                          rows={2}
                          value={q.description || ''}
                          onChange={(e) => handleUpdateQuestion(idx, 'description', e.target.value)}
                          placeholder="Detailed instructions or sub-questions..."
                          className="w-full rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 p-2 text-xs text-gray-700 dark:text-gray-300"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(idx)}
                        className="text-gray-400 hover:text-rose-500 p-1 rounded transition-colors self-start"
                        title="Delete Question"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-gray-200 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="notifyStudentsCheck"
                    checked={notifyStudents}
                    onChange={(e) => setNotifyStudents(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="notifyStudentsCheck" className="text-xs text-gray-600 dark:text-gray-400 select-none cursor-pointer">
                    Create official announcement notification for students
                  </label>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftToDiscard(activeDraft);
                      setIsDiscardModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    Discard Draft
                  </button>

                  <button
                    type="button"
                    disabled={isSavingDraft}
                    onClick={handleSaveDraftChanges}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 transition-colors"
                  >
                    {isSavingDraft ? 'Saving...' : 'Save Draft Updates'}
                  </button>

                  <button
                    type="button"
                    disabled={isApproving}
                    onClick={handleApproveDraft}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md transition-all disabled:opacity-50"
                  >
                    {isApproving ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Publishing Official Task...
                      </>
                    ) : (
                      <>
                        <CheckCircle size={15} />
                        Approve & Publish Official Task
                      </>
                    )}
                  </button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: DRAFTS QUEUE                                                 */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'queue' && (
        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-500" />
                AI Task Drafts Queue
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Tasks extracted by AI that are pending your review and official publication.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={queueFilter}
                onChange={(e) => setQueueFilter(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-xs text-gray-700 dark:text-gray-300"
              >
                <option value="all">All Drafts</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved & Published</option>
              </select>

              <button
                type="button"
                onClick={fetchDrafts}
                className="p-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
                title="Refresh Queue"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {queueLoading ? (
            <div className="p-8 text-center text-xs text-gray-500">Loading drafts queue...</div>
          ) : filteredDrafts.length === 0 ? (
            <EmptyState
              icon={<Clock size={36} />}
              title="No Drafts in Queue"
              description="No task drafts match the selected filter. Use the Extractor tab to parse a new document."
            />
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-800">
              {filteredDrafts.map((draft) => (
                <div
                  key={draft._id}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/50 dark:hover:bg-gray-900/30 rounded-lg px-3 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          draft.status === 'approved'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-300'
                        }`}
                      >
                        {draft.status === 'approved' ? 'Approved & Published' : 'Pending Review'}
                      </span>
                      <span className="text-xs uppercase font-bold text-blue-600 dark:text-blue-400">
                        {draft.extractedData?.type}
                      </span>
                      {draft.extractedData?.course?.courseCode && (
                        <span className="text-xs text-gray-500">
                          • {draft.extractedData.course.courseCode}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {draft.extractedData?.title}
                    </h4>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                      <span>Source: {draft.sourceName}</span>
                      <span>Questions: {(draft.extractedData?.questions || []).length}</span>
                      {draft.extractedData?.deadline && (
                        <span>
                          Deadline: {new Date(draft.extractedData.deadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start md:self-auto">
                    {draft.status === 'pending_review' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDraft(draft);
                          setActiveTab('extractor');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
                      >
                        <Edit3 size={13} />
                        Review & Approve
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                        <Check size={14} /> Official Task Active
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDraftToDiscard(draft);
                        setIsDiscardModalOpen(true);
                      }}
                      className="p-1.5 text-gray-400 hover:text-rose-500 rounded transition-colors"
                      title="Discard Draft"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: TASK BREAKDOWN HELPER                                        */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'breakdown' && (
        <Card className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-500" />
              Task Breakdown & Time Estimates
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Select an official task to generate a phased study plan with time estimates and difficulty assessment.
            </p>
          </div>

          {/* Strategy Selection */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Select Pacing Strategy:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('balanced');
                  if (selectedTaskId) handleGenerateBreakdown('balanced');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'balanced'
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 ring-2 ring-indigo-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Compass size={14} className="text-indigo-600 dark:text-indigo-400" />
                  ⚖️ Balanced
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Evenly spaced milestones for steady, balanced progress.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('sprint');
                  if (selectedTaskId) handleGenerateBreakdown('sprint');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'sprint'
                    ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100 ring-2 ring-amber-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Zap size={14} className="text-amber-600 dark:text-amber-400" />
                  ⚡ High-Yield Sprint
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Urgent deadlines; front-loads highest marks & experiments.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBreakdownStrategy('deep_focus');
                  if (selectedTaskId) handleGenerateBreakdown('deep_focus');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  breakdownStrategy === 'deep_focus'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-900 dark:text-purple-100 ring-2 ring-purple-500/20'
                    : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Target size={14} className="text-purple-600 dark:text-purple-400" />
                  🧠 Deep-Focus Mastery
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  In-depth step-by-step breakdown with revision and deep study.
                </p>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            >
              <option value="">-- Choose an Academic Task --</option>
              {existingTasks.map((t) => (
                <option key={t._id} value={t._id}>
                  [{t.course?.courseCode || 'Task'}] {t.title} ({t.type})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isBreakingDown || !selectedTaskId}
              onClick={() => handleGenerateBreakdown()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all disabled:opacity-50"
            >
              {isBreakingDown ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  Generating Breakdown...
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  Generate AI Breakdown
                </>
              )}
            </button>
          </div>

          {breakdownResult && (
            <div className="space-y-6 border-t border-gray-200 dark:border-gray-800 pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-indigo-50/50 dark:bg-indigo-950/20">
                  <span className="text-xs text-gray-500 font-medium">Total Estimated Time:</span>
                  <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                    {breakdownResult.totalEstimatedHours || 5} Hours
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-purple-50/50 dark:bg-purple-950/20">
                  <span className="text-xs text-gray-500 font-medium">Estimated Difficulty:</span>
                  <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                    {breakdownResult.difficulty || 'Medium'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-amber-50/50 dark:bg-amber-950/20">
                  <span className="text-xs text-gray-500 font-medium">Pacing Strategy:</span>
                  <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-1 capitalize">
                    {breakdownResult.pacingStrategy === 'sprint'
                      ? '⚡ High-Yield Sprint'
                      : breakdownResult.pacingStrategy === 'deep_focus'
                      ? '🧠 Deep Focus'
                      : '⚖️ Balanced'}
                  </div>
                </div>
              </div>

              {/* Steps Timeline */}
              <div>
                <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-3">
                  Recommended Execution Phases:
                </h4>
                <div className="space-y-3">
                  {(breakdownResult.steps || []).map((step, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 flex items-start gap-4"
                    >
                      <div className="flex h-7 w-7 rounded-full bg-blue-600 text-white items-center justify-center font-bold text-xs flex-shrink-0">
                        {step.step || i + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                            {step.title}
                          </h5>
                          <span className="text-xs font-medium text-gray-500">
                            ~{step.estimatedHours} hrs
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Key Tips */}
              {breakdownResult.keyTips && (
                <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 text-xs">
                  <span className="font-bold text-blue-900 dark:text-blue-300 block mb-2">
                    💡 AI Instructor Tips:
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-blue-800 dark:text-blue-300">
                    {breakdownResult.keyTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 4: ACADEMIC & RUBRIC ASSISTANT CHAT                            */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === 'qa' && (
        <Card className="p-4 md:p-6">
          <AcademicChat
            role="admin"
            user={user}
            token={token}
            title="Admin Academic & Rubric Assistant"
            subtitle="Consult AI for assignment rubrics, test questions, workload balance, or curriculum design"
            contextData={{
              role: 'admin',
              coursesCount: courses.length,
              draftsCount: drafts.length,
            }}
          />
        </Card>
      )}

      {/* Discard Confirmation Modal */}
      <Modal
        isOpen={isDiscardModalOpen}
        onClose={() => setIsDiscardModalOpen(false)}
        title="Discard Task Draft"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Are you sure you want to discard the draft{' '}
            <strong>"{draftToDiscard?.extractedData?.title || 'Untitled Draft'}"</strong>? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsDiscardModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDiscard}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Discard Draft
            </button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}

export default AIAssistant;
