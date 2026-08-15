import { Request, Response, NextFunction, RequestHandler } from 'express';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../config/logger';

export interface AuditEntry {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  changes: Record<string, unknown>;
  reason?: string;
}

/**
 * Persists an audit log row. Used for security-relevant actions
 * (CREATE_USER, DELETE_ACCOUNT, MODIFY_SCORE, DELETE_QUIZ, ...).
 */
export const writeAuditLog = async (entry: AuditEntry): Promise<void> => {
  // Sequelize's attribute inference types JSONB as `any`; cast keeps callers
  // strongly typed while satisfying Model.create's param shape.
  await AuditLog.create(entry as any);
};

export interface AuditOptions {
  action: string;
  resourceType: string;
  getResourceId?: (req: Request, res: Response) => string | undefined;
  getChanges?: (req: Request, res: Response) => Record<string, unknown>;
  getReason?: (req: Request, res: Response) => string | undefined;
}

/**
 * Middleware factory. After a successful 2xx response, writes an audit log
 * row using the authenticated user as actor. Resource metadata is derived
 * from the request/response via the provided accessors (e.g., res.locals).
 * Failures are logged but never break the request flow.
 */
export const audit = (options: AuditOptions): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.on('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return;
      }
      const actorId = req.user?.id;
      const resourceId = options.getResourceId?.(req, res);
      if (!actorId || !resourceId) {
        return;
      }
      writeAuditLog({
        actorId,
        action: options.action,
        resourceType: options.resourceType,
        resourceId,
        changes: options.getChanges?.(req, res) ?? {},
        reason: options.getReason?.(req, res),
      }).catch((err: Error) => {
        logger.error(`Audit log write failed for ${options.action}`, {
          error: err.message,
        });
      });
    });
    next();
  };
};
