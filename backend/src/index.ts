import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import 'express-async-errors';
import dotenv from 'dotenv';
import { logger } from './config/logger';
import { sequelize } from './config/database';
import { errorHandler, AppError } from './middleware/errorHandler';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// MIDDLEWARE
// ============================================================

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  logger.info(`${req.method} ${req.path}`, { userId: (req as any).user?.id });
  next();
});

// ============================================================
// ROUTES
// ============================================================

app.get('/api/v1/health', (req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Auth routes (will be added in Phase 2b)
// app.use('/api/v1/auth', authRoutes);
// app.use('/api/v1/questions', questionRoutes);
// app.use('/api/v1/quizzes', quizRoutes);
// app.use('/api/v1/submissions', submissionRoutes);
// app.use('/api/v1/students', studentRoutes);
// app.use('/api/v1/admin', adminRoutes);

// 404 handler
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
// SERVER START
// ============================================================

const startServer = async (): Promise<void> => {
  try {
    // Test database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    // Sync models (development only - use migrations in production)
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: false });
      logger.info('Database models synchronized');
    }

    app.listen(PORT, () => {
      logger.info(
        `✅ Server running on port ${PORT} in ${process.env.NODE_ENV} mode`
      );
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;

