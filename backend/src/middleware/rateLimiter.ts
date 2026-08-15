import { Request, Response, NextFunction } from 'express';
import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';

interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  keyGenerator?: (req: Request) => string;
  message?: string;
}

/**
 * Creates a standardized JSON 429 rate limiter with the shared
 * `{ error_code, message }` response shape required by the spec.
 */
const createRateLimiter = (options: RateLimiterOptions): RateLimitRequestHandler => {
  const { windowMs, limit, keyGenerator, message } = options;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator:
      keyGenerator ?? ((req: Request): string => req.ip ?? 'unknown'),
    handler: (req: Request, res: Response, _next: NextFunction): void => {
      res.status(429).json({
        error_code: 'RATE_LIMITED',
        message:
          message ?? 'Too many requests, please try again later.',
      });
    },
  });
};

const keyByUser = (req: Request): string => req.user?.id ?? req.ip ?? 'unknown';

// POST /auth/login: 10 attempts per username (or IP) per 15 minutes -> lockout
export const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req: Request) =>
    String(req.body?.username ?? req.ip ?? 'unknown'),
  message: 'Account locked. Please try again in 15 minutes.',
});

// POST /auth/register: 30 requests per IP per hour (relaxed in development)
export const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: process.env.NODE_ENV === 'production' ? 30 : 100,
  message: 'Too many registration attempts. Please try again later.',
});

// POST /quizzes/:quizId/submit: 10 requests per student per minute
export const submitLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: keyByUser,
  message: 'Too many submissions. Please wait a minute and retry.',
});

// POST /questions/import: 1 request per admin per minute (file upload is expensive)
export const importLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 1,
  keyGenerator: keyByUser,
  message: 'Import rate limit reached. Please wait a minute and retry.',
});

// GET /students/:id/quiz-history: 100 requests per student per minute
export const historyLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 100,
  keyGenerator: keyByUser,
});

// Global API fallback: 300 requests per IP per minute
export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 300,
});
