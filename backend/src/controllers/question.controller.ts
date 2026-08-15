import { Request, Response, NextFunction } from 'express';
import { QuestionService } from '../services/question.service';
import { createAppError } from '../middleware/errorHandler';

export class QuestionController {
  /**
   * POST /api/v1/questions/import
   */
  public static async importQuestions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const file = req.file;
      const content = req.body?.content;
      const category = req.body?.category;
      const duplicateAction =
        req.body?.duplicate_action || req.body?.duplicateAction;

      let rawPayload: string | Buffer;

      if (file) {
        rawPayload = file.buffer;
      } else if (content && typeof content === 'string') {
        rawPayload = content;
      } else {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          'Please upload a TXT file or provide raw text content in request body'
        );
      }

      const createdById = req.user?.id || 'system';

      const result = await QuestionService.importQuestions(
        rawPayload,
        createdById,
        {
          category,
          duplicateAction,
        }
      );

      const status = result.success ? 200 : 400;
      res.status(status).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/questions
   */
  public static async listQuestions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { category, difficulty, type, search, page, limit } = req.query;

      const result = await QuestionService.listQuestions({
        category: category as string,
        difficulty: difficulty as string,
        questionType: type as string,
        search: search as string,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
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
   * GET /api/v1/questions/:id
   */
  public static async getQuestion(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params;
      const question = await QuestionService.getQuestionById(id);

      res.status(200).json({
        success: true,
        question,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/questions
   */
  public static async createQuestion(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const createdById = req.user!.id;
      const question = await QuestionService.createQuestion(req.body, createdById);

      res.status(201).json({
        success: true,
        message: 'Question created successfully',
        question,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/questions/:id
   */
  public static async updateQuestion(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params;
      const question = await QuestionService.updateQuestion(id, req.body);

      res.status(200).json({
        success: true,
        message: 'Question updated successfully',
        question,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/v1/questions/:id
   */
  public static async deleteQuestion(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params;
      const result = await QuestionService.deleteQuestion(id);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
