import { Request, Response, NextFunction } from 'express';
import { AdminService } from '../services/admin.service';
import { createAppError } from '../middleware/errorHandler';

export class AdminController {
  /**
   * POST /api/v1/admin/students
   */
  public static async createStudent(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const {
        username,
        email,
        full_name,
        fullName,
        temporary_password,
        temporaryPassword,
      } = req.body;

      const result = await AdminService.createStudent(
        {
          username,
          email,
          fullName: fullName || full_name,
          temporaryPassword: temporaryPassword || temporary_password,
        },
        req.user.id
      );

      res.status(201).json({
        success: true,
        message: 'Student account created successfully',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/admin/students
   */
  public static async listStudents(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { page, limit, search, is_active, isActive } = req.query;

      const result = await AdminService.listStudents({
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        search: search as string,
        isActive: isActive !== undefined ? isActive === 'true' : is_active !== undefined ? is_active === 'true' : undefined,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/v1/admin/students/:id
   */
  public static async deleteStudent(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const { hard_delete, hardDelete, reason } = req.body;

      const result = await AdminService.deleteStudent(id, req.user.id, {
        hardDelete: hardDelete ?? hard_delete,
        reason,
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/admin/submissions/:id/adjust-score
   */
  public static async adjustSubmissionScore(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const { new_score, newScore, reason } = req.body;

      const result = await AdminService.adjustSubmissionScore(
        id,
        req.user.id,
        {
          newScore: Number(newScore ?? new_score),
          reason,
        }
      );

      res.status(200).json({
        success: true,
        message: 'Submission score adjusted successfully',
        submission: result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/admin/audit-logs
   */
  public static async getAuditLogs(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { page, limit, action, resource_type, resourceType } = req.query;

      const result = await AdminService.getAuditLogs({
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        action: action as string,
        resourceType: (resourceType || resource_type) as string,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
}
