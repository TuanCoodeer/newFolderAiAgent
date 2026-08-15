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
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Internal server error';

  logger.error(`[${code}] ${message}`, {
    path: req.path,
    method: req.method,
    userId: (req as any).user?.id,
    details: err.details,
  });

  res.status(status).json({
    error_code: code,
    message,
    ...(process.env.NODE_ENV === 'development' && { details: err.details }),
  });
};
