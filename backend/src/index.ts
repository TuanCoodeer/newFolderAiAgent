import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import 'express-async-errors';
import dotenv from 'dotenv';
import { logger } from './config/logger';
import { sequelize } from './config/database';
import { errorHandler, AppError } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimiter';

// Import route modules
import authRoutes from './routes/auth.routes';
import questionRoutes from './routes/question.routes';
import quizRoutes from './routes/quiz.routes';
import submissionRoutes from './routes/submission.routes';
import studentRoutes from './routes/student.routes';
import adminRoutes from './routes/admin.routes';

dotenv.config();

export const app: Express = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// SECURITY & PARSING MIDDLEWARE
// ============================================================

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',')
      : true,
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Global API rate limiter
app.use('/api', apiLimiter);

// Request logging middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  logger.info(`${req.method} ${req.path}`, {
    userId: (req as Request & { user?: { id?: string } }).user?.id,
  });
  next();
});

// ============================================================
// ROUTES
// ============================================================

const router = express.Router();

// Health check endpoint
router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Domain routes
router.use('/auth', authRoutes);
router.use('/questions', questionRoutes);
router.use('/quizzes', quizRoutes);
router.use('/quizzes', submissionRoutes);
router.use('/students', studentRoutes);
router.use('/admin', adminRoutes);

// Mount router with both /api/v1 and root prefixes for Vercel Serverless compatibility
app.use('/api/v1', router);
app.use('/v1', router);
app.use('/api', router);
app.use('/', router);

// 404 Not Found Handler
app.use((_req: Request, _res: Response) => {
  const err: AppError = new Error('Route not found');
  err.status = 404;
  err.code = 'NOT_FOUND';
  throw err;
});

// ============================================================
// ERROR HANDLING MIDDLEWARE
// ============================================================

app.use(errorHandler);

// ============================================================
// SERVER START (Conditional for test suites)
// ============================================================

export const startServer = async (): Promise<void> => {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: false });
      logger.info('Database models synchronized');
    }

    if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
      app.listen(PORT, () => {
        logger.info(
          `✅ Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`
        );
      });
    }
  } catch (error) {
    logger.error('Failed to start server:', error);
    if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
      process.exit(1);
    }
  }
};

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  startServer();
}

export default app;
