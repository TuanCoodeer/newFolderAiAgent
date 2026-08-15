import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';

export interface AppError extends Error {
  status?: number;
  code?: string;
  details?: Record<string, any>;
}

export const createAppError = (
  status: number,
  code: string,
  message: string,
  details?: Record<string, any>
): AppError => {
  const err: AppError = new Error(message);
  err.status = status;
  err.code = code;
  if (details) {
    err.details = details;
  }
  return err;
};

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const status = err.status || (err.name?.includes('Sequelize') ? 500 : 500);
  const code = err.code || err.name || 'INTERNAL_ERROR';
  
  // Extract specific message from Sequelize errors if present
  const dbDetail = err.original?.message || err.parent?.message;
  const message = dbDetail ? `Database Error: ${dbDetail}` : err.message || 'Internal server error';

  logger.error(`[${code}] ${message}`, {
    path: req.path,
    method: req.method,
    userId: (req as any).user?.id,
    stack: err.stack,
    details: err.details,
  });

  res.status(status).json({
    error_code: code,
    message,
    details: err.details || (dbDetail ? { dbError: dbDetail } : undefined),
  });
};
