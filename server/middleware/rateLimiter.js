/**
 * In-memory sliding-window rate limiter middleware.
 * Prevents credential stuffing, brute-force attacks, and DoS without external Redis dependencies.
 */

const createRateLimiter = ({
  windowMs = 15 * 60 * 1000, // 15 minutes default
  max = 100,                 // Max requests per window
  message = 'Too many requests from this IP, please try again later.',
  statusCode = 429,
} = {}) => {
  // Store: Map<ip, Array<timestamp>>
  const hits = new Map();

  // Periodic cleanup of stale timestamps every 5 minutes to prevent memory leaks
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [ip, timestamps] of hits.entries()) {
      const valid = timestamps.filter((t) => now - t < windowMs);
      if (valid.length === 0) {
        hits.delete(ip);
      } else {
        hits.set(ip, valid);
      }
    }
  }, 5 * 60 * 1000);

  // Unref so cleanup interval does not block process shutdown/tests
  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  return (req, res, next) => {
    // In local development or test suites, allow skipping rate limits when x-skip-rate-limit is set
    const isLocal = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip || '');
    if ((isLocal || process.env.NODE_ENV !== 'production') && req.headers['x-skip-rate-limit'] === 'true') {
      return next();
    }

    const ip =
      req.ip ||
      req.headers['x-forwarded-for']?.split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'unknown';

    const now = Date.now();
    const timestamps = hits.get(ip) || [];

    // Filter out timestamps outside the current sliding window
    const recentHits = timestamps.filter((t) => now - t < windowMs);

    if (recentHits.length >= max) {
      const oldestHit = recentHits[0];
      const resetTimeMs = windowMs - (now - oldestHit);
      const retryAfterSeconds = Math.ceil(resetTimeMs / 1000);

      res.setHeader('Retry-After', retryAfterSeconds);
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', 0);
      res.setHeader('X-RateLimit-Reset', Math.ceil((oldestHit + windowMs) / 1000));

      return res.status(statusCode).json({
        success: false,
        message,
        retryAfterSeconds,
      });
    }

    // Record this hit
    recentHits.push(now);
    hits.set(ip, recentHits);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - recentHits.length));

    next();
  };
};

// Dedicated limiter for login endpoint (brute force & credential stuffing protection)
// Max 10 attempts per 15 minutes per IP
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. For security reasons, please wait 15 minutes before trying again.',
});

// Dedicated limiter for user registration (spam account creation protection)
// Max 15 registrations per hour per IP
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: 'Account creation rate limit reached. Please wait an hour before attempting to register another account.',
});

module.exports = {
  createRateLimiter,
  loginLimiter,
  registerLimiter,
};
