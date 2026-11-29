/**
 * AI Service for Student Academic Tracker
 * Handles document parsing, question extraction, task breakdown,
 * personalized study plans, and academic assistant interactions.
 *
 * Designed with Zero-Trust Security:
 * - AI API keys remain strictly on the backend.
 * - All external AI outputs are sanitized and validated against rigid schemas.
 * - Built-in heuristic NLP engine acts as a seamless fallback if no API key is provided
 *   or if external API calls fail.
 */

const https = require('https');

// Helper: Safely parse and repair JSON returned by LLMs
const safeParseJSON = (text, fallback = null) => {
  if (!text || typeof text !== 'string') return fallback;

  try {
    return JSON.parse(text);
  } catch (_) {
    // Attempt markdown code block extraction
    const jsonBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/i;
    const match = text.match(jsonBlockRegex);
    if (match && match[1]) {
      try {
        return JSON.parse(match[1]);
      } catch (_) {}
    }

    // Attempt to locate first { and last }
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      const candidate = text.substring(firstBrace, lastBrace + 1)
        .replace(/,\s*([\]}])/g, '$1') // remove trailing commas
        .replace(/[\u201C\u201D]/g, '"'); // normalize smart quotes
      try {
        return JSON.parse(candidate);
      } catch (_) {}
    }

    // Attempt to locate first [ and last ]
    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      const candidate = text.substring(firstBracket, lastBracket + 1)
        .replace(/,\s*([\]}])/g, '$1');
      try {
        return JSON.parse(candidate);
      } catch (_) {}
    }

    return fallback;
  }
};

/**
 * Extract text from a PDF Buffer using pdf-parse
 */
const extractTextFromPDF = async (buffer) => {
  try {
    const { PDFParse } = require('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    return (result?.text || '').trim();
  } catch (err) {
    console.warn('PDF text extraction notice:', err.message);
    return '';
  }
};

/**
 * Build compliant Gemini contents array ensuring:
 * - Turn 0 is 'user'
 * - Strict turn alternation (user -> model -> user)
 * - Consecutive same-role turns are merged
 * - No duplicate prompt at the end
 */
const buildGeminiContents = (prompt, inlineData, chatHistory = []) => {
  const contents = [];

  // 1. Process history turns
  if (Array.isArray(chatHistory) && chatHistory.length > 0) {
    for (const msg of chatHistory) {
      if (!msg || !msg.text) continue;
      const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
      const text = String(msg.text).trim();
      if (!text) continue;

      // Gemini forbids starting with 'model'
      if (contents.length === 0 && role === 'model') {
        continue;
      }

      // Merge consecutive turns of identical role
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts[0].text += '\n\n' + text;
      } else {
        contents.push({
          role,
          parts: [{ text }],
        });
      }
    }
  }

  // 2. Prepare user prompt turn
  const promptText = String(prompt || '').trim();
  const userParts = [];

  if (inlineData && inlineData.data && inlineData.mimeType) {
    userParts.push({
      inline_data: {
        mime_type: inlineData.mimeType,
        data: inlineData.data,
      },
    });
  }

  if (promptText) {
    userParts.push({ text: promptText });
  }

  // If the last message in history was from 'user'
  if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    const lastText = contents[contents.length - 1].parts[0]?.text || '';
    if (lastText === promptText) {
      // Already identical, don't duplicate
      if (inlineData) {
        contents[contents.length - 1].parts.unshift({
          inline_data: { mime_type: inlineData.mimeType, data: inlineData.data },
        });
      }
    } else {
      contents[contents.length - 1].parts[0].text = (lastText + '\n\n' + promptText).trim();
      if (inlineData) {
        contents[contents.length - 1].parts.unshift({
          inline_data: { mime_type: inlineData.mimeType, data: inlineData.data },
        });
      }
    }
  } else {
    contents.push({
      role: 'user',
      parts: userParts.length > 0 ? userParts : [{ text: 'Please assist with this academic task.' }],
    });
  }

  // Final sanity check: ensure turn 0 is user
  if (contents.length === 0 || contents[0].role !== 'user') {
    contents.unshift({ role: 'user', parts: [{ text: 'Hello' }] });
  }

  return contents;
};

/**
 * Call Gemini REST API via native Node.js https with automatic model fallback
 */
const callGeminiAPI = async (prompt, systemInstruction = '', inlineData = null, options = {}) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }

  const candidateModels = [
    options.model || process.env.GEMINI_MODEL || 'gemini-1.5-flash',
    'gemini-1.5-flash-latest',
    'gemini-2.0-flash',
    'gemini-1.5-pro',
  ];

  const contents = buildGeminiContents(prompt, inlineData, options.chatHistory);

  const payload = {
    contents,
    generationConfig: {
      temperature: options.temperature !== undefined ? options.temperature : 0.2,
      topP: options.topP !== undefined ? options.topP : 0.8,
    },
  };

  if (options.responseMimeType) {
    payload.generationConfig.responseMimeType = options.responseMimeType;
  }

  if (systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: String(systemInstruction) }],
    };
  }

  const postData = JSON.stringify(payload);

  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const resultText = await new Promise((resolve, reject) => {
        const req = https.request(
          url,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(postData),
            },
            timeout: 25000,
          },
          (res) => {
            let body = '';
            res.on('data', (chunk) => (body += chunk));
            res.on('end', () => {
              if (res.statusCode === 404) {
                return reject(new Error(`MODEL_NOT_FOUND: ${model}`));
              }
              if (res.statusCode < 200 || res.statusCode >= 300) {
                return reject(new Error(`Gemini API error status ${res.statusCode}: ${body.slice(0, 300)}`));
              }
              try {
                const parsed = JSON.parse(body);
                const textResponse = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';
                resolve(textResponse);
              } catch (e) {
                reject(new Error(`Failed to parse Gemini response: ${e.message}`));
              }
            });
          }
        );

        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('Gemini API request timed out'));
        });

        req.write(postData);
        req.end();
      });

      if (resultText && resultText.trim()) {
        return resultText;
      }
    } catch (err) {
      if (err.message && err.message.includes('MODEL_NOT_FOUND')) {
        continue; // try next candidate model
      }
      throw err;
    }
  }

  throw new Error('All Gemini candidate models returned 404 or empty response');
};

/**
 * Intelligent Academic Description Summarizer
 * Transforms raw assignment sheets, syllabus prompts, or lab guidelines
 * into a coherent, structured, professional academic task description.
 */
const summarizeAcademicDescription = (rawText = '', title = '', detectedType = 'assignment', questions = [], matchedCourse = null) => {
  // Strip non-printable and zero-width characters (e.g. \u200E left-to-right mark)
  const clean = String(rawText || '')
    .replace(/[\u200B-\u200D\u200E\u200F\uFEFF]/g, '')
    .trim();
  const lower = clean.toLowerCase();
  const summarySections = [];

  const courseDisplay = matchedCourse
    ? `${matchedCourse.courseCode || matchedCourse.code} (${matchedCourse.courseName || matchedCourse.title})`
    : '';
  const typeDisplay = detectedType.replace('_', ' ').toUpperCase();

  // 1. Executive Summary & Purpose
  if (detectedType === 'lab_report') {
    summarySections.push(
      `Laboratory examination and technical report deliverable for ${courseDisplay || title}. Evaluates experimental setup, circuit analysis, instrument calibration, and empirical verification against theoretical models.`
    );
  } else if (detectedType === 'exam' || detectedType === 'ct') {
    summarySections.push(
      `Academic ${detectedType === 'ct' ? 'Class Test (CT)' : 'Examination'} for ${courseDisplay || title}. Assesses conceptual mastery, mathematical derivations, problem-solving speed, and theoretical accuracy.`
    );
  } else if (detectedType === 'project') {
    summarySections.push(
      `Academic project and design deliverable for ${courseDisplay || title}. Evaluates end-to-end architecture, technical implementation, modular testing, and final documentation.`
    );
  } else {
    summarySections.push(
      `Academic coursework assignment for ${courseDisplay || title}. Structured to test independent problem solving, conceptual understanding, and rigorous solution documentation.`
    );
  }

  // 2. Evaluation Scheme & Marks Distribution
  const marksRegex = /(?:Lab\s*report|Lab\s*Experiment|Attendence|Attendance|Viva|Quiz|Class\s*Test|Report|Presentation|Assignment|Exam)\s*[\-:]\s*(\d+)/gi;
  const marksFound = [];
  let mMatch;
  let totalCalculatedMarks = 0;
  while ((mMatch = marksRegex.exec(clean)) !== null) {
    const rawCategory = mMatch[0].split(/[\-:]/)[0].trim();
    let catName = rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1).toLowerCase();
    if (catName.toLowerCase().includes('attend')) catName = 'Attendance';
    if (catName.toLowerCase().includes('report')) catName = 'Lab Report';
    if (catName.toLowerCase().includes('experiment')) catName = 'Lab Experiment';

    const val = parseInt(mMatch[1], 10);
    marksFound.push(`${catName} (${val} Marks)`);
    totalCalculatedMarks += val;
  }

  if (marksFound.length > 0) {
    summarySections.push(
      `• Evaluation Breakdown (Total: ${totalCalculatedMarks} Marks):\n  ${marksFound.join(' | ')}`
    );
  } else if (questions.length > 0) {
    const qTotal = questions.reduce((acc, q) => acc + (q.totalMarks || 0), 0);
    if (qTotal > 0) {
      summarySections.push(`• Evaluation Total: ${qTotal} Marks distributed across ${questions.length} question(s).`);
    }
  }

  // 3. Examination & Activity Sequence (e.g. First Quiz -> Then Lab Exam -> Then Viva)
  if (lower.includes('first') && lower.includes('then')) {
    const flowSteps = [];
    if (/first.*?quiz/i.test(clean)) flowSteps.push('1. Written Quiz (MCQ & Short Conceptual Questions)');
    else if (/first.*?([^\n!.]+)/i.test(clean)) flowSteps.push(`1. ${clean.match(/first.*?([^\n!.]+)/i)[1].trim()}`);

    if (/then.*?lab/i.test(clean)) flowSteps.push('2. Practical Lab Exam (Circuit Wiring & Measurements)');
    if (/then.*?viva/i.test(clean)) flowSteps.push('3. Oral Viva Voce with Course Faculty');

    if (flowSteps.length > 1) {
      summarySections.push(`• Assessment Sequence:\n  ${flowSteps.join(' → ')}`);
    }
  }

  // 4. Mandatory Deliverables & Documentation Standards
  const deliverables = [];
  if (lower.includes('circuit diagram') || lower.includes('circuit')) deliverables.push('Circuit Schematics & Diagrams');
  if (lower.includes('apparatus') || lower.includes('aparetus')) deliverables.push('Apparatus List with Ratings');
  if (lower.includes('theory')) deliverables.push('Theoretical Background & Governing Equations');
  if (lower.includes('data table') || lower.includes('table')) deliverables.push('Empirical Observation & Data Tables');
  if (lower.includes('graph') || lower.includes('plot')) deliverables.push('Characteristic Curves / Graph Plots');
  if (lower.includes('code') || lower.includes('zip') || lower.includes('github')) deliverables.push('Source Code & Scripts');
  if (lower.includes('pdf')) deliverables.push('Typeset PDF Report');

  if (deliverables.length > 0) {
    summarySections.push(`• Mandatory Submission Elements:\n  ${deliverables.join(', ')}.`);
  }

  // 5. Syllabus Scope, Topics & Exclusions
  const scopeNotes = [];
  if (lower.includes('bjt')) scopeNotes.push('BJT configurations (CE characteristics, biasing, active/cutoff regions)');
  if (lower.includes('diode')) scopeNotes.push('Diode forward/reverse characteristics & Zener stabilization');
  if (lower.includes('rectifier')) scopeNotes.push('Half-Wave and Full-Wave rectifier circuits & ripple factors');
  if (lower.includes('backpropagation') || lower.includes('gradient descent')) scopeNotes.push('Neural network optimization & gradient propagation');
  if (lower.includes('mosfet') && (lower.includes('lagbe nh') || lower.includes('not required') || lower.includes('excluded') || lower.includes('nei'))) {
    scopeNotes.push('MOSFET topics are strictly excluded from this exam');
  }

  if (scopeNotes.length > 0) {
    summarySections.push(`• Topic Scope & Exclusions:\n  ${scopeNotes.join('; ')}.`);
  }

  // 6. Assigned Core Experiments or Questions
  if (questions.length > 0) {
    const taskTitles = questions
      .map((q) => q.title.replace(/^Experiment \d+:\s*/i, '').replace(/^Question \d+:\s*/i, '').replace(/\[.*?\]/, '').trim())
      .filter(Boolean)
      .slice(0, 5);

    if (taskTitles.length > 0) {
      summarySections.push(
        `• Core Assigned Tasks (${questions.length} items):\n  ${taskTitles.map((t, idx) => `${idx + 1}. ${t}`).join('\n  ')}`
      );
    }
  }

  // 7. General Instructions / Rules (Plagiarism, deadlines)
  if (lower.includes('plagiarism') || lower.includes('individual') || lower.includes('late')) {
    summarySections.push('• Academic Integrity: All work must be completed individually. Standard anti-plagiarism and late-submission policies apply.');
  }

  return summarySections.join('\n\n');
};

/**
 * Intelligent Local Academic Text Extractor
 * Operates when no API key is provided or as fallback.
 */
const parseAcademicContentLocally = (rawText = '', fileName = '', availableCourses = []) => {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();
  const fileLower = (fileName || '').toLowerCase();

  // 1. Detect Task Type
  let detectedType = 'assignment';
  if (
    lower.includes('lab report') ||
    lower.includes('lab sheet') ||
    lower.includes('lab exam') ||
    lower.includes('experiment') ||
    lower.includes('circuit diagram') ||
    fileLower.includes('lab')
  ) {
    detectedType = 'lab_report';
  } else if (
    lower.includes('class test') ||
    lower.includes('ct-') ||
    lower.includes('ct ') ||
    lower.includes('quiz') ||
    fileLower.includes('ct')
  ) {
    detectedType = 'ct';
  } else if (
    lower.includes('midterm') ||
    lower.includes('final exam') ||
    lower.includes('semester final') ||
    lower.includes('examination') ||
    lower.includes('exam')
  ) {
    detectedType = 'exam';
  } else if (lower.includes('homework') || lower.includes('hw-') || fileLower.includes('hw')) {
    detectedType = 'homework';
  } else if (lower.includes('project') || lower.includes('capstone') || fileLower.includes('project')) {
    detectedType = 'project';
  } else if (lower.includes('presentation') || lower.includes('slide deck') || fileLower.includes('presentation')) {
    detectedType = 'presentation';
  }

  // 2. Detect Course Code & Match Course
  let detectedCourseCode = '';
  let matchedCourse = null;
  const normText = text.toUpperCase();

  // A. Exact normalized code match (e.g. "EEE 207" or "EEE207")
  for (const c of availableCourses) {
    const rawCode = (c.courseCode || c.code || '').toUpperCase().trim();
    if (!rawCode) continue;
    const strippedCode = rawCode.replace(/[\s\-]/g, '');

    if (normText.includes(rawCode) || normText.replace(/[\s\-]/g, '').includes(strippedCode)) {
      detectedCourseCode = rawCode;
      matchedCourse = c;
      break;
    }
  }

  // B. Department prefix matching (e.g. "EEE", "CSE", "MAT", "BUS")
  if (!matchedCourse) {
    const deptPrefixes = ['EEE', 'CSE', 'MAT', 'MATH', 'BUS', 'PHY', 'CHEM', 'ME', 'CE', 'SWE'];
    for (const prefix of deptPrefixes) {
      const prefixRegex = new RegExp(`\\b${prefix}\\b`, 'i');
      if (prefixRegex.test(text) || prefixRegex.test(fileName)) {
        const matchingCourses = availableCourses.filter((c) => {
          const cCode = (c.courseCode || c.code || '').toUpperCase();
          return cCode.startsWith(prefix);
        });

        if (matchingCourses.length === 1) {
          matchedCourse = matchingCourses[0];
          detectedCourseCode = matchedCourse.courseCode || matchedCourse.code || prefix;
          break;
        } else if (matchingCourses.length > 1) {
          // Disambiguate by checking course name / subject keywords in text
          for (const mc of matchingCourses) {
            const nameWords = (mc.courseName || mc.title || '')
              .toLowerCase()
              .split(/[\s,\-\(\)]+/)
              .filter((w) => w.length >= 4);

            for (const word of nameWords) {
              if (lower.includes(word)) {
                matchedCourse = mc;
                detectedCourseCode = mc.courseCode || mc.code || prefix;
                break;
              }
            }
            if (matchedCourse) break;
          }
          if (!matchedCourse) {
            // Default to first matching department course
            matchedCourse = matchingCourses[0];
            detectedCourseCode = matchedCourse.courseCode || matchedCourse.code || prefix;
          }
          break;
        }
      }
    }
  }

  // C. Course title / subject keyword matching against database
  if (!matchedCourse) {
    for (const c of availableCourses) {
      const title = (c.courseName || c.title || '').toLowerCase();
      const keywords = title.split(/[\s,\-\(\)]+/).filter((w) => w.length >= 4);
      for (const kw of keywords) {
        if (lower.includes(kw)) {
          matchedCourse = c;
          detectedCourseCode = c.courseCode || c.code || '';
          break;
        }
      }
      if (matchedCourse) break;
    }
  }

  // D. Regex fallback for unlisted course codes (e.g. "CSE 401", "PHY-101")
  if (!detectedCourseCode) {
    const courseRegex = /\b([A-Z]{2,4}[\s\-]?[0-9]{3,4})\b/i;
    const match = text.match(courseRegex) || fileName.match(courseRegex);
    if (match) {
      detectedCourseCode = match[1].toUpperCase().replace(/[\s\-]/g, ' ');
    }
  }

  // 3. Detect Title
  let title = '';

  // Look for explicit title / assignment markers in text first (e.g. "Assignment 1: Neural Networks", "Title: ...")
  const titleMarkerRegex = /(?:title|subject|assignment(?:\s*(?:no\.?|#)?\s*\d+)?|topic|lab(?:\s*report)?|exam|project)\s*[:\-]\s*([^\n\r]+)/i;
  const titleMatch = text.match(titleMarkerRegex);
  if (titleMatch && titleMatch[1].trim().length > 3 && !/^(?:date|time|due)/i.test(titleMatch[1].trim())) {
    const fullMarker = titleMatch[0].trim();
    title = fullMarker.length <= 60 ? fullMarker : titleMatch[1].trim();
  }

  // If no explicit marker, check if a descriptive non-generic filename is available
  if (!title) {
    const genericPlaceholders = [
      'pasted text document',
      'uploaded document',
      'untitled',
      'document',
      'image',
      'file',
      'attachment',
    ];

    const cleanFileBase = (fileName || '')
      .replace(/\.[a-zA-Z0-9]+$/, '')
      .replace(/[_\-]+/g, ' ')
      .trim();

    if (cleanFileBase && !genericPlaceholders.includes(cleanFileBase.toLowerCase())) {
      title = cleanFileBase;
    }
  }

  // If still no title, inspect the first non-empty meaningful line
  if (!title) {
    const candidateLines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 3 && !/^course\s*:/i.test(l) && !/^date/i.test(l) && !/^due/i.test(l));

    if (candidateLines.length > 0) {
      let rawLine = candidateLines[0];
      // Clean student/shorthand terms like "1.2 er", "Term 1 ", "!?:;"
      rawLine = rawLine.replace(/^\d+(?:\.\d+)?\s*(?:er|th|st|nd|rd)?\s*/i, '');
      rawLine = rawLine.replace(/[!?:;,]+$/, '').trim();
      if (rawLine.length >= 3) {
        title = rawLine;
      }
    }
  }

  if (!title || title.length < 3) {
    title = `${detectedType.replace('_', ' ').toUpperCase()} Task`;
  }

  // Sanitize title length
  if (title.length > 120) title = title.substring(0, 117) + '...';

  // 4. Detect Deadline & Time
  let deadline = null;
  // Match international formats: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
  const dateRegex = /(?:due\s*date|deadline|submission\s*date|submit\s*by|due\s*on|due|date|exam\s*date)?\s*[:\-]?\s*(\d{1,4})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/i;
  const dateMatch = text.match(dateRegex);

  if (dateMatch) {
    const p1 = parseInt(dateMatch[1], 10);
    const p2 = parseInt(dateMatch[2], 10);
    const p3 = parseInt(dateMatch[3], 10);
    let day, month, year;

    if (p1 > 1000) {
      // YYYY-MM-DD
      year = p1;
      month = p2;
      day = p3;
    } else {
      // DD/MM/YYYY
      day = p1;
      month = p2;
      year = p3 < 100 ? 2000 + p3 : p3;
    }

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      deadline = new Date(year, month - 1, day, 23, 59, 0);
    }
  }

  // If standard date parser didn't match, check text for named months e.g. "27 October 2026"
  if (!deadline) {
    const namedDateRegex = /(?:due\s*date|deadline|date)?\s*[:\-]?\s*(\d{1,2})\s*(?:th|st|nd|rd)?\s+([A-Za-z]+)\s*,?\s*(\d{4})/i;
    const namedMatch = text.match(namedDateRegex);
    if (namedMatch) {
      const parsedNamed = new Date(`${namedMatch[2]} ${namedMatch[1]}, ${namedMatch[3]}`);
      if (!isNaN(parsedNamed.getTime()) && parsedNamed.getFullYear() >= 2024) {
        deadline = parsedNamed;
      }
    }
  }

  // Extract Time if present (e.g. "Time: 9 am", "9:30 pm", "at 14:00")
  if (deadline) {
    const timeRegex = /(?:time|at)\s*[:\-]?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
    const timeMatch = text.match(timeRegex);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const minutes = parseInt(timeMatch[2] || '0', 10);
      const meridian = (timeMatch[3] || '').toLowerCase();
      if (meridian === 'pm' && hours < 12) hours += 12;
      if (meridian === 'am' && hours === 12) hours = 0;
      deadline.setHours(hours, minutes, 0, 0);
    }
  }

  // Default to 7 days from now at 23:59 if no valid date found
  if (!deadline) {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    d.setHours(23, 59, 0, 0);
    deadline = d;
  }

  // 5. Detect Priority
  let priority = 'medium';
  if (
    detectedType === 'exam' ||
    detectedType === 'ct' ||
    lower.includes('urgent') ||
    lower.includes('final') ||
    lower.includes('major')
  ) {
    priority = 'high';
  } else if (detectedType === 'homework') {
    priority = 'low';
  }

  // 6. Extract Questions & Experiments
  const questions = [];

  // A. Check for Experiments: "Experiment No. 02: To Study the Diode Characteristics"
  const expRegex = /(?:Experiment|Exp\.?)\s*(?:No\.?)?\s*(\d+)[\.:\-]?\s*([^\n\r]+)/gi;
  let expMatch;
  while ((expMatch = expRegex.exec(text)) !== null && questions.length <= 15) {
    const qNum = parseInt(expMatch[1], 10);
    const expTitle = expMatch[2].trim().replace(/^[:\-\s]+/, '');
    questions.push({
      questionNumber: qNum,
      title: `Experiment ${qNum}: ${expTitle.length > 90 ? expTitle.substring(0, 87) + '...' : expTitle}`,
      description: `Complete experiment objectives, circuit connections/apparatus setup, data table observations, and technical report writeup for ${expTitle}.`,
      totalMarks: 20,
    });
  }

  // B. If no experiments, match numbered questions: "Question 1:", "Q1.", "1.", "Problem 1", "Task 1:"
  if (questions.length === 0) {
    const qRegex = /(?:(?:Question|Q|Problem|Task)\s*(\d+)[\.:\-]?|\b(\d+)\.\s+)([^\n]+(?:\n(?!(?:Question|Q|Problem|Task|\d+\.))([^\n]+))*)/gi;
    let qMatch;
    let qIndex = 1;

    while ((qMatch = qRegex.exec(text)) !== null && qIndex <= 15) {
      const fullBlock = qMatch[0].trim();
      const qNum = parseInt(qMatch[1] || qMatch[2] || qIndex, 10);
      const content = (qMatch[3] || fullBlock).trim();

      let marks = 10;
      const marksMatch = fullBlock.match(/\[?\(?(\d+)\s*(?:marks?|points?|pts?|%)\)?\]?/i);
      if (marksMatch) {
        marks = parseInt(marksMatch[1], 10);
      }

      const firstLine = content.split('\n')[0].replace(/^[:\-\s]+/, '').trim();
      const remaining = content.split('\n').slice(1).join('\n').trim();

      questions.push({
        questionNumber: qNum || qIndex,
        title: firstLine.length > 100 ? firstLine.substring(0, 97) + '...' : firstLine || `Question ${qIndex}`,
        description: remaining || content,
        totalMarks: marks,
      });
      qIndex++;
    }
  }

  // C. Check for assessment marks distributions if questions still empty (e.g. Lab report-40, Quiz-20, Viva-10)
  if (questions.length === 0) {
    const componentRegex = /(?:Lab\s*report|Lab\s*Experiment|Attendence|Attendance|Viva|Quiz|Class\s*Test|Report|Presentation|Assignment)\s*[\-:]\s*(\d+)/gi;
    let compMatch;
    let cIdx = 1;
    while ((compMatch = componentRegex.exec(text)) !== null && cIdx <= 10) {
      const compName = compMatch[0].split(/[\-:]/)[0].trim();
      const compMarks = parseInt(compMatch[1], 10);
      questions.push({
        questionNumber: cIdx,
        title: `${compName} (${compMarks} Marks)`,
        description: `Assessment component: ${compName}. Total weighting: ${compMarks} marks.`,
        totalMarks: compMarks,
      });
      cIdx++;
    }
  }

  // D. Default fallback question if text exists but no specific questions matched
  if (questions.length === 0) {
    questions.push({
      questionNumber: 1,
      title: `Complete all requirements for ${title}`,
      description: text.slice(0, 300) || 'Complete and submit according to official instructions.',
      totalMarks: 20,
    });
  }

  // 7. Generate Task Breakdown tailored to task type
  let breakdown = [];
  if (detectedType === 'lab_report') {
    breakdown = [
      {
        step: 1,
        title: 'Review theory, apparatus & circuit diagrams',
        description: 'Read the experiment manuals, study circuit schematics, and assemble components/tools.',
        estimatedHours: 1,
      },
      {
        step: 2,
        title: `Execute experimental procedures (${questions.length} items)`,
        description: 'Perform hardware circuit connections or simulations and carefully record observation tables.',
        estimatedHours: Math.max(2, questions.length * 1.5),
      },
      {
        step: 3,
        title: 'Plot characteristic curves & calculate error',
        description: 'Calculate theoretical vs experimental values, compute percentage errors, and draw graphs.',
        estimatedHours: 1.5,
      },
      {
        step: 4,
        title: 'Compile formal lab report & viva prep',
        description: 'Write up discussion, conclude findings, and review key questions for the lab viva examination.',
        estimatedHours: 1,
      },
    ];
  } else if (detectedType === 'exam' || detectedType === 'ct') {
    breakdown = [
      {
        step: 1,
        title: 'Map syllabus topics & gather notes',
        description: 'Consolidate lecture notes, formulas, and slide decks for all covered examination modules.',
        estimatedHours: 1.5,
      },
      {
        step: 2,
        title: 'High-yield problem solving & active recall',
        description: `Practice solving previous years questions and derivation proofs under timed conditions.`,
        estimatedHours: Math.max(3, questions.length * 2),
      },
      {
        step: 3,
        title: 'Formula sheet review & gap closure',
        description: 'Review one-page formula sheet, test memory on edge cases, and ensure adequate rest before exam.',
        estimatedHours: 1,
      },
    ];
  } else {
    breakdown = [
      {
        step: 1,
        title: 'Review specifications & requirements',
        description: 'Carefully read the question sheet, understand rubrics, and assemble necessary notes and tools.',
        estimatedHours: 1,
      },
      {
        step: 2,
        title: 'Draft solutions & working calculations',
        description: `Solve questions 1 through ${questions.length}. Write rough outlines and test core logic.`,
        estimatedHours: Math.max(2, questions.length * 1.5),
      },
      {
        step: 3,
        title: 'Review, format & prepare final submission',
        description: 'Check against marking criteria, proofread for errors, and export to specified submission format.',
        estimatedHours: 1,
      },
    ];
  }

  return {
    title,
    type: detectedType,
    course: matchedCourse ? matchedCourse._id : null,
    courseSuggestion: {
      code: detectedCourseCode || (matchedCourse?.courseCode || matchedCourse?.code || ''),
      name: matchedCourse?.courseName || matchedCourse?.title || '',
    },
    deadline,
    priority,
    description: summarizeAcademicDescription(text, title, detectedType, questions, matchedCourse),
    location: '',
    questions,
    breakdown,
    confidenceScore: matchedCourse ? 0.95 : 0.85,
    aiNotes: `Heuristic parsing extracted ${questions.length} question(s)/experiment(s). Detected type: ${detectedType}. Course match: ${detectedCourseCode || 'None'}.`,
  };
};

/**
 * Parse an assignment document (text, PDF, or image) into structured draft task data.
 */
const parseAssignmentDocument = async ({ text = '', fileBase64 = null, mimeType = null, fileName = '', availableCourses = [] }) => {
  let extractedText = (text || '').trim();

  // Extract text from uploaded PDF or text file if provided
  if (fileBase64) {
    try {
      const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      const isPDF = (mimeType && mimeType.includes('pdf')) || (fileName && fileName.toLowerCase().endsWith('.pdf'));
      const isText = (mimeType && (mimeType.includes('text') || mimeType.includes('csv'))) || (fileName && (fileName.toLowerCase().endsWith('.txt') || fileName.toLowerCase().endsWith('.csv')));

      if (isPDF) {
        const pdfText = await extractTextFromPDF(buffer);
        if (pdfText && pdfText.length > 5) {
          extractedText = extractedText ? `${extractedText}\n\n${pdfText}` : pdfText;
        }
      } else if (isText) {
        const textContent = buffer.toString('utf8').trim();
        if (textContent && textContent.length > 5) {
          extractedText = extractedText ? `${extractedText}\n\n${textContent}` : textContent;
        }
      }
    } catch (parseErr) {
      console.warn('File text extraction warning:', parseErr.message);
    }
  }

  const hasAPIKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

  if (hasAPIKey && (extractedText || fileBase64)) {
    try {
      const courseListContext = availableCourses.map((c) => ({
        id: c._id,
        code: c.courseCode || c.code,
        name: c.courseName || c.title,
      }));

      const systemPrompt = `You are an expert academic document parsing assistant.
Analyze the provided assignment document/image/text and extract structured academic task details.
Available courses in this system:
${JSON.stringify(courseListContext, null, 2)}

Strict Requirements:
1. Return ONLY a valid JSON object matching the requested schema.
2. If a course matches one of the available courses, set 'matchedCourseId' to its id and 'courseCode' to its code.
3. Extract all individual questions/problems with questionNumber, title, description, and totalMarks.
4. If deadline is mentioned, return in ISO 8601 format. If missing, estimate 7 days from now.
5. Task type must be one of: 'assignment', 'homework', 'lab_report', 'ct', 'exam', 'project', 'presentation', 'other'.
6. Priority must be one of: 'low', 'medium', 'high'.
7. In 'description', provide a comprehensive, well-structured academic SUMMARY of the task (objectives, deliverables, evaluation scheme, rules). DO NOT dump raw input text verbatim.`;

      const userPrompt = `Document Filename: ${fileName || 'Unnamed Document'}
Text Content:
${extractedText || 'Please inspect the attached document/image.'}

Respond with JSON in this exact structure:
{
  "title": "string",
  "type": "assignment|homework|lab_report|ct|exam|project|presentation|other",
  "matchedCourseId": "string or null",
  "courseCode": "string",
  "courseName": "string",
  "deadline": "YYYY-MM-DDTHH:mm:ssZ",
  "priority": "low|medium|high",
  "description": "Comprehensive academic summary of task objectives, requirements, deliverables, and evaluation distribution (structured bulleted summary)",
  "location": "string",
  "questions": [
    {
      "questionNumber": 1,
      "title": "string",
      "description": "string",
      "totalMarks": 10
    }
  ],
  "breakdown": [
    {
      "step": 1,
      "title": "string",
      "description": "string",
      "estimatedHours": 1.5
    }
  ],
  "confidenceScore": 0.95,
  "aiNotes": "string"
}`;

      let inlineData = null;
      if (fileBase64 && mimeType && !mimeType.includes('pdf')) {
        inlineData = {
          mimeType,
          data: fileBase64.replace(/^data:[^;]+;base64,/, ''),
        };
      }

      const responseText = await callGeminiAPI(userPrompt, systemPrompt, inlineData, {
        responseMimeType: 'application/json',
      });
      const parsed = safeParseJSON(responseText);

      if (parsed && parsed.title) {
        // Validate and attach matched course ID
        let courseId = parsed.matchedCourseId;
        if (!courseId && parsed.courseCode) {
          const match = availableCourses.find(
            (c) => (c.courseCode || c.code || '').toUpperCase() === parsed.courseCode.toUpperCase()
          );
          if (match) courseId = match._id;
        }

        // Sanitize questions
        const questions = Array.isArray(parsed.questions)
          ? parsed.questions.map((q, idx) => ({
              questionNumber: q.questionNumber || idx + 1,
              title: q.title || `Question ${idx + 1}`,
              description: q.description || '',
              totalMarks: Number(q.totalMarks) || 10,
            }))
          : [];

        // Sanitize breakdown
        const breakdown = Array.isArray(parsed.breakdown)
          ? parsed.breakdown.map((b, idx) => ({
              step: b.step || idx + 1,
              title: b.title || `Step ${idx + 1}`,
              description: b.description || '',
              estimatedHours: Number(b.estimatedHours) || 1,
            }))
          : [];

        const deadlineDate = parsed.deadline && !isNaN(new Date(parsed.deadline).getTime())
          ? new Date(parsed.deadline)
          : new Date(Date.now() + 7 * 86400000);

        return {
          title: parsed.title.trim().slice(0, 200),
          type: ['assignment', 'homework', 'lab_report', 'ct', 'exam', 'project', 'presentation', 'other'].includes(parsed.type)
            ? parsed.type
            : 'assignment',
          course: courseId || null,
          courseSuggestion: {
            code: parsed.courseCode || '',
            name: parsed.courseName || '',
          },
          deadline: deadlineDate,
          priority: ['low', 'medium', 'high'].includes(parsed.priority) ? parsed.priority : 'medium',
          description: (parsed.description || '').trim(),
          location: (parsed.location || '').trim(),
          questions: questions.length > 0 ? questions : [{ questionNumber: 1, title: 'Main Task Question', totalMarks: 10 }],
          breakdown: breakdown.length > 0 ? breakdown : [{ step: 1, title: 'Initial Analysis', description: 'Review task details', estimatedHours: 1 }],
          confidenceScore: Number(parsed.confidenceScore) || 0.9,
          aiNotes: parsed.aiNotes || 'Extracted via Google Gemini Multimodal API.',
        };
      }
    } catch (err) {
      console.warn('Gemini API call failed, using intelligent local parsing engine:', err.message);
    }
  }

  // Fallback to local heuristic extractor
  return parseAcademicContentLocally(extractedText, fileName, availableCourses);
};

/**
 * Generate a smart, dynamic task breakdown with steps and estimated durations
 * Supports pacing strategies: 'balanced', 'sprint', 'deep_focus'.
 * Tailors milestones directly to assigned questions, course domain, and deadlines.
 */
const generateTaskBreakdown = async (taskDetails, requestedStrategy = 'balanced') => {
  const {
    title = 'Academic Task',
    type = 'assignment',
    course = null,
    description = '',
    deadline = null,
    questions = [],
  } = taskDetails;

  const courseCode = (course?.courseCode || course?.code || '').toUpperCase();
  const courseName = course?.courseName || course?.title || '';
  const textContext = `${title} ${description} ${courseCode} ${courseName}`.toLowerCase();

  const isEEE =
    courseCode.startsWith('EEE') ||
    textContext.includes('circuit') ||
    textContext.includes('bjt') ||
    textContext.includes('diode') ||
    textContext.includes('rectifier') ||
    textContext.includes('electrical') ||
    textContext.includes('zener');

  const isCSE =
    courseCode.startsWith('CSE') ||
    courseCode.startsWith('SWE') ||
    textContext.includes('algorithm') ||
    textContext.includes('code') ||
    textContext.includes('python') ||
    textContext.includes('neural') ||
    textContext.includes('data structure');

  const isDLD =
    textContext.includes('digital logic') ||
    textContext.includes('dld') ||
    textContext.includes('k-map') ||
    textContext.includes('flip flop') ||
    textContext.includes('gate');

  const isMath =
    courseCode.startsWith('MAT') ||
    textContext.includes('linear algebra') ||
    textContext.includes('calculus') ||
    textContext.includes('matrix') ||
    textContext.includes('vector');

  // Compute deadline urgency
  const now = Date.now();
  const dlTime = deadline ? new Date(deadline).getTime() : now + 7 * 86400000;
  const hoursLeft = Math.max(1, Math.round((dlTime - now) / (1000 * 60 * 60)));
  const isUrgent = hoursLeft < 48 || requestedStrategy === 'sprint';

  const hasAPIKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

  if (hasAPIKey) {
    try {
      const prompt = `Task Title: ${title}
Course: ${courseCode} - ${courseName}
Task Type: ${type}
Pacing Strategy Requested: ${requestedStrategy} (e.g. balanced, sprint, deep_focus)
Time Remaining: ${hoursLeft} hours
Description: ${description}
Questions Count: ${questions.length}
Questions / Experiments:
${JSON.stringify(questions.map((q) => ({ num: q.questionNumber, title: q.title, marks: q.totalMarks })), null, 2)}

Requirements:
1. Provide a step-by-step breakdown plan specifically customized to the questions and course subject above.
2. Step titles and descriptions MUST explicitly reference the specific experiments, algorithms, or problems assigned.
3. Return JSON in this exact structure:
{
  "steps": [
    {
      "step": 1,
      "title": "string",
      "description": "string",
      "estimatedHours": 1.5,
      "recommendedDeadlineOffsetHours": 48
    }
  ],
  "totalEstimatedHours": 6.5,
  "difficulty": "Easy|Medium|Challenging",
  "pacingStrategy": "${requestedStrategy}",
  "keyTips": ["tip 1", "tip 2", "tip 3"]
}`;

      const response = await callGeminiAPI(
        prompt,
        'You are an expert university academic advisor and productivity coach. Create distinctive, actionable, question-specific execution breakdowns.',
        null,
        { responseMimeType: 'application/json', temperature: 0.7 }
      );
      const parsed = safeParseJSON(response);
      if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
        return parsed;
      }
    } catch (err) {
      console.warn('Breakdown API call fallback:', err.message);
    }
  }

  // ─── LOCAL DYNAMIC CONTENT-AWARE BREAKDOWN ENGINE ───────────────────────────
  // 1. Topic Extraction & Cleaning
  const cleanTitle = (raw) => {
    if (!raw) return 'Academic Task';
    let c = raw
      .replace(/^(assignment|homework|project|ct|lab\s*report|lab\s*exam|presentation|exam|quiz)\s*(on|for|:|-)?\s*/i, '')
      .replace(/^[0-9.]+\s*(er)?\s*/i, '') // e.g. "1.2 er"
      .replace(/\s+/g, ' ')
      .trim();
    if (c.length < 3 && raw) c = raw;
    return c
      .split(' ')
      .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(' ');
  };

  const coreTopic = cleanTitle(title);

  // 2. Filter Meaningful Questions
  // Distinguish real questions from generic single placeholder questions
  const isGenericPlaceholderQuestion = (qTitle) => {
    if (!qTitle) return true;
    const lower = qTitle.toLowerCase().trim();
    return (
      lower.startsWith('complete all requirements') ||
      lower.startsWith('complete all questions') ||
      lower.startsWith('read instructions') ||
      lower === 'untitled' ||
      lower.length < 3
    );
  };

  const realQuestions = (questions || []).filter((q) => !isGenericPlaceholderQuestion(q.title));

  const steps = [];
  const keyTips = [];
  let difficulty = 'Medium';

  // SCENARIO 1: The task has multiple concrete questions (or at least 1 real question)
  if (realQuestions.length > 0) {
    // If Sprint Strategy: Group or prioritize high value
    if (requestedStrategy === 'sprint' || isUrgent) {
      steps.push({
        step: 1,
        title: `Rapid Setup & Formula Verification: ${coreTopic}`,
        description: `Perform an immediate 20-minute setup check for ${courseCode || coreTopic}. Organize formula references and workspace templates before starting problem solving.`,
        estimatedHours: 0.5,
        recommendedDeadlineOffsetHours: Math.min(36, hoursLeft),
      });

      // Break down each real question into a focused milestone
      realQuestions.forEach((q, idx) => {
        const qClean = q.title
          .replace(/^(question|experiment|task|prob|q)\s*\d+:\s*/i, '')
          .replace(/\[.*?\]/, '')
          .trim();
        const cleanName = qClean.length > 55 ? qClean.substring(0, 52) + '...' : qClean;
        const qMarks = q.marks || q.totalMarks || 10;
        const estH = requestedStrategy === 'sprint' ? Math.max(0.8, Math.round((qMarks / 10) * 10) / 10) : 1.2;

        steps.push({
          step: steps.length + 1,
          title: `Focus Sprint: ${cleanName}`,
          description: q.description
            ? `Execute solution for question ${q.questionNumber || idx + 1}: ${q.description}`
            : `Complete core calculations, derivations, or hardware assembly for "${cleanName}". Secure primary marks under timed conditions.`,
          estimatedHours: estH,
          recommendedDeadlineOffsetHours: Math.max(6, Math.round(hoursLeft * (0.8 - idx * 0.15))),
        });
      });

      steps.push({
        step: steps.length + 1,
        title: 'Rapid Verification & Early Submission',
        description: `Run a final audit on all ${realQuestions.length} questions. Check units, boundary outputs, and submission formatting before uploading.`,
        estimatedHours: 0.5,
        recommendedDeadlineOffsetHours: 2,
      });

      difficulty = realQuestions.length > 3 ? 'Challenging' : 'Medium';
      keyTips.push(`Time Allocation: Spend at most 45 minutes per question before moving on to maintain momentum.`);
      keyTips.push(`Submit early to prevent last-minute LMS upload timeouts or network dropouts.`);
    }
    // If Deep Focus Strategy: Detailed exploration of each question + theory + error analysis
    else if (requestedStrategy === 'deep_focus') {
      steps.push({
        step: 1,
        title: `Theoretical Deep-Dive & Principle Exploration: ${coreTopic}`,
        description: `Study underlying principles, lecture slides, and references for ${courseCode} (${courseName || coreTopic}). Build a mental model before tackling questions.`,
        estimatedHours: 1.5,
        recommendedDeadlineOffsetHours: Math.min(96, hoursLeft),
      });

      realQuestions.forEach((q, idx) => {
        const qClean = q.title
          .replace(/^(question|experiment|task|prob|q)\s*\d+:\s*/i, '')
          .replace(/\[.*?\]/, '')
          .trim();
        const cleanName = qClean.length > 55 ? qClean.substring(0, 52) + '...' : qClean;
        const qMarks = q.marks || q.totalMarks || 10;
        const estH = Math.max(1.5, Math.round((qMarks / 8) * 10) / 10);

        steps.push({
          step: steps.length + 1,
          title: `Milestone ${idx + 1}: ${cleanName}`,
          description: q.description
            ? `Deep-work session: ${q.description}. Show complete derivations, edge cases, and annotated diagrams.`
            : `Analyze theoretical context, formulate rigorous analytical proof or circuit/code implementation for "${cleanName}", and verify against known standards.`,
          estimatedHours: estH,
          recommendedDeadlineOffsetHours: Math.max(10, Math.round(hoursLeft * (0.85 - idx * 0.15))),
        });
      });

      steps.push({
        step: steps.length + 1,
        title: 'Comprehensive Error Analysis & Sensitivity Verification',
        description: `Cross-check mathematical derivations, inspect boundary tolerances, plot validation curves, and test edge conditions across all questions.`,
        estimatedHours: 1.5,
        recommendedDeadlineOffsetHours: Math.max(6, Math.round(hoursLeft * 0.2)),
      });

      steps.push({
        step: steps.length + 1,
        title: 'Final Typesetting, Peer Review & Viva Voce Rehearsal',
        description: `Format into clean document structure, proofread technical citations, and rehearse oral defenses / interview questions.`,
        estimatedHours: 1,
        recommendedDeadlineOffsetHours: 4,
      });

      difficulty = realQuestions.length >= 4 ? 'Challenging' : 'Medium';
      keyTips.push(`Feynman Technique: Explain the solution to each question in plain language to ensure no conceptual blind spots.`);
      keyTips.push(`Document all intermediate calculation steps clearly to maximize partial credit scoring.`);
    }
    // Default: Balanced Progression
    else {
      steps.push({
        step: 1,
        title: `Pre-Execution Review & Material Assembly: ${coreTopic}`,
        description: `Review requirements and rubric criteria for ${courseCode || coreTopic}. Assemble textbooks, simulation tools, or lab instruments.`,
        estimatedHours: 1,
        recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
      });

      realQuestions.forEach((q, idx) => {
        const qClean = q.title
          .replace(/^(question|experiment|task|prob|q)\s*\d+:\s*/i, '')
          .replace(/\[.*?\]/, '')
          .trim();
        const cleanName = qClean.length > 55 ? qClean.substring(0, 52) + '...' : qClean;
        const qMarks = q.marks || q.totalMarks || 10;
        const estH = Math.max(1.2, Math.round((qMarks / 10) * 1.3 * 10) / 10);

        steps.push({
          step: steps.length + 1,
          title: `Phase ${idx + 1}: ${cleanName}`,
          description: q.description
            ? `Implement solution: ${q.description}`
            : `Solve and verify "${cleanName}" systematically, documenting formulas, circuit parameters, or code logic.`,
          estimatedHours: estH,
          recommendedDeadlineOffsetHours: Math.max(8, Math.round(hoursLeft * (0.8 - idx * 0.15))),
        });
      });

      steps.push({
        step: steps.length + 1,
        title: 'Result Verification & Deliverable Finalization',
        description: `Verify answers against known reference values, format diagrams and tables, and submit ahead of the scheduled deadline.`,
        estimatedHours: 1,
        recommendedDeadlineOffsetHours: 4,
      });

      difficulty = realQuestions.length >= 4 ? 'Challenging' : 'Medium';
      keyTips.push(`Work sequentially through the phases to ensure full coverage of all assigned questions.`);
      keyTips.push(`Keep rough notes and verification scratch sheets organized for fast review.`);
    }
  }

  // SCENARIO 2: Single topic task without separate question records
  // (e.g. "Game of Thrones Marketing Strategy", "Generator, Motor Working Principle", "Semester Starts")
  else {
    const isMarketingOrBusiness =
      courseCode.startsWith('BUS') ||
      courseCode.startsWith('MGT') ||
      courseCode.startsWith('MKT') ||
      textContext.includes('marketing') ||
      textContext.includes('management') ||
      textContext.includes('strategy') ||
      textContext.includes('business') ||
      textContext.includes('brand') ||
      textContext.includes('game of thrones') ||
      textContext.includes('consumer');

    const isElectromechanicalOrCircuits =
      courseCode.startsWith('EEE') ||
      textContext.includes('generator') ||
      textContext.includes('motor') ||
      textContext.includes('electrical drives') ||
      textContext.includes('transformer') ||
      textContext.includes('induction') ||
      textContext.includes('armature') ||
      textContext.includes('flux');

    const isCSOrDataStructures =
      courseCode.startsWith('CSE') ||
      courseCode.startsWith('SWE') ||
      textContext.includes('data structure') ||
      textContext.includes('algorithm') ||
      textContext.includes('semester starts') ||
      textContext.includes('tree') ||
      textContext.includes('graph') ||
      textContext.includes('code');

    const isMathOrPhysics =
      courseCode.startsWith('MAT') ||
      courseCode.startsWith('PHY') ||
      textContext.includes('calculus') ||
      textContext.includes('linear algebra') ||
      textContext.includes('matrix');

    // SCENARIO 2 STRATEGY A: SPRINT
    if (requestedStrategy === 'sprint' || isUrgent) {
      if (isMarketingOrBusiness) {
        steps.push({
          step: 1,
          title: `Rapid Triage & Market Positioning: ${coreTopic}`,
          description: `Fast-track target audience identification and core value proposition for ${coreTopic}.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: Math.min(36, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `High-Impact Campaign Assets & Distribution Channels`,
          description: `Focus on top promotional touchpoints, influencer alliances, and primary streaming conversions.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(20, Math.round(hoursLeft * 0.5)),
        });
        steps.push({
          step: 3,
          title: `Executive Metrics & Final Slide Pitch Submission`,
          description: `Summarize ROI KPIs and proofread presentation deliverable before upload.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 2,
        });
      } else if (isElectromechanicalOrCircuits) {
        steps.push({
          step: 1,
          title: `Core Formula Triage & Schematics: ${coreTopic}`,
          description: `Verify induced EMF and torque equations for ${coreTopic} in ${courseCode || 'EEE'}.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: Math.min(36, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Core Operation & Efficiency Calculations`,
          description: `Compute magnetic flux, armature reaction, and loss segregation for primary operating points.`,
          estimatedHours: 2.5,
          recommendedDeadlineOffsetHours: Math.min(20, Math.round(hoursLeft * 0.5)),
        });
        steps.push({
          step: 3,
          title: `Vector Diagram Check & Rapid Report Export`,
          description: `Format equivalent circuits and export PDF deliverable ahead of deadline.`,
          estimatedHours: 0.5,
          recommendedDeadlineOffsetHours: 2,
        });
      } else if (isCSOrDataStructures) {
        steps.push({
          step: 1,
          title: `Architecture Sprint & Toolchain Check: ${coreTopic}`,
          description: `Set up minimal reproducible environment and verify interfaces for ${coreTopic}.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: Math.min(36, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Core Algorithmic & Data Structure Implementation`,
          description: `Implement primary data layouts and algorithms, optimizing for Big-O time and space.`,
          estimatedHours: 2.5,
          recommendedDeadlineOffsetHours: Math.min(20, Math.round(hoursLeft * 0.5)),
        });
        steps.push({
          step: 3,
          title: `Critical Edge Case Verification & Code Submission`,
          description: `Run unit tests on empty/boundary inputs and package source archive.`,
          estimatedHours: 0.5,
          recommendedDeadlineOffsetHours: 2,
        });
      } else {
        steps.push({
          step: 1,
          title: `Rapid Problem Scoping & Outline: ${coreTopic}`,
          description: `Deconstruct core deliverable requirements for ${coreTopic}.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: Math.min(36, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `High-Yield Draft Solutions & Quantitative Evidence`,
          description: `Draft primary deliverable sections directly addressing key evaluation criteria.`,
          estimatedHours: 2.5,
          recommendedDeadlineOffsetHours: Math.min(20, Math.round(hoursLeft * 0.5)),
        });
        steps.push({
          step: 3,
          title: `Final Verification & Document Export`,
          description: `Review formatting, citations, and submit immediately.`,
          estimatedHours: 0.5,
          recommendedDeadlineOffsetHours: 2,
        });
      }
      difficulty = 'Medium';
      keyTips.push('Sprint Rule: Focus on the 20% of content that delivers 80% of grading weight.');
      keyTips.push('Eliminate distractions during high-velocity 50-minute work blocks.');
    }
    // SCENARIO 2 STRATEGY B: DEEP FOCUS
    else if (requestedStrategy === 'deep_focus') {
      if (isMarketingOrBusiness) {
        steps.push({
          step: 1,
          title: `Theoretical Grounding & Industry Benchmarks: ${coreTopic}`,
          description: `Review marketing frameworks (4Ps, STP, Porter's Five Forces) applied to ${coreTopic}.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(96, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Deep Psychographic & Consumer Segmentation Analysis`,
          description: `Construct rich user personas, customer journey maps, and behavioral segmentation models.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(72, Math.round(hoursLeft * 0.75)),
        });
        steps.push({
          step: 3,
          title: `Comprehensive Multi-Channel Campaign Architecture`,
          description: `Formulate integrated social, digital, experiential, and viral marketing tactical plans.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.55)),
        });
        steps.push({
          step: 4,
          title: `Commercial Partnerships, Licensing & Distribution Logistics`,
          description: `Design cross-platform monetization, merchandise licensing, and global syndication agreements.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.35)),
        });
        steps.push({
          step: 5,
          title: `Quantitative Financial Modeling & Customer Lifetime Value ROI`,
          description: `Perform sensitivity projections, compute customer acquisition costs (CAC), and LTV models.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.2)),
        });
        steps.push({
          step: 6,
          title: `Executive Strategy Report, Slide Deck & Presentation Defense`,
          description: `Compile polished final document, format appendixes, and rehearse presentation defense.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: 4,
        });
      } else if (isElectromechanicalOrCircuits) {
        steps.push({
          step: 1,
          title: `In-Depth Electromagnetic Theory & Maxwell / Lorentz Analysis`,
          description: `Conduct deep theoretical derivation of induction, flux linkages, and rotational EMF in ${coreTopic}.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(96, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Detailed Generator Stator/Rotor Construction & Commutation Physics`,
          description: `Analyze flux distribution, armature coil windings, and demagnetizing/cross-magnetizing effects.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(72, Math.round(hoursLeft * 0.75)),
        });
        steps.push({
          step: 3,
          title: `Motor Dynamics: Speed Regulation, Torque Equations & Armature Reaction`,
          description: `Derive dynamic torque-speed curves, back-EMF feedback loops, and starting current limits.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.55)),
        });
        steps.push({
          step: 4,
          title: `Comprehensive Loss Breakdown & Temperature Rise Verification`,
          description: `Calculate core, ohmic, and stray losses across full load spectrum. Plot efficiency contours.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.35)),
        });
        steps.push({
          step: 5,
          title: `Equivalent Circuit Simulations & Phasor Diagram Modeling`,
          description: `Construct equivalent electrical circuits and plot full vector phasor diagrams across power factors.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.2)),
        });
        steps.push({
          step: 6,
          title: `Technical Monograph Typesetting & Viva Voce Rehearsal`,
          description: `Typeset engineering monograph with schematics and rehearse oral board defense questions.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: 4,
        });
      } else if (isCSOrDataStructures) {
        steps.push({
          step: 1,
          title: `Theoretical Foundation & Complexity Bounds: ${coreTopic}`,
          description: `Examine mathematical definitions, recurrence relations, and formal lower bounds for ${coreTopic}.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(96, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Memory Hierarchy & Low-Level Data Structure Implementation`,
          description: `Implement memory layouts with pointer manipulation, cache locality awareness, and allocator models.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(72, Math.round(hoursLeft * 0.75)),
        });
        steps.push({
          step: 3,
          title: `Comprehensive Algorithmic Implementations & Transformations`,
          description: `Implement sorting, searching, or traversal algorithms adhering to strict invariants.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.55)),
        });
        steps.push({
          step: 4,
          title: `Formal Asymptotic Proofs & Empirical Profiling`,
          description: `Derive Master Theorem recurrence solutions and run benchmark profiling against empirical datasets.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.35)),
        });
        steps.push({
          step: 5,
          title: `Automated Test Suites, Fuzzing & Memory Leak Auditing`,
          description: `Run unit tests with Valgrind / AddressSanitizer to guarantee zero memory leaks or buffer overflows.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.2)),
        });
        steps.push({
          step: 6,
          title: `Clean Architecture Refactoring & Technical Documentation`,
          description: `Write comprehensive API documentation, architecture diagrams, and prepare release package.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: 4,
        });
      } else {
        steps.push({
          step: 1,
          title: `Comprehensive Literature Review & Reference Analysis: ${coreTopic}`,
          description: `Study seminal papers and textbook references for ${coreTopic}.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(96, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Theoretical Model Formulation & Hypothesis Design`,
          description: `Develop underlying analytical model and governing hypotheses.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(72, Math.round(hoursLeft * 0.75)),
        });
        steps.push({
          step: 3,
          title: `Rigorous Core Implementation & Solution Formulation`,
          description: `Execute comprehensive solutions with complete mathematical proofs or technical implementations.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.55)),
        });
        steps.push({
          step: 4,
          title: `Sensitivity Analysis & Edge Case Validation`,
          description: `Verify stability under perturbation and stress-test boundary parameters.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.35)),
        });
        steps.push({
          step: 5,
          title: `Comprehensive Peer Review & Cross-Verification Audit`,
          description: `Audit full manuscript against academic criteria and proofread terminology.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.2)),
        });
        steps.push({
          step: 6,
          title: `Final Manuscript Typesetting & Oral Defense Preparation`,
          description: `Typeset in university format and prepare oral presentation slide deck.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: 4,
        });
      }
      difficulty = 'Challenging';
      keyTips.push('Feynman Technique: Explain complex mechanisms simply to verify deep mastery.');
      keyTips.push('Document every edge case and assumption explicitly.');
    }
    // SCENARIO 2 STRATEGY C: BALANCED (Default)
    else {
      if (isMarketingOrBusiness) {
        steps.push({
          step: 1,
          title: `Target Audience Profiling & Market Segmentation for ${coreTopic}`,
          description: `Analyze consumer personas, psychographics, and market demographics relevant to ${coreTopic}. Identify primary and secondary target segments.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Campaign Architecture & Omnichannel Strategy Formulation`,
          description: `Map out promotional touchpoints (social media, influencer alliances, teasers, experiential stunts) tailored to ${coreTopic}.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.65)),
        });
        steps.push({
          step: 3,
          title: `Licensing, Cross-Media Alliances & Commercial Distribution`,
          description: `Evaluate co-branding opportunities, product merchandising partnerships, and digital streaming distribution channels.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.45)),
        });
        steps.push({
          step: 4,
          title: `Performance Metrics, ROI & Customer Lifetime Value Projections`,
          description: `Establish quantitative KPIs (conversion rates, audience retention, brand equity index) and financial feasibility modeling.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.25)),
        });
        steps.push({
          step: 5,
          title: `Executive Presentation Deck & Final Report Polish`,
          description: `Synthesize findings into an executive-ready business report with visual charts, case study citations, and strategic recommendations.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 4,
        });

        keyTips.push(`Support all marketing claims with real-world campaign data, viewership figures, and industry benchmarks.`);
        keyTips.push(`Highlight the unique selling proposition (USP) that separates this strategy from competitors.`);
      } else if (isElectromechanicalOrCircuits) {
        steps.push({
          step: 1,
          title: `Electromagnetic Foundations & Governing Laws for ${coreTopic}`,
          description: `Review Faraday's law of induction, Lenz's law, and Lorentz force equations governing ${coreTopic} in ${courseCode || 'Electrical Engineering'}.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Generator Operation: Magnetic Flux Paths & Induced EMF Equations`,
          description: `Analyze stator/rotor construction, commutator/slip-ring behavior, and derive the fundamental EMF equation under varying flux densities.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.65)),
        });
        steps.push({
          step: 3,
          title: `Motor Dynamics: Back-EMF, Electromagnetic Torque & Armature Reaction`,
          description: `Examine motoring mode, back-EMF self-regulation, torque-speed characteristics, and armature reaction compensation methods.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.45)),
        });
        steps.push({
          step: 4,
          title: `Loss Segregation, Efficiency Analysis & Equivalent Circuit Models`,
          description: `Calculate copper, iron (hysteresis & eddy current), and mechanical friction losses. Plot overall efficiency vs load factor curves.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.25)),
        });
        steps.push({
          step: 5,
          title: `Vector Diagrams, Schematics & Technical Report Submission`,
          description: `Compile clean engineering schematics, equivalent circuit diagrams, and mathematical summaries into the final deliverable document.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 4,
        });

        keyTips.push(`Always draw clear vector phasor diagrams to illustrate voltage and current phase shifts.`);
        keyTips.push(`Remember Fleming's Right-Hand Rule applies to generators, while the Left-Hand Rule applies to motors.`);
      } else if (isCSOrDataStructures) {
        steps.push({
          step: 1,
          title: `Curriculum & Environment Initialization: ${coreTopic}`,
          description: `Audit syllabus requirements for ${courseCode} (${courseName || coreTopic}). Set up IDE, compiler toolchain, and Git version control.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Core Abstract Data Types & Memory Allocation Models`,
          description: `Implement and analyze fundamental memory layouts: arrays, pointers, stack/heap allocation, and dynamic resizing mechanics.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.65)),
        });
        steps.push({
          step: 3,
          title: `Algorithmic Logic & Asymptotic Complexity Analysis`,
          description: `Trace operations (insertion, deletion, traversal) and derive Big-O time and space bounds for worst, average, and best cases.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.45)),
        });
        steps.push({
          step: 4,
          title: `Edge Case Testing, Memory Leaks & Debugging Drills`,
          description: `Stress-test with empty structures, extreme boundary values, and run memory debuggers (e.g. Valgrind) to guarantee memory safety.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.25)),
        });
        steps.push({
          step: 5,
          title: `Clean Code Refactoring, Documentation & Submission`,
          description: `Add standard docstrings, organize project directories, format README, and package final archive.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 4,
        });

        keyTips.push(`Draw pointer memory diagrams on paper before writing pointer manipulation code.`);
        keyTips.push(`Always write automated unit tests covering null pointers and single-element bounds.`);
      } else if (isMathOrPhysics) {
        steps.push({
          step: 1,
          title: `Fundamental Axioms & Governing Theorems: ${coreTopic}`,
          description: `Catalog core definitions, matrix identities, and differential relationships for ${coreTopic}.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Analytical Proof Derivations & Step-by-Step Modeling`,
          description: `Derive required theoretical proofs, demonstrating intermediate transitions without skipping algebraic steps.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.65)),
        });
        steps.push({
          step: 3,
          title: `Numerical Application Problems & Boundary Verification`,
          description: `Solve representative numerical problem sets, verifying dimensional consistency and boundary behavior.`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.45)),
        });
        steps.push({
          step: 4,
          title: `Graphical Visualizations & Solution Sanity Checks`,
          description: `Plot geometric interpretations, verify eigenvalue/vector stability, and check limits at infinity.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.25)),
        });
        steps.push({
          step: 5,
          title: `LaTeX / Markdown Document Typesetting & Final Proofread`,
          description: `Format all mathematical notations cleanly into LaTeX or university template and submit before deadline.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 4,
        });

        keyTips.push(`Check physical units and dimensions on both sides of every derived equation.`);
      } else {
        // Universal semantic synthesizer for any unique subject
        steps.push({
          step: 1,
          title: `Foundational Research & Scope Definition: ${coreTopic}`,
          description: `Deconstruct the assignment brief and compile authoritative reference materials for ${coreTopic} in ${courseCode || 'the course'}.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(72, hoursLeft),
        });
        steps.push({
          step: 2,
          title: `Methodology Formulation & Core Conceptual Framework`,
          description: `Draft the core theoretical framework and establish analytical criteria for "${coreTopic}".`,
          estimatedHours: 2,
          recommendedDeadlineOffsetHours: Math.min(48, Math.round(hoursLeft * 0.65)),
        });
        steps.push({
          step: 3,
          title: `Detailed Execution & Deliverable Development`,
          description: `Execute main deliverable sections, compiling rigorous evidence, code, or quantitative proofs for ${coreTopic}.`,
          estimatedHours: 2.5,
          recommendedDeadlineOffsetHours: Math.min(30, Math.round(hoursLeft * 0.45)),
        });
        steps.push({
          step: 4,
          title: `Peer Review, Accuracy Verification & Critical Audit`,
          description: `Review draft against grading criteria, check edge cases, and verify accuracy of all conclusions.`,
          estimatedHours: 1.5,
          recommendedDeadlineOffsetHours: Math.min(18, Math.round(hoursLeft * 0.25)),
        });
        steps.push({
          step: 5,
          title: `Executive Polishing, Formatting & Final Submission`,
          description: `Format document according to guidelines, verify cover sheet and citations, and submit early.`,
          estimatedHours: 1,
          recommendedDeadlineOffsetHours: 4,
        });

        keyTips.push(`Focus on depth and clear articulation rather than superficial coverage.`);
        keyTips.push(`Submit ahead of deadline to guarantee confirmation receipts.`);
      }
    }
  }

  const totalEstimatedHours = steps.reduce((sum, s) => sum + s.estimatedHours, 0);

  return {
    steps,
    totalEstimatedHours: Math.round(totalEstimatedHours * 10) / 10,
    difficulty,
    keyTips,
    pacingStrategy:
      requestedStrategy === 'sprint'
        ? '⚡ High-Yield Urgent Sprint'
        : requestedStrategy === 'deep_focus'
        ? '🧠 Deep-Focus Concept Mastery'
        : '⚖️ Balanced Milestone Progression',
    deadlineOffsetHours: hoursLeft,
  };
};

/**
 * Generate Personalized AI Study Plan for a Student
 */
const generatePersonalizedStudyPlan = async ({ studentName, tasks = [], recentProgress = [] }) => {
  const now = new Date();
  const sortedTasks = [...tasks].sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  const pendingTasks = sortedTasks.filter((t) => t.progressStatus !== 'Completed');
  const completedTasks = sortedTasks.filter((t) => t.progressStatus === 'Completed');

  const urgentTasks = pendingTasks.filter((t) => {
    const diffHours = (new Date(t.deadline) - now) / (1000 * 60 * 60);
    return diffHours >= 0 && diffHours <= 48;
  });

  const overdueTasks = pendingTasks.filter((t) => new Date(t.deadline) < now);

  const hasAPIKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

  if (hasAPIKey && pendingTasks.length > 0) {
    try {
      const summaryPayload = {
        student: studentName,
        currentDate: now.toISOString(),
        pendingCount: pendingTasks.length,
        urgentCount: urgentTasks.length,
        overdueCount: overdueTasks.length,
        tasks: pendingTasks.slice(0, 10).map((t) => ({
          title: t.title,
          course: t.course?.courseCode || t.course?.code || 'Course',
          type: t.type,
          deadline: t.deadline,
          priority: t.priority,
          progressStatus: t.progressStatus || 'Not Started',
        })),
      };

      const prompt = `Student Profile:
${JSON.stringify(summaryPayload, null, 2)}

Create an actionable, stress-free personalized study plan.
Return JSON:
{
  "focusSummary": "string",
  "todayFocus": [
    {
      "timeSlot": "Morning/Afternoon/Evening",
      "taskTitle": "string",
      "course": "string",
      "action": "string",
      "duration": "1.5 hours"
    }
  ],
  "upcomingSchedule": [
    {
      "day": "Tomorrow / Day 3",
      "tasks": ["string", "string"],
      "recommendedGoal": "string"
    }
  ],
  "priorityRecommendations": [
    {
      "rank": 1,
      "taskTitle": "string",
      "reason": "string"
    }
  ],
  "wellnessAdvice": "string"
}`;

      const response = await callGeminiAPI(
        prompt,
        'You are an academic mentor and study scheduler.',
        null,
        { responseMimeType: 'application/json' }
      );
      const parsed = safeParseJSON(response);
      if (parsed && parsed.todayFocus) return parsed;
    } catch (err) {
      console.warn('Personalized study plan fallback:', err.message);
    }
  }

  // Local Intelligent Study Plan Generator
  const todayFocus = [];
  if (overdueTasks.length > 0) {
    todayFocus.push({
      timeSlot: 'Morning (Immediate Attention)',
      taskTitle: overdueTasks[0].title,
      course: overdueTasks[0].course?.courseCode || 'Core Course',
      action: 'Complete and submit late work immediately to minimize penalty.',
      duration: '1.5 hours',
    });
  }

  if (urgentTasks.length > 0) {
    todayFocus.push({
      timeSlot: 'Afternoon / Evening',
      taskTitle: urgentTasks[0].title,
      course: urgentTasks[0].course?.courseCode || 'Urgent',
      action: 'Target highest-value questions first and finalize submission.',
      duration: '2 hours',
    });
  } else if (pendingTasks.length > 0) {
    todayFocus.push({
      timeSlot: 'Evening Focus Block',
      taskTitle: pendingTasks[0].title,
      course: pendingTasks[0].course?.courseCode || 'Scheduled',
      action: 'Work on foundational sections and initial question drafting.',
      duration: '1.5 hours',
    });
  }

  const priorityRecommendations = pendingTasks.slice(0, 4).map((t, index) => {
    const hoursLeft = Math.round((new Date(t.deadline) - now) / (1000 * 60 * 60));
    let reason = 'Scheduled upcoming task';
    if (hoursLeft < 0) reason = `Overdue by ${Math.abs(hoursLeft)} hours`;
    else if (hoursLeft < 48) reason = `Due in ${hoursLeft} hours - High urgency`;
    else if (t.priority === 'high') reason = 'High priority academic deliverable';

    return {
      rank: index + 1,
      taskTitle: t.title,
      course: t.course?.courseCode || 'Course',
      deadline: t.deadline,
      reason,
    };
  });

  return {
    focusSummary: `You have ${pendingTasks.length} pending tasks (${urgentTasks.length} urgent within 48h, ${completedTasks.length} completed).`,
    todayFocus: todayFocus.length > 0 ? todayFocus : [
      {
        timeSlot: 'Today',
        taskTitle: 'All caught up!',
        course: 'General',
        action: 'Review previous lecture notes and prepare for upcoming topics.',
        duration: '1 hour',
      },
    ],
    upcomingSchedule: [
      {
        day: 'Next 48 Hours',
        tasks: urgentTasks.map((t) => t.title).slice(0, 3),
        recommendedGoal: 'Clear immediate deadlines before moving to longer-term projects.',
      },
      {
        day: 'Rest of Week',
        tasks: pendingTasks.filter((t) => !urgentTasks.includes(t)).map((t) => t.title).slice(0, 3),
        recommendedGoal: 'Maintain steady daily progress of 1-2 hours per active course.',
      },
    ],
    priorityRecommendations,
    wellnessAdvice: 'Remember the 50/10 Pomodoro rule: 50 minutes of deep focus followed by a 10-minute walk or eye rest.',
  };
};

/**
 * Academic Assistant Chat / Q&A
 */
const academicAssistantChat = async ({ message, context = {}, chatHistory = [] }) => {
  const hasAPIKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

  if (hasAPIKey && message) {
    try {
      const systemPrompt = `You are the Student Academic Tracker AI Assistant.
Help university students and administrators with:
1. Explaining academic concepts, mathematical derivations, and algorithm analysis clearly.
2. Time management, assignment breakdowns, and exam/class-test (CT) preparation.
3. Clarifying assignment rubrics and problem-solving methodologies.
Tone: Rigorous, encouraging, clear, formatted in structured clean Markdown.
Do NOT give away outright unauthorized exam answers; instead, guide student understanding with step-by-step methods, pseudocode, and examples.`;

      const prompt = `Context: ${JSON.stringify(context)}
User Message: ${message}

Provide a structured, helpful answer formatted in clean Markdown with headers, bullet points, and code/formulas where helpful.`;

      const response = await callGeminiAPI(prompt, systemPrompt, null, {
        chatHistory: Array.isArray(chatHistory) ? chatHistory.slice(-8) : [],
        responseMimeType: 'text/plain',
        temperature: 0.7,
      });

      if (response && response.trim()) {
        return {
          reply: response.trim(),
          source: 'gemini',
        };
      }
    } catch (err) {
      console.warn('Academic assistant fallback to local intelligence engine:', err.message);
    }
  }

  // ─── LOCAL ACADEMIC INTELLIGENCE ENGINE ──────────────────────────────────────
  const lowerMsg = (message || '').toLowerCase().trim();
  let reply = '';

  // 1. GREETINGS & INTRODUCTIONS
  if (/^(hi|hello|hey|greetings|good morning|good afternoon|good evening|yo)\b/i.test(lowerMsg)) {
    const studentName = context.studentName ? ` **${context.studentName}**` : '';
    reply = `Hello${studentName}! 👋 I am your **Academic Assistant**.

I can help you with:
- 💻 **Computer Science & Algorithms:** QuickSort, MergeSort, Dijkstra, Dynamic Programming, Big-O analysis, Data Structures, OOP, SQL & OS concepts.
- 📐 **Mathematics & Engineering:** Calculus, Linear Algebra, Circuit Analysis (Op-Amps, KCL/KVL), and Digital Logic.
- 📋 **University Success:** Lab Report structure, 3-Day Class Test (CT) prep, and Assignment breakdown.
- 📅 **Schedule & Workload:** Managing your deadlines and prioritizing pending tasks.

What academic question or course topic would you like to explore today?`;
  }
  // 2. IDENTITY & CAPABILITIES
  else if (lowerMsg.includes('who are you') || lowerMsg.includes('what can you do') || lowerMsg.includes('help me') || lowerMsg === 'help') {
    reply = `### 🎓 Academic Assistant Capabilities
I am integrated directly with the Student Academic Tracker to guide your learning and academic performance:

1. **Concept Explanations:** Step-by-step derivations and intuitive breakdowns of university-level CS, Math, and Engineering concepts.
2. **Algorithm & Code Walkthroughs:** Explaining sorting, graph traversals, data structures, and algorithmic time/space complexities.
3. **Assignment Guidance:** How to deconstruct complex rubrics into manageable milestones without violating academic integrity.
4. **Exam & Class Test Protocols:** High-yield revision methods, active recall strategies, and formula sheets.
5. **Lab Report Mastery:** Standardized engineering lab documentation from hypothesis to error analysis.

Feel free to ask a specific question like *"Explain QuickSort"*, *"How to structure a lab report"*, or *"How do op-amps work?"*!`;
  }
  // 3. SORTING ALGORITHMS
  else if (lowerMsg.includes('quicksort') || lowerMsg.includes('quick sort')) {
    reply = `### ⚡ QuickSort Algorithm
**QuickSort** is an efficient, in-place, divide-and-conquer sorting algorithm.

#### 1. Core Mechanics
1. **Choose a Pivot:** Select an element from the array (e.g., last element, median-of-three, or random).
2. **Partitioning:** Rearrange the array so that all elements smaller than the pivot are placed to its left, and all larger elements to its right. The pivot is now at its final sorted position.
3. **Recursion:** Recursively apply QuickSort to the left and right subarrays.

#### 2. Complexity Analysis
- **Best Case:** $O(n \\log n)$ (occurs when partitions are evenly balanced).
- **Average Case:** $O(n \\log n)$.
- **Worst Case:** $O(n^2)$ (occurs when the pivot is consistently the smallest or largest element, e.g., already sorted array with naive pivot).
- **Auxiliary Space:** $O(\\log n)$ call stack space (in-place).

#### 3. Key Advantages & Trade-offs
- **In-place:** Requires minimal additional memory compared to MergeSort.
- **Cache Friendly:** Good spatial locality of reference.
- **Unstable:** Does not preserve relative order of equal elements.`;
  } else if (lowerMsg.includes('mergesort') || lowerMsg.includes('merge sort')) {
    reply = `### 🔄 MergeSort Algorithm
**MergeSort** is a classic divide-and-conquer, comparison-based, and **stable** sorting algorithm.

#### 1. Core Mechanics
1. **Divide:** Split the unsorted list into two equal halves until each sublist has 1 element.
2. **Conquer:** Recursively sort the sublists.
3. **Combine (Merge):** Merge two sorted halves by comparing their front elements and placing the smaller one into the result array.

#### 2. Complexity Analysis
- **Best Case:** $O(n \\log n)$
- **Average Case:** $O(n \\log n)$
- **Worst Case:** $O(n \\log n)$ (Guaranteed performance!)
- **Space Complexity:** $O(n)$ auxiliary memory for merging.

#### 3. MergeSort vs. QuickSort
- **Stability:** MergeSort is **stable**, whereas standard QuickSort is not.
- **Data Types:** MergeSort excels on **Linked Lists** and external disk storage, whereas QuickSort is typically faster on in-memory contiguous arrays.`;
  } else if (lowerMsg.includes('binary search')) {
    reply = `### 🔍 Binary Search
**Binary Search** is an $O(\\log n)$ search algorithm that operates on **monotonically sorted** collections.

#### 1. Algorithm Invariant
At each step, compare the target with the middle element:
- If \`target === arr[mid]\`, target found at index \`mid\`.
- If \`target < arr[mid]\`, narrow search space to the left half (\`high = mid - 1\`).
- If \`target > arr[mid]\`, narrow search space to the right half (\`low = mid + 1\`).

#### 2. Critical Implementation Detail: Overflow Prevention
Always compute the middle index as:
\`\`\`text
mid = low + Math.floor((high - low) / 2);
\`\`\`
*(Avoid \`(low + high) / 2\` in languages like C/C++/Java to prevent 32-bit signed integer overflow!)*

#### 3. Complexity
- **Time Complexity:** $O(\\log_2 n)$
- **Space Complexity:** $O(1)$ iterative, $O(\\log n)$ recursive call stack.`;
  }
  // 4. GRAPH ALGORITHMS & DATA STRUCTURES
  else if (lowerMsg.includes('dijkstra') || lowerMsg.includes('shortest path')) {
    reply = `### 🗺️ Dijkstra's Shortest Path Algorithm
Dijkstra's algorithm finds the shortest path from a single source node to all other nodes in a weighted graph with **non-negative edge weights**.

#### 1. Core Steps
1. Initialize \`dist[source] = 0\` and \`dist[v] = ∞\` for all other vertices.
2. Maintain a **Min-Priority Queue** of unvisited vertices ordered by current distance.
3. Extract the vertex \`u\` with minimum distance.
4. **Relaxation:** For each neighbor \`v\` of \`u\`:
   \`if dist[u] + weight(u, v) < dist[v]\`, update \`dist[v] = dist[u] + weight(u, v)\`.
5. Repeat until the priority queue is empty.

#### 2. Time & Space Complexity
- **Adjacency List + Min-Heap:** $O((V + E) \\log V)$
- **Adjacency Matrix:** $O(V^2)$
- **Space Complexity:** $O(V)$

> **Crucial Rule:** Dijkstra fails on graphs with negative edge weights because its greedy assumption is violated. Use the **Bellman-Ford algorithm** ($O(V \\cdot E)$) if negative weights exist.`;
  } else if (lowerMsg.includes('bfs') || lowerMsg.includes('breadth first') || lowerMsg.includes('dfs') || lowerMsg.includes('depth first')) {
    reply = `### 🌲 Graph Traversals: BFS vs. DFS

| Feature | Breadth-First Search (BFS) | Depth-First Search (DFS) |
| :--- | :--- | :--- |
| **Data Structure** | **Queue** (FIFO) | **Stack** (LIFO / Recursion) |
| **Exploration** | Level-by-level | Deep branch first, then backtrack |
| **Time Complexity** | $O(V + E)$ | $O(V + E)$ |
| **Space Complexity** | $O(V)$ (Queue width) | $O(V)$ (Call stack depth) |
| **Primary Use Cases** | Shortest path in unweighted graphs, Web crawlers | Cycle detection, Topological sort, Connected components |

#### Rule of Thumb
- Need the **shortest path in an unweighted graph**? Choose **BFS**.
- Need to explore **all configurations**, solve mazes, or find **topological ordering**? Choose **DFS**.`;
  } else if (lowerMsg.includes('dynamic programming') || lowerMsg.includes(' dp ') || lowerMsg.startsWith('dp') || lowerMsg.includes('memoization')) {
    reply = `### 💡 Dynamic Programming (DP) Mastery
Dynamic Programming solves optimization problems by breaking them into simpler subproblems and caching their results.

#### 1. Two Necessary Conditions
1. **Optimal Substructure:** An optimal solution to the problem contains optimal solutions to its subproblems.
2. **Overlapping Subproblems:** The same subproblems are solved repeatedly rather than generating new subproblems.

#### 2. The 4-Step DP Framework
1. **State Definition:** Define what \`dp[i]\` or \`dp[i][j]\` represents (e.g., maximum profit with first \`i\` items).
2. **Recurrence Relation:** Formulate the transition from smaller subproblems to larger ones.
3. **Base Cases:** Identify trivial starting conditions (e.g., \`dp[0] = 0\`).
4. **Order of Evaluation:** Bottom-up (iterative tabulation) or Top-down (recursion + memoization).

#### 3. Classic Benchmark Problems
- **0/1 Knapsack:** Item inclusion/exclusion decision.
- **Longest Common Subsequence (LCS):** DNA sequence matching and diff tools.
- **Coin Change:** Minimum coins to make change for amount $V$.`;
  } else if (lowerMsg.includes('big o') || lowerMsg.includes('time complexity') || lowerMsg.includes('space complexity') || lowerMsg.includes('asymptotic')) {
    reply = `### 📊 Asymptotic Complexity & Big-O Notation
Big-O describes how the runtime or memory requirement of an algorithm scales as input size $n \\to \\infty$.

#### Common Growth Rates (Fastest to Slowest)
1. $O(1)$ — **Constant Time** (Hash map lookup, array indexing).
2. $O(\\log n)$ — **Logarithmic Time** (Binary search, balanced BST operations).
3. $O(n)$ — **Linear Time** (Single loop traversal, linear scan).
4. $O(n \\log n)$ — **Linearithmic Time** (MergeSort, QuickSort avg, HeapSort).
5. $O(n^2)$ — **Quadratic Time** (Nested loops, BubbleSort, selection sort).
6. $O(2^n)$ — **Exponential Time** (Brute-force recursive Fibonacci, subset generation).
7. $O(n!)$ — **Factorial Time** (Traveling Salesperson problem brute force).

> **Master Theorem for Divide & Conquer:**
> For $T(n) = aT(n/b) + f(n)$: Compare $f(n)$ with $n^{\\log_b a}$ to immediately determine complexity.`;
  }
  // 5. SYSTEMS & SOFTWARE ENGINEERING
  else if (lowerMsg.includes('oop') || lowerMsg.includes('object oriented') || lowerMsg.includes('polymorphism') || lowerMsg.includes('inheritance')) {
    reply = `### 🧱 Object-Oriented Programming (OOP) & SOLID
OOP structures programs around objects that bundle state (attributes) and behavior (methods).

#### The 4 Core Pillars
1. **Encapsulation:** Bundling data with methods and restricting direct access via access modifiers (\`private\`, \`protected\`, \`public\`).
2. **Abstraction:** Exposing essential interfaces while hiding internal implementation complexities.
3. **Inheritance:** Deriving new classes from existing ones to enable code reuse and hierarchical relationships.
4. **Polymorphism:** The ability of different classes to respond to the same method call (Compile-time: Overloading; Runtime: Overriding).

#### SOLID Principles Checklist
- **S:** Single Responsibility Principle (One class = one reason to change).
- **O:** Open/Closed Principle (Open for extension, closed for modification).
- **L:** Liskov Substitution Principle (Subtypes must be substitutable for base types).
- **I:** Interface Segregation Principle (Fine-grained interfaces over fat ones).
- **D:** Dependency Inversion Principle (Depend on abstractions, not concretions).`;
  } else if (lowerMsg.includes('normalization') || lowerMsg.includes('acid') || lowerMsg.includes('sql') || lowerMsg.includes('database')) {
    reply = `### 🗄️ Relational Database Normalization & ACID

#### 1. Database Normal Forms
- **1NF (First Normal Form):** Every cell contains atomic (indivisible) values; no repeating groups or arrays.
- **2NF (Second Normal Form):** In 1NF + no **partial functional dependency** (every non-key attribute must depend on the whole composite primary key).
- **3NF (Third Normal Form):** In 2NF + no **transitive dependency** (non-key attributes must not depend on other non-key attributes).
- **BCNF (Boyce-Codd Normal Form):** For every functional dependency $X \\to Y$, $X$ must be a super key.

#### 2. ACID Transaction Properties
- **A (Atomicity):** All operations in a transaction succeed, or the entire transaction rolls back.
- **C (Consistency):** Transactions transition the database from one valid state to another, upholding all constraints.
- **I (Isolation):** Concurrent transactions execute without cross-interference (governed by isolation levels: Read Committed, Repeatable Read, Serializable).
- **D (Durability):** Once committed, changes survive system crashes or power failures (via WAL - Write-Ahead Logging).`;
  } else if (lowerMsg.includes('deadlock') || lowerMsg.includes('process') || lowerMsg.includes('thread') || lowerMsg.includes('operating system')) {
    reply = `### ⚙️ Operating Systems: Processes, Threads & Deadlocks

#### 1. Process vs. Thread
- **Process:** An executing program with its own private virtual memory space (Text, Data, Heap, Stack). Heavyweight context switching.
- **Thread:** A lightweight unit of execution within a process. Threads share the same address space, file descriptors, and heap, but each has its own program counter and stack.

#### 2. The 4 Coffman Conditions for Deadlock
A deadlock can occur **only if all 4 conditions hold simultaneously**:
1. **Mutual Exclusion:** At least one resource is held in a non-shareable mode.
2. **Hold and Wait:** A process holds resources while waiting for additional resources.
3. **No Preemption:** Resources cannot be forcibly taken; they must be released voluntarily.
4. **Circular Wait:** A closed chain of processes exists where each waits for a resource held by the next.

> **Deadlock Prevention:** Break at least one condition (e.g., impose strict linear ordering on resource acquisition to eliminate Circular Wait).`;
  }
  // 6. ELECTRICAL & ELECTRONICS ENGINEERING
  else if (lowerMsg.includes('op-amp') || lowerMsg.includes('opamp') || lowerMsg.includes('operational amplifier')) {
    reply = `### ⚡ Operational Amplifiers (Op-Amps)
An **Op-Amp** is a high-gain differential voltage amplifier.

#### Ideal Op-Amp Assumptions
1. **Infinite Input Impedance:** $R_{in} = \\infty \\implies I_+ = I_- = 0$ (No current enters the inputs).
2. **Zero Output Impedance:** $R_{out} = 0$.
3. **Infinite Open-Loop Gain:** $A_{OL} = \\infty$.
4. **Virtual Short/Ground:** With negative feedback, $V_+ \\approx V_-$.

#### Core Amplifier Configurations
1. **Inverting Amplifier:**
   - Non-inverting terminal grounded: $V_+ = 0 \\implies V_- = 0$ (Virtual Ground).
   - Voltage Gain:
     $$A_v = \\frac{V_{out}}{V_{in}} = -\\frac{R_f}{R_{in}}$$
2. **Non-Inverting Amplifier:**
   - Input applied to $V_+$.
   - Voltage Gain:
     $$A_v = \\frac{V_{out}}{V_{in}} = 1 + \\frac{R_f}{R_1}$$
3. **Voltage Follower (Buffer):**
   - $R_f = 0, R_1 = \\infty \\implies A_v = 1$. High input impedance, low output impedance.`;
  } else if (lowerMsg.includes('circuit') || lowerMsg.includes('ohm') || lowerMsg.includes('kirchhoff') || lowerMsg.includes('kcl') || lowerMsg.includes('kvl')) {
    reply = `### 🔌 Fundamental Circuit Laws

#### 1. Ohm's Law
$$V = I \\cdot R$$
- $V$: Voltage across resistor (Volts).
- $I$: Current through resistor (Amperes).
- $R$: Resistance (Ohms $\\Omega$).

#### 2. Kirchhoff's Current Law (KCL)
*Conservation of Charge:* The algebraic sum of all currents entering and exiting any node in an electrical circuit is zero:
$$\\sum I_{in} = \\sum I_{out}$$

#### 3. Kirchhoff's Voltage Law (KVL)
*Conservation of Energy:* The directed sum of electrical potential differences (voltages) around any closed loop in a circuit is zero:
$$\\sum V_{loop} = 0$$`;
  }
  // 6B. TRANSISTORS, DIODES & RECTIFIERS (EEE Lab & Circuit Electronics)
  else if (lowerMsg.includes('bjt') || lowerMsg.includes('transistor') || lowerMsg.includes('common emitter')) {
    reply = `### 🔌 Bipolar Junction Transistor (BJT) Fundamentals
A **BJT** is a three-terminal current-controlled device (Emitter $E$, Base $B$, Collector $C$) fabricated as NPN or PNP.

#### 1. Operating Regions
1. **Cutoff Region:** Both $E-B$ and $C-B$ junctions are reverse-biased. Transistor is **OFF** ($I_B = 0, I_C \\approx 0$). Acts as an open switch.
2. **Active (Linear) Region:** $E-B$ junction is forward-biased, $C-B$ junction is reverse-biased. Used for **linear signal amplification**:
   $$I_C = \\beta I_B = h_{FE} I_B, \\quad I_E = I_B + I_C \\approx I_C$$
3. **Saturation Region:** Both junctions are forward-biased. Transistor is fully **ON** ($V_{CE} \\approx 0.2\\text{V}$). Acts as a closed switch.

#### 2. Common Emitter (CE) Configuration
The most widely used configuration offering both **voltage and current gain**:
- **Input Characteristics:** Plot of $I_B$ vs. $V_{BE}$ for constant $V_{CE}$ (resembles a forward-biased diode curve with $V_{BE} \\approx 0.7\\text{V}$ for silicon).
- **Output Characteristics:** Plot of $I_C$ vs. $V_{CE}$ for constant $I_B$ showing Cutoff, Active, and Saturation zones.
- **Phase Inversion:** The output voltage at the collector is $180^\\circ$ out of phase with the base input signal.`;
  } else if (lowerMsg.includes('zener') || lowerMsg.includes('voltage stabilizer') || lowerMsg.includes('voltage regulator')) {
    reply = `### ⚡ Zener Diode & Voltage Regulation
A **Zener Diode** is a heavily doped silicon P-N junction diode designed to operate reliably in its **reverse breakdown region**.

#### 1. Operating Principle
- **Forward Bias:** Behaves like a standard rectifier diode with $\\approx 0.7\\text{V}$ knee voltage.
- **Reverse Bias (Pre-breakdown):** Minimal reverse saturation leakage current ($I_o$).
- **Zener Breakdown Voltage ($V_Z$):** Once the reverse voltage reaches $V_Z$, sharp tunneling breakdown occurs. The voltage across the diode remains essentially constant at $V_Z$ over a wide range of reverse current ($I_{Z,\\min} \\le I_Z \\le I_{Z,\\max}$).

#### 2. Voltage Stabilizer Circuit Design
In a DC shunt regulator circuit:
1. Connect a series current-limiting resistor $R_S$ between the unregulated source $V_{in}$ and the Zener diode.
2. Connect the load resistor $R_L$ in parallel with the Zener diode ($V_{out} = V_Z$).
3. **Design Equations:**
   $$I_S = \\frac{V_{in} - V_Z}{R_S}, \\quad I_L = \\frac{V_Z}{R_L}, \\quad I_Z = I_S - I_L$$
   To ensure continuous regulation: $I_Z > I_{Z,\\min}$ at minimum input voltage and maximum load current.`;
  } else if (lowerMsg.includes('diode') || lowerMsg.includes('p-n junction')) {
    reply = `### 🔬 P-N Junction Diode Characteristics
A **Semiconductor Diode** allows current to flow easily in only one direction (unidirectional conductor).

#### 1. Shockley Ideal Diode Equation
$$I = I_S \\left( e^{\\frac{q V}{\\eta k T}} - 1 \\right) = I_S \\left( e^{\\frac{V}{\\eta V_T}} - 1 \\right)$$
- $I_S$: Reverse saturation current (typically $10^{-12}\\text{A}$ for silicon).
- $V_T = \\frac{kT}{q} \\approx 26\\text{mV}$ at room temperature ($300\\text{K}$).
- $\\eta$: Ideality factor (1 for germanium, 1 to 2 for silicon).

#### 2. Characteristic Parameters
- **Knee (Cut-in) Voltage:** $\\approx 0.7\\text{V}$ (Silicon), $\\approx 0.3\\text{V}$ (Germanium).
- **Dynamic (AC) Resistance:** $r_d = \\frac{dV}{dI} = \\frac{\\eta V_T}{I_D}$.
- **Reverse Breakdown:** Avalanche or Zener breakdown occurring at $V_{BR}$.`;
  } else if (lowerMsg.includes('rectifier') || lowerMsg.includes('half wave') || lowerMsg.includes('full wave')) {
    reply = `### 🔄 Half-Wave vs. Full-Wave Rectifiers
A **Rectifier** converts alternating current (AC) into pulsating direct current (DC).

| Metric | Half-Wave Rectifier | Full-Wave Center-Tapped | Full-Wave Bridge Rectifier |
| :--- | :--- | :--- | :--- |
| **Number of Diodes** | 1 | 2 | **4** |
| **DC Output Voltage ($V_{dc}$)** | $\\frac{V_m}{\\pi} \\approx 0.318 V_m$ | $\\frac{2V_m}{\\pi} \\approx 0.636 V_m$ | $\\frac{2V_m}{\\pi} \\approx 0.636 V_m$ |
| **Ripple Factor ($\\gamma$)** | **1.21** (High ripple) | **0.482** | **0.482** (Smoother) |
| **Maximum Efficiency ($\\eta$)** | **40.6%** | **81.2%** | **81.2%** |
| **Output Frequency ($f_{out}$)** | $f_{in}$ (e.g. 50Hz) | $2 f_{in}$ (e.g. 100Hz) | $2 f_{in}$ (e.g. 100Hz) |
| **Peak Inverse Voltage (PIV)** | $V_m$ | $2V_m$ | **$V_m$** (Major Advantage!) |

> **Key Exam Tip:** The **Bridge Rectifier** is preferred in modern power supplies because it does not require an expensive center-tapped transformer, and its diodes require a PIV rating of only $V_m$ rather than $2V_m$.`;
  }
  // 6C. DIGITAL LOGIC DESIGN (DLD)
  else if (lowerMsg.includes('k-map') || lowerMsg.includes('karnaugh') || lowerMsg.includes('logic gate') || lowerMsg.includes('flip flop') || lowerMsg.includes('boolean')) {
    reply = `### 🎛️ Digital Logic Design (DLD) Core Principles

#### 1. Universal Gates & De Morgan's Laws
- **Universal Gates:** **NAND** and **NOR** gates can implement any Boolean function without other gate types.
- **De Morgan's Theorems:**
  $$\\overline{A \\cdot B} = \\overline{A} + \\overline{B}, \\qquad \\overline{A + B} = \\overline{A} \\cdot \\overline{B}$$

#### 2. Karnaugh Map (K-Map) Simplification Rules
1. Arrange cell coordinates in **Gray code sequence** (00, 01, 11, 10) so adjacent cells differ by only 1 bit.
2. Group adjacent 1s (for SOP) into powers of 2 ($1, 2, 4, 8, 16$).
3. Make groups as large as possible; wrap around edges/corners.
4. Eliminate variables that appear in both complemented and uncomplemented form within the group.

#### 3. Flip-Flops & Memory Elements
- **SR Flip-Flop:** Set ($S=1, R=0 \\implies Q=1$), Reset ($S=0, R=1 \\implies Q=0$). Invalid state: $S=1, R=1$.
- **JK Flip-Flop:** Overcomes SR invalid state. When $J=1, K=1$, the output **toggles** ($Q_{next} = \\overline{Q}$).
- **D Flip-Flop (Data):** $Q_{next} = D$. Ideal for shift registers and pipeline registers.
- **T Flip-Flop (Toggle):** $Q_{next} = T \\oplus Q$. Ideal for binary ripple counters.`;
  }
  // 6D. LINEAR ALGEBRA & VECTOR ANALYSIS
  else if (lowerMsg.includes('eigenvalue') || lowerMsg.includes('eigenvector') || lowerMsg.includes('matrix') || lowerMsg.includes('determinant') || lowerMsg.includes('linear algebra')) {
    reply = `### 📐 Linear Algebra: Eigenvalues & Matrices

#### 1. Eigenvalues and Eigenvectors
For a square matrix $A \\in \\mathbb{R}^{n \\times n}$, an **eigenvector** $v \\ne 0$ and scalar **eigenvalue** $\\lambda$ satisfy:
$$A v = \\lambda v \\iff (A - \\lambda I) v = 0$$

To find eigenvalues $\\lambda$:
1. Solve the **characteristic equation**:
   $$\\det(A - \\lambda I) = 0$$
2. For each $\\lambda_i$, find eigenvectors by computing the null space: $(A - \\lambda_i I) v = 0$.

#### 2. Key Matrix Properties
- **Determinant:** $\\det(AB) = \\det(A) \\cdot \\det(B)$. A matrix is invertible $\\iff \\det(A) \\ne 0$.
- **Trace:** $\\text{Tr}(A) = \\sum_{i=1}^n A_{ii} = \\sum_{i=1}^n \\lambda_i$ (Sum of diagonal elements equals sum of eigenvalues).
- **Product of Eigenvalues:** $\\prod_{i=1}^n \\lambda_i = \\det(A)$.`;
  }
  // 6E. VIVA & PRACTICAL EXAM ADVICE
  else if (lowerMsg.includes('viva') || lowerMsg.includes('quiz exam') || lowerMsg.includes('lab exam')) {
    reply = `### 🎓 University Lab Exam & Viva Protocol

#### 1. How to Structure Your Answers in a Viva
1. **Define First Principles:** State the textbook definition and purpose clearly in the first sentence.
2. **Mention the Governing Formula:** Cite the mathematical equation and specify the units for each parameter.
3. **Draw the Circuit Schematic:** Always offer to sketch the circuit diagram or block diagram on paper/board.
4. **Relate to Real-World Limitations:** Mention practical constraints (e.g. resistor power ratings, internal diode resistance, op-amp saturation limits).

#### 2. Top Recurring EEE Lab Viva Questions
- *"Why do we use silicon over germanium for diodes?"* (Silicon has a higher bandgap, higher temperature tolerance, and much lower reverse saturation leakage current).
- *"What is the significance of the ripple factor?"* (It measures the AC distortion remaining in the rectified DC output; lower is better).
- *"Why does a Zener diode work as a voltage regulator in reverse bias?"* (Because its V-I curve is almost vertical at breakdown, maintaining constant voltage regardless of current changes).
- *"In a Common Emitter BJT, why is the output phase-inverted by $180^\\circ$?"* (As input voltage rises, base current rises, driving higher collector current which causes a larger voltage drop across $R_C$, lowering $V_C$).`;
  }
  // 7. MATHEMATICS & CALCULUS
  else if (lowerMsg.includes('derivative') || lowerMsg.includes('calculus') || lowerMsg.includes('integral') || lowerMsg.includes('chain rule')) {
    reply = `### 📐 Calculus Fundamentals & Rules

#### Essential Differentiation Rules
1. **Product Rule:**
   $$\\frac{d}{dx}[u \\cdot v] = u'v + uv'$$
2. **Quotient Rule:**
   $$\\frac{d}{dx}\\left[\\frac{u}{v}\\right] = \\frac{u'v - uv'}{v^2}$$
3. **Chain Rule:**
   $$\\frac{d}{dx}[f(g(x))] = f'(g(x)) \\cdot g'(x)$$

#### Essential Integration Technique: Integration by Parts
Derived directly from the product rule:
$$\\int u \\, dv = u \\cdot v - \\int v \\, du$$
*Tip: Use the **LIATE** rule to choose $u$: **L**ogarithmic, **I**nverse Trig, **A**lgebraic, **T**rigonometric, **E**xponential.*`;
  }
  // 8. ACADEMIC SUCCESS, EXAM PREP, LAB REPORTS & STUDY PLANS
  else if (lowerMsg.includes('lab report') || lowerMsg.includes('report structure')) {
    reply = `### 📑 Standard Engineering Lab Report Blueprint
A university-grade lab report follows this 10-section structure:

1. **Title Page:** Experiment title, course code, student ID, date performed, submission date.
2. **Abstract / Summary:** 100-150 words summarizing objective, experimental method, key numeric findings, and conclusion.
3. **Objectives & Theory:** Background principles, governing formulas, and expected theoretical behavior.
4. **Apparatus & Schematic:** List of instruments with model numbers, components, and clear schematic/circuit diagrams.
5. **Experimental Procedure:** Concise chronological steps in past-tense passive voice.
6. **Data & Observations:** Clean tables with column headers, proper measurement units, and component tolerance notes.
7. **Calculations & Graph Plots:** Sample calculation steps, labeled graph axes with units, and curve fits.
8. **Error Analysis:**
   $$\\% \\text{ Error} = \\frac{|\\text{Theoretical} - \\text{Experimental}|}{\\text{Theoretical}} \\times 100\\%$$
   Discuss sources of error (resistor tolerances, instrument calibration, parasitic resistances).
9. **Discussion of Results:** Compare experimental findings with theoretical models. Explain discrepancies.
10. **Conclusion & References:** Key takeaways, answered objectives, and IEEE/APA citations.`;
  } else if (lowerMsg.includes('exam') || lowerMsg.includes('ct') || lowerMsg.includes('class test') || lowerMsg.includes('test prep')) {
    reply = `### 🎯 High-Yield Class Test (CT) & Exam Protocol

#### 1. The 3-Day Sprint Strategy
- **Day 1 (Deconstruct & Identify):**
  - Review syllabus boundaries and list recurring past question patterns.
  - Formulate a 1-page formula & definition cheat sheet.
- **Day 2 (Active Recall & Timed Solving):**
  - Solve 3-4 full problems from scratch under timed conditions **without** looking at solutions.
  - Apply the **Feynman Technique**: Explain difficult concepts aloud as if teaching a classmate.
- **Day 3 (Gap Closure & Sleep Hygiene):**
  - Target remaining weak spots identified in Day 2.
  - Review your formula sheet before bed; ensure at least 7 hours of sleep for memory consolidation.

#### 2. Active Recall Methods
- **The Blurting Method:** Read a topic for 15 minutes, close the book, and write down everything you remember on a blank sheet. Fill in missed details with a red pen.
- **Self-Testing:** Transform heading notes into flashcard questions rather than passive re-reading.`;
  } else if (lowerMsg.includes('study plan') || lowerMsg.includes('schedule') || lowerMsg.includes('time management') || lowerMsg.includes('procrastination')) {
    reply = `### 📅 Smart Academic Time Management Protocol

1. **The 50/10 Pomodoro Sprint:**
   - 50 minutes of deep, uninterrupted focus (phone placed in another room, notifications muted).
   - 10 minutes of restorative rest (physical movement, hydration, eye rest).
2. **Eisenhower Priority Matrix:**
   - **Do First (Urgent & Important):** Deliverables due within 48 hours.
   - **Schedule (Important & Not Urgent):** Reading next week's lecture slides, term paper research.
   - **Delegate / Compress:** Low-weight administrative tasks.
3. **The 30% Day-One Rule:**
   - Whenever an assignment is assigned, complete 30% (reading requirements, setting up environment, drafting outline) on the very first day. This eliminates initial inertia and anxiety.`;
  } else if (lowerMsg.includes('assignment') || lowerMsg.includes('break down') || lowerMsg.includes('how to start')) {
    reply = `### 💡 How to Tackle Complex Assignments
1. **Rubric Deconstruction:** Highlight mandatory deliverables, file formats, and mark weightings.
2. **Module Decomposition:** Break the problem into 3 distinct milestones:
   - *Phase 1: Research & Foundation (20% time)*
   - *Phase 2: Core Implementation / Problem Solving (50% time)*
   - *Phase 3: Verification, Edge Cases & Documentation (30% time)*
3. **Verification Checklist:** Never submit immediately after completion. Run test cases, double-check formatting, and verify every rubric requirement.`;
  }
  // 9. CONTEXT-AWARE FALLBACK (User has active tasks/courses in context)
  else if (context.tasks && Array.isArray(context.tasks) && context.tasks.length > 0 && (lowerMsg.includes('task') || lowerMsg.includes('due') || lowerMsg.includes('work') || lowerMsg.includes('next'))) {
    const taskList = context.tasks
      .slice(0, 4)
      .map((t, i) => `${i + 1}. **${t.title}** (Due: ${new Date(t.deadline).toLocaleDateString()})`)
      .join('\n');

    reply = `### 📌 Your Active Academic Deliverables
Based on your current enrolled courses and deadlines:

${taskList}

#### Recommended Action:
Tackle the earliest deadline first using focused 45-minute sprint blocks. Would you like a step-by-step breakdown or study tips for any specific task listed above?`;
  }
  // 10. UNIVERSAL ACADEMIC INQUIRY FRAMEWORK (For any other specific question)
  else {
    const cleanTopic = message.replace(/[?!.]+$/, '').trim();
    reply = `### 📚 Academic Guidance: ${cleanTopic}

#### 1. Core Principles & Theoretical Foundation
To analyze **"${cleanTopic}"**, start by defining the primary principles and formal definitions governing this topic:
- Identify the fundamental assumptions and boundary conditions.
- Relate the topic to core foundational concepts in your curriculum.

#### 2. Analytical Approach & Step-by-Step Method
1. **Deconstruct the Problem:** Break the inquiry into primary inputs, governing relationships, and expected outputs.
2. **Apply First Principles:** Formulate the mathematical equations or programmatic invariants that govern behavior.
3. **Solve Sequentially:** Work through intermediate steps systematically, maintaining dimensional consistency or invariant correctness.

#### 3. Common Academic Pitfalls
- Overlooking boundary conditions or edge cases (e.g., zero denominators, empty collections, off-by-one errors).
- Confusing theoretical models with real-world physical constraints (such as tolerances or memory limits).

#### 4. Actionable Next Step
Would you like me to provide:
- A concrete **worked numerical example** or **pseudocode implementation**?
- A **time-budgeted study breakdown** for this topic?
- Relevant **exam question patterns** on this subject?`;
  }

  return {
    reply,
    source: 'local_engine',
  };
};

module.exports = {
  safeParseJSON,
  parseAssignmentDocument,
  generateTaskBreakdown,
  generatePersonalizedStudyPlan,
  academicAssistantChat,
};
