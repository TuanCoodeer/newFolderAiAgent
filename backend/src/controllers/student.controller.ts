import { Request, Response, NextFunction } from 'express';
import { StudentService } from '../services/student.service';
import { createAppError } from '../middleware/errorHandler';

export class StudentController {
  /**
   * GET /api/v1/students/:id/quiz-history
   */
  public static async getQuizHistory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const { page, limit } = req.query;

      const result = await StudentService.getQuizHistory(
        id,
        { id: req.user.id, role: req.user.role },
        {
          page: page ? parseInt(page as string, 10) : 1,
          limit: limit ? parseInt(limit as string, 10) : 20,
        }
      );

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/students/:id/quiz-history/:attemptId
   */
  public static async getAttemptDetail(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id, attemptId } = req.params;
      const result = await StudentService.getAttemptDetail(
        id,
        attemptId,
        { id: req.user.id, role: req.user.role }
      );

      res.status(200).json({
        success: true,
        attempt: result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/students/:id
   */
  public static async getProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const profile = await StudentService.getProfile(id, {
        id: req.user.id,
        role: req.user.role,
      });

      res.status(200).json({
        success: true,
        profile,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/students/:id
   */
  public static async updateProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const { full_name, fullName, email } = req.body;

      const profile = await StudentService.updateProfile(
        id,
        { id: req.user.id, role: req.user.role },
        {
          fullName: fullName || full_name,
          email,
        }
      );

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        profile,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/students/:id/password
   */
  public static async changePassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const {
        old_password,
        oldPassword,
        new_password,
        newPassword,
        confirm_password,
        confirmPassword,
      } = req.body;

      const result = await StudentService.changePassword(
        id,
        { id: req.user.id, role: req.user.role },
        {
          oldPassword: oldPassword || old_password,
          newPassword: newPassword || new_password,
          confirmPassword: confirmPassword || confirm_password,
        }
      );

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/students/:id/export
   */
  public static async exportData(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const result = await StudentService.exportStudentData(id, {
        id: req.user.id,
        role: req.user.role,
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
