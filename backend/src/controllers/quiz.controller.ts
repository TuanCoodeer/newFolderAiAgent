import { Request, Response, NextFunction } from 'express';
import { QuizService } from '../services/quiz.service';
import { createAppError } from '../middleware/errorHandler';

/** Map any frontend casing to the PostgreSQL enum values */
const normalizeAccessLevel = (val?: string): 'PUBLIC' | 'CLASS_RESTRICTED' | 'PRIVATE' | undefined => {
  if (!val) return undefined;
  const map: Record<string, 'PUBLIC' | 'CLASS_RESTRICTED' | 'PRIVATE'> = {
    public: 'PUBLIC',
    PUBLIC: 'PUBLIC',
    registered: 'CLASS_RESTRICTED',
    class_restricted: 'CLASS_RESTRICTED',
    CLASS_RESTRICTED: 'CLASS_RESTRICTED',
    restricted: 'PRIVATE',
    private: 'PRIVATE',
    PRIVATE: 'PRIVATE',
  };
  return map[val] ?? 'PRIVATE';
};

export class QuizController {
  /**
   * POST /api/v1/quizzes
   */
  public static async createQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const {
        title,
        description,
        time_limit_minutes,
        timeLimitMinutes,
        passing_score,
        passingScore,
        access_level,
        accessLevel,
        is_published,
        isPublished,
        question_ids,
        questionIds,
      } = req.body;

      const quiz = await QuizService.createQuiz(
        {
          title,
          description,
          timeLimitMinutes: timeLimitMinutes ?? time_limit_minutes,
          passingScore: passingScore ?? passing_score,
          accessLevel: normalizeAccessLevel(accessLevel ?? access_level),
          isPublished: isPublished ?? is_published,
          questionIds: questionIds ?? question_ids,
        },
        req.user.id
      );

      res.status(201).json({
        success: true,
        message: 'Quiz created successfully',
        quiz,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/quizzes
   */
  public static async listQuizzes(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { page, limit, search, access_level, accessLevel, is_published, isPublished } =
        req.query;

      const filterPublished =
        isPublished !== undefined
          ? isPublished === 'true'
          : is_published !== undefined
          ? is_published === 'true'
          : undefined;

      const result = await QuizService.listQuizzes(
        {
          id: req.user.id,
          role: req.user.role as any,
        },
        {
          page: page ? parseInt(page as string, 10) : 1,
          limit: limit ? parseInt(limit as string, 10) : 20,
          search: search as string,
          accessLevel: (accessLevel ?? access_level) as any,
          isPublished: filterPublished,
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
   * GET /api/v1/quizzes/:id
   */
  public static async getQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const quiz = await QuizService.getQuizById(id, {
        id: req.user.id,
        role: req.user.role as any,
      });

      res.status(200).json({
        success: true,
        quiz,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/quizzes/:id
   */
  public static async updateQuiz(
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
        title,
        description,
        time_limit_minutes,
        timeLimitMinutes,
        passing_score,
        passingScore,
        access_level,
        accessLevel,
        is_published,
        isPublished,
        question_ids,
        questionIds,
      } = req.body;

      const quiz = await QuizService.updateQuiz(
        id,
        {
          title,
          description,
          timeLimitMinutes: timeLimitMinutes ?? time_limit_minutes,
          passingScore: passingScore ?? passing_score,
          accessLevel: normalizeAccessLevel(accessLevel ?? access_level),
          isPublished: isPublished ?? is_published,
          questionIds: questionIds ?? question_ids,
        },
        {
          id: req.user.id,
          role: req.user.role as any,
        }
      );

      res.status(200).json({
        success: true,
        message: 'Quiz updated successfully',
        quiz,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/quizzes/:id/publish
   */
  public static async publishQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const isPublished =
        req.body?.is_published !== undefined
          ? req.body.is_published
          : req.body?.isPublished !== undefined
          ? req.body.isPublished
          : true;

      const result = await QuizService.setPublishStatus(id, Boolean(isPublished), {
        id: req.user.id,
        role: req.user.role as any,
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/v1/quizzes/:id
   */
  public static async deleteQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw createAppError(401, 'AUTH_REQUIRED', 'Authentication required');
      }

      const { id } = req.params;
      const result = await QuizService.deleteQuiz(id, {
        id: req.user.id,
        role: req.user.role as any,
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
