const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Attempt initial DB connection when running locally; serverless routes also await connectDB()
if (!process.env.VERCEL) {
  connectDB();
}

const app = express();
app.set('trust proxy', 1);

// --------------- Security Hardening ---------------
// Disable X-Powered-By to prevent framework fingerprinting
app.disable('x-powered-by');

// Standard HTTP Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Configure CORS origin whitelist
const clientOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  ...clientOrigins,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://localhost:5001',
];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile apps, curl, internal server calls)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // Disallow untrusted origins
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Skip-Rate-Limit'],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// --------------- Routes ---------------
const authRoutes         = require('./routes/authRoutes');
const courseRoutes       = require('./routes/courseRoutes');
const taskRoutes         = require('./routes/taskRoutes');
const questionRoutes     = require('./routes/questionRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const userRoutes         = require('./routes/userRoutes');
const adminLogRoutes     = require('./routes/adminLogRoutes');
const progressRoutes     = require('./routes/progressRoutes');
const adminStatsRoutes   = require('./routes/adminStatsRoutes');
const analyticsRoutes    = require('./routes/analyticsRoutes');
const aiRoutes           = require('./routes/aiRoutes');

// Root & Health check (works even if DB is disconnected so diagnostics remain visible)
const buildHealthPayload = async () => {
  let dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  let dbError = null;
  if (dbStatus !== 'connected') {
    try {
      await connectDB();
      dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    } catch (err) {
      dbError = err.message;
    }
  }
  return {
    status: 'ok',
    message: 'Student Academic Tracker API is running',
    database: dbStatus,
    ...(dbError ? { databaseError: dbError } : {}),
    env: {
      mongodbUriSet: Boolean(process.env.MONGODB_URI),
      jwtSecretSet: Boolean(process.env.JWT_SECRET),
      clientUrlSet: Boolean(process.env.CLIENT_URL),
    },
    timestamp: new Date().toISOString(),
  };
};

app.get('/', async (req, res) => {
  res.json(await buildHealthPayload());
});

app.get('/api/health', async (req, res) => {
  res.json(await buildHealthPayload());
});

// Ensure MongoDB connection before handling API resource requests
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable',
      details: err.message,
    });
  }
});

// Authentication routes (public with rate limiting)
app.use('/api/auth', authRoutes);

// Resource routes — each file enforces its own protect / requireAdmin chain
app.use('/api/courses',       courseRoutes);
app.use('/api/tasks',         taskRoutes);
app.use('/api/progress',      progressRoutes);       // student personal progress
app.use('/api/questions',     questionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users',         userRoutes);          // admin only
app.use('/api/admin/logs',    adminLogRoutes);       // admin only
app.use('/api/admin/stats',   adminStatsRoutes);      // admin statistics API
app.use('/api/analytics',     analyticsRoutes);      // dedicated analytics API
app.use('/api/ai',            aiRoutes);             // AI parsing & academic assistance

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Resource not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler & Mongoose Cast/Validation Guards
app.use((err, req, res, next) => {
  // Handle Mongoose / MongoDB CastError (invalid ObjectId format)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid identifier format '${err.value}'`,
    });
  }

  // Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Authentication failed: Invalid or expired token',
    });
  }

  // Handle Body parser SyntaxError (e.g. malformed JSON body)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON payload in request body',
    });
  }

  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

// --------------- Start Server ---------------
const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
