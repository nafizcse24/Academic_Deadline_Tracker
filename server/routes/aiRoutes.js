const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const {
  parseDocument,
  getDrafts,
  getDraft,
  updateDraft,
  approveDraft,
  deleteDraft,
  breakdownTask,
  getStudyPlan,
  academicAssistant,
} = require('../controllers/aiController');

// All AI routes require user authentication
router.use(protect);

// ─── ADMIN-ONLY AI WORKFLOWS (Strict RBAC) ───────────────────────────────────
// Students are blocked immediately (403 Forbidden).
// AI outputs remain drafts until explicitly reviewed and approved by an Admin.
router.post('/parse-document', requireAdmin, parseDocument);
router.get('/drafts', requireAdmin, getDrafts);
router.get('/drafts/:id', requireAdmin, getDraft);
router.put('/drafts/:id', requireAdmin, updateDraft);
router.post('/drafts/:id/approve', requireAdmin, approveDraft);
router.delete('/drafts/:id', requireAdmin, deleteDraft);

// ─── STUDENT & ADMIN ACADEMIC ASSISTANCE ─────────────────────────────────────
// Students may access study suggestions, task breakdowns, and Q&A assistance.
// These endpoints can NEVER modify or create official academic tasks.
router.get('/study-plan', getStudyPlan);
router.post('/breakdown-task', breakdownTask);
router.post('/academic-assistant', academicAssistant);

module.exports = router;
