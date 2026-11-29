import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Send,
  RefreshCw,
  Sparkles,
  BookOpen,
  Copy,
  Check,
  RotateCcw,
  User,
  Bot,
  Lightbulb,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

/**
 * Lightweight, robust Markdown Formatter for chat responses
 */
function FormattedMessage({ text }) {
  if (!text) return null;

  // Split into paragraphs / code blocks
  const lines = text.split('\n');
  const elements = [];
  let inCodeBlock = false;
  let codeBuffer = [];
  let keyCounter = 0;

  const parseInline = (str) => {
    // Bold: **text**
    const parts = str.split(/(\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-gray-900 dark:text-gray-100">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={idx} className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-pink-600 dark:text-pink-400 font-mono text-xs">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('$') && part.endsWith('$')) {
        return (
          <span key={idx} className="font-mono text-blue-600 dark:text-blue-400 px-1 font-semibold">
            {part.slice(1, -1)}
          </span>
        );
      }
      return part;
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code block toggle
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        // Close code block
        elements.push(
          <pre
            key={keyCounter++}
            className="p-3 my-2 rounded-lg bg-gray-900 text-gray-100 font-mono text-xs overflow-x-auto border border-gray-800"
          >
            <code>{codeBuffer.join('\n')}</code>
          </pre>
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    // Heading 3
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={keyCounter++} className="text-sm font-bold text-gray-900 dark:text-gray-100 mt-3 mb-1.5 flex items-center gap-1.5">
          {parseInline(line.replace('### ', ''))}
        </h4>
      );
      continue;
    }

    // Heading 4
    if (line.startsWith('#### ')) {
      elements.push(
        <h5 key={keyCounter++} className="text-xs font-bold text-gray-800 dark:text-gray-200 mt-2 mb-1">
          {parseInline(line.replace('#### ', ''))}
        </h5>
      );
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      elements.push(
        <blockquote
          key={keyCounter++}
          className="my-1.5 pl-3 border-l-2 border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 py-1 text-xs text-blue-900 dark:text-blue-200 rounded-r"
        >
          {parseInline(line.replace('> ', ''))}
        </blockquote>
      );
      continue;
    }

    // Unordered List item
    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      elements.push(
        <li key={keyCounter++} className="ml-4 list-disc text-xs leading-relaxed my-0.5">
          {parseInline(line.trim().slice(2))}
        </li>
      );
      continue;
    }

    // Numbered List item
    const numberedMatch = line.trim().match(/^(\d+)\.\s+(.*)/);
    if (numberedMatch) {
      elements.push(
        <div key={keyCounter++} className="flex items-start gap-2 text-xs leading-relaxed my-0.5 ml-1">
          <span className="font-semibold text-blue-600 dark:text-blue-400 min-w-[1.2rem]">{numberedMatch[1]}.</span>
          <span className="flex-1">{parseInline(numberedMatch[2])}</span>
        </div>
      );
      continue;
    }

    // Empty line / spacing
    if (!line.trim()) {
      elements.push(<div key={keyCounter++} className="h-1.5" />);
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={keyCounter++} className="text-xs leading-relaxed my-1">
        {parseInline(line)}
      </p>
    );
  }

  // Flush any open code block
  if (inCodeBlock && codeBuffer.length > 0) {
    elements.push(
      <pre
        key={keyCounter++}
        className="p-3 my-2 rounded-lg bg-gray-900 text-gray-100 font-mono text-xs overflow-x-auto border border-gray-800"
      >
        <code>{codeBuffer.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-0.5 text-gray-800 dark:text-gray-200">{elements}</div>;
}

export default function AcademicChat({
  role = 'student',
  user = null,
  token = '',
  contextData = {},
  title = 'Academic Q&A Assistant',
  subtitle = 'Ask questions about course material, algorithms, formulas, or academic strategies',
}) {
  const { showToast } = useToast();
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const messagesEndRef = useRef(null);

  const defaultGreeting =
    role === 'admin'
      ? `Hello ${user?.name || 'Administrator'}! I am your Academic Assistant. I can help you formulate assignment rubrics, develop class test questions, balance course workload schedules, or structure syllabus milestones. What would you like assistance with?`
      : `Hello ${user?.name || 'Student'}! I'm your Academic Assistant. I can help you understand complex algorithms, derive formulas, plan study schedules for upcoming class tests, or break down assignment rubrics. What are you studying today?`;

  const [chatHistory, setChatHistory] = useState([
    {
      role: 'assistant',
      text: defaultGreeting,
      source: 'local_engine',
    },
  ]);

  const studentSuggestions = [
    { label: '⚡ QuickSort Algorithm', query: 'What is QuickSort and how does it work?' },
    { label: '🗺️ Dijkstra Algorithm', query: 'Can you explain Dijkstra shortest path algorithm?' },
    { label: '🔬 BJT Characteristics', query: 'Explain BJT operating regions and Common Emitter configuration' },
    { label: '⚡ Zener Diode & Regulators', query: 'How does a Zener diode work as a voltage regulator?' },
    { label: '🔄 Rectifier Circuits', query: 'Compare Half-Wave and Full-Wave bridge rectifiers' },
    { label: '🎯 3-Day Class Test Prep', query: 'How should I prepare for a class test in 3 days?' },
    { label: '📑 Lab Report Structure', query: 'How do I structure a university lab report properly?' },
    { label: '🎓 Lab Exam & Viva Prep', query: 'How should I prepare for a university engineering lab exam and viva?' },
    { label: '🔌 Op-Amp Configurations', query: 'Explain inverting and non-inverting operational amplifiers' },
  ];

  const adminSuggestions = [
    { label: '📝 Assignment Rubrics', query: 'What is a balanced grading rubric framework for university engineering assignments?' },
    { label: '🎯 Class Test Design', query: 'How to structure a 45-minute class test with balanced Bloom taxonomy question tiers?' },
    { label: '⚖️ Student Workload', query: 'Best practices for scheduling mid-term task deadlines to prevent student burnout?' },
    { label: '📑 Lab Assessment', query: 'How to evaluate laboratory observation accuracy and error analysis in lab reports?' },
  ];

  const suggestions = role === 'admin' ? adminSuggestions : studentSuggestions;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, chatLoading, scrollToBottom]);

  const handleSendMessage = async (customMsg = null) => {
    const messageToSend = typeof customMsg === 'string' ? customMsg : chatInput.trim();
    if (!messageToSend || chatLoading) return;

    // Previous history before adding the current message
    const previousHistory = chatHistory.slice(-6).map((m) => ({ role: m.role, text: m.text }));

    const newHistory = [...chatHistory, { role: 'user', text: messageToSend }];
    setChatHistory(newHistory);
    if (!customMsg) setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/academic-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: messageToSend,
          chatHistory: previousHistory,
          context: {
            role,
            userName: user?.name,
            ...contextData,
          },
        }),
      });

      const data = await res.json();
      if (data.success && data.data?.reply) {
        setChatHistory([
          ...newHistory,
          {
            role: 'assistant',
            text: data.data.reply,
            source: data.data.source || 'local_engine',
          },
        ]);
      } else {
        setChatHistory([
          ...newHistory,
          {
            role: 'assistant',
            text: data.message || 'Sorry, I encountered an issue processing your request. Please try again.',
            isError: true,
          },
        ]);
      }
    } catch (err) {
      setChatHistory([
        ...newHistory,
        {
          role: 'assistant',
          text: `Network error: ${err.message}. Please verify server connection and try again.`,
          isError: true,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    showToast('Copied response to clipboard', 'success');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleReset = () => {
    setChatHistory([
      {
        role: 'assistant',
        text: defaultGreeting,
        source: 'local_engine',
      },
    ]);
    showToast('Conversation reset', 'info');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-200 dark:border-gray-800">
        <div>
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            {title}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          title="Reset Conversation"
          className="px-2.5 py-1 text-xs rounded-lg border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center gap-1.5 transition-colors"
        >
          <RotateCcw size={12} />
          <span>Clear</span>
        </button>
      </div>

      {/* Suggested Topic Chips */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {suggestions.map((s, idx) => (
          <button
            key={idx}
            type="button"
            disabled={chatLoading}
            onClick={() => handleSendMessage(s.query)}
            className="px-2.5 py-1 text-xs rounded-full bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors disabled:opacity-50 text-left font-medium"
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Chat Messages Container */}
      <div className="flex-1 min-h-[350px] max-h-[520px] overflow-y-auto space-y-3.5 p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/70 mb-3.5">
        {chatHistory.map((msg, i) => (
          <div
            key={i}
            className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bot size={15} />
              </div>
            )}

            <div
              className={`max-w-[88%] md:max-w-[80%] rounded-2xl p-4 text-xs transition-all ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-xs shadow-xs'
                  : msg.isError
                  ? 'bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300 rounded-tl-xs shadow-xs'
                  : 'bg-white dark:bg-gray-800/90 border border-gray-200 dark:border-gray-700/80 text-gray-800 dark:text-gray-100 rounded-tl-xs shadow-xs'
              }`}
            >
              {msg.role === 'user' ? (
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
              ) : (
                <>
                  <FormattedMessage text={msg.text} />

                  {/* Message Footer with Source & Copy */}
                  {!msg.isError && (
                    <div className="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700/50 flex items-center justify-between text-[10px] text-gray-400">
                      <span className="inline-flex items-center gap-1 font-medium">
                        {msg.source === 'gemini' ? (
                          <span className="text-purple-600 dark:text-purple-400 flex items-center gap-0.5">
                            <Sparkles size={11} /> Gemini Live AI
                          </span>
                        ) : (
                          <span className="text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                            <BookOpen size={11} /> Academic Engine
                          </span>
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(msg.text, i)}
                        className="hover:text-gray-600 dark:hover:text-gray-200 flex items-center gap-1 transition-colors px-1 py-0.5 rounded"
                        title="Copy text"
                      >
                        {copiedIndex === i ? (
                          <>
                            <Check size={11} className="text-emerald-500" />
                            <span className="text-emerald-500">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {msg.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0">
                <User size={15} />
              </div>
            )}
          </div>
        ))}

        {chatLoading && (
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 animate-pulse">
              <Bot size={15} />
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl rounded-tl-xs p-3.5 shadow-xs flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <RefreshCw size={14} className="animate-spin text-blue-600 dark:text-blue-400" />
              <span>Analyzing academic inquiry...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask an academic question, request algorithm explanation, or study advice..."
          disabled={chatLoading}
          className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-xs md:text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={chatLoading || !chatInput.trim()}
          className="px-4 md:px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0 shadow-xs"
        >
          <Send size={14} />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
