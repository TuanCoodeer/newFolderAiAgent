import { Request, Response, NextFunction } from 'express';
import { SubmissionService } from '../services/submission.service';
import { createAppError } from '../middleware/errorHandler';

export class SubmissionController {
  /**
   * POST /api/v1/quizzes/:quizId/start
   */
  public static async startSession(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { quizId } = req.params;
      const result = await SubmissionService.startSession(
        quizId,
        req.user.id,
        req.user.role
      );

      res.status(200).json({
        success: true,
        message: 'Quiz session started successfully',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/quizzes/:quizId/submit
   */
  public static async submitQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { quizId } = req.params;
      const {
        session_id,
        sessionId,
        answers,
        is_auto_submitted,
        isAutoSubmitted,
      } = req.body;

      const result = await SubmissionService.submitQuiz(quizId, req.user.id, {
        sessionId: sessionId || session_id,
        answers: answers || [],
        isAutoSubmitted: isAutoSubmitted ?? is_auto_submitted,
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
