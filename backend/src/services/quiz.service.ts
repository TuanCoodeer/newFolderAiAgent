import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import { Quiz, QuizQuestion } from '../models/Quiz';
import { Question, QuestionOption } from '../models/Question';
import { createAppError } from '../middleware/errorHandler';

export type AccessLevel = 'PUBLIC' | 'CLASS_RESTRICTED' | 'PRIVATE';

export interface CreateQuizDto {
  title: string;
  description?: string;
  timeLimitMinutes?: number;
  passingScore?: number;
  accessLevel?: AccessLevel;
  isPublished?: boolean;
  questionIds?: string[];
}

export interface UpdateQuizDto {
  title?: string;
  description?: string;
  timeLimitMinutes?: number;
  passingScore?: number;
  accessLevel?: AccessLevel;
  isPublished?: boolean;
  questionIds?: string[];
}

export interface QuizFilter {
  page?: number;
  limit?: number;
  search?: string;
  accessLevel?: AccessLevel;
  isPublished?: boolean;
}

export interface UserContext {
  id: string;
  role: 'admin' | 'teacher' | 'student';
  enrolledClasses?: string[];
}

export interface PaginatedQuizzes {
  quizzes: any[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_quizzes: number;
    limit: number;
  };
}

export class QuizService {
  /**
   * Create a new Quiz and optionally link questions
   */
  public static async createQuiz(
    data: CreateQuizDto,
    createdById: string
  ): Promise<Quiz> {
    const {
      title,
      description,
      timeLimitMinutes = 30,
      passingScore = 60,
      accessLevel = 'PRIVATE',
      isPublished = false,
      questionIds = [],
    } = data;

    if (!title || title.trim().length === 0) {
      throw createAppError(400, 'VALIDATION_ERROR', 'Quiz title is required');
    }

    if (timeLimitMinutes < 1) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Time limit must be at least 1 minute'
      );
    }

    if (passingScore < 0 || passingScore > 100) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Passing score must be between 0 and 100'
      );
    }

    return await sequelize.transaction(async (t: Transaction) => {
      const quiz = await Quiz.create(
        {
          title: title.trim(),
          description: description?.trim(),
          timeLimitMinutes,
          passingScore,
          accessLevel,
          createdById,
          isPublished,
        },
        { transaction: t }
      );

      if (questionIds.length > 0) {
        // Validate that all questions exist
        const existingQuestions = await Question.findAll({
          where: { id: { [Op.in]: questionIds } },
          attributes: ['id'],
          transaction: t,
        });

        if (existingQuestions.length !== questionIds.length) {
          throw createAppError(
            400,
            'VALIDATION_ERROR',
            'One or more question IDs are invalid or do not exist'
          );
        }

        const quizQuestions = questionIds.map((qId, idx) => ({
          quizId: quiz.id,
          questionId: qId,
          questionOrder: idx + 1,
        }));

        await QuizQuestion.bulkCreate(quizQuestions, { transaction: t });
      }

      return quiz;
    });
  }

  /**
   * List quizzes with access level and role filtering
   */
  public static async listQuizzes(
    user: UserContext,
    filter: QuizFilter = {}
  ): Promise<PaginatedQuizzes> {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filter.limit) || 20));
    const offset = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    // Role-based visibility enforcement
    if (user.role === 'student') {
      where.isPublished = true;
      where.accessLevel = {
        [Op.in]: ['PUBLIC', 'CLASS_RESTRICTED'],
      };
    } else {
      if (filter.isPublished !== undefined) {
        where.isPublished = filter.isPublished;
      }
      if (filter.accessLevel) {
        where.accessLevel = filter.accessLevel;
      }
    }

    if (filter.search) {
      where.title = { [Op.iLike]: `%${filter.search}%` };
    }

    const { rows: quizzes, count: total } = await Quiz.findAndCountAll({
      where,
      limit,
      offset,
      order: [['created_at', 'DESC']],
      include: [
        {
          model: Question,
          as: 'questions',
          attributes: ['id', 'questionType', 'difficulty', 'category'],
          through: { attributes: ['questionOrder'] },
        },
      ],
    });

    const sanitizedQuizzes = quizzes.map((q) => {
      const json = q.toJSON() as any;
      return {
        id: json.id,
        title: json.title,
        description: json.description,
        time_limit_minutes: json.timeLimitMinutes,
        timeLimitMinutes: json.timeLimitMinutes,
        passing_score: json.passingScore,
        passingScore: json.passingScore,
        access_level: json.accessLevel,
        accessLevel: json.accessLevel,
        is_published: json.isPublished,
        isPublished: json.isPublished,
        question_count: json.questions ? json.questions.length : 0,
        questions: json.questions,
        created_at: json.createdAt,
      };
    });

    return {
      quizzes: sanitizedQuizzes,
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit) || 1,
        total_quizzes: total,
        limit,
      },
    };
  }

  /**
   * Get quiz details by ID (with security scrubbing for student answers)
   */
  public static async getQuizById(
    id: string,
    user: UserContext
  ): Promise<Record<string, unknown>> {
    const quiz = await Quiz.findByPk(id, {
      include: [
        {
          model: Question,
          as: 'questions',
          include: [
            {
              model: QuestionOption,
              as: 'options',
            },
          ],
        },
      ],
      order: [
        [
          { model: Question, as: 'questions' },
          QuizQuestion,
          'questionOrder',
          'ASC',
        ],
        [
          { model: Question, as: 'questions' },
          { model: QuestionOption, as: 'options' },
          'optionOrder',
          'ASC',
        ],
      ],
    });

    if (!quiz) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz not found');
    }

    // Access control for students
    if (user.role === 'student') {
      if (!quiz.isPublished) {
        throw createAppError(404, 'NOT_FOUND', 'Quiz not found or not published');
      }
      if (quiz.accessLevel === 'PRIVATE') {
        throw createAppError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this quiz'
        );
      }
    }

    const quizJson = quiz.toJSON() as any;

    // Student security scrubbing: strip correct answer flags & explanations
    if (user.role === 'student') {
      if (quizJson.questions && Array.isArray(quizJson.questions)) {
        quizJson.questions = quizJson.questions.map((q: any) => ({
          id: q.id,
          text: q.text,
          question_type: q.questionType,
          questionType: q.questionType,
          category: q.category,
          difficulty: q.difficulty,
          question_order: q.QuizQuestion?.questionOrder || 1,
          options: (q.options || []).map((opt: any) => ({
            id: opt.id,
            text: opt.optionText,
            option_text: opt.optionText,
            option_order: opt.optionOrder,
          })),
        }));
      }
    }

    return {
      id: quizJson.id,
      title: quizJson.title,
      description: quizJson.description,
      time_limit_minutes: quizJson.timeLimitMinutes,
      timeLimitMinutes: quizJson.timeLimitMinutes,
      passing_score: quizJson.passingScore,
      passingScore: quizJson.passingScore,
      access_level: quizJson.accessLevel,
      accessLevel: quizJson.accessLevel,
      is_published: quizJson.isPublished,
      isPublished: quizJson.isPublished,
      questions: quizJson.questions || [],
      question_count: quizJson.questions ? quizJson.questions.length : 0,
      created_by_id: quizJson.createdById,
      created_at: quizJson.createdAt,
    };
  }

  /**
   * Update quiz configuration and questions list
   */
  public static async updateQuiz(
    id: string,
    data: UpdateQuizDto,
    user: UserContext
  ): Promise<Record<string, unknown>> {
    const quiz = await Quiz.findByPk(id);
    if (!quiz) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz not found');
    }

    if (user.role !== 'admin' && quiz.createdById !== user.id) {
      throw createAppError(
        403,
        'FORBIDDEN',
        'You do not have permission to modify this quiz'
      );
    }

    return await sequelize.transaction(async (t: Transaction) => {
      if (data.title !== undefined) quiz.title = data.title.trim();
      if (data.description !== undefined)
        quiz.description = data.description?.trim();
      if (data.timeLimitMinutes !== undefined)
        quiz.timeLimitMinutes = data.timeLimitMinutes;
      if (data.passingScore !== undefined)
        quiz.passingScore = data.passingScore;
      if (data.accessLevel !== undefined) quiz.accessLevel = data.accessLevel;
      if (data.isPublished !== undefined) quiz.isPublished = data.isPublished;

      await quiz.save({ transaction: t });

      if (data.questionIds && Array.isArray(data.questionIds)) {
        await QuizQuestion.destroy({
          where: { quizId: id },
          transaction: t,
        });

        if (data.questionIds.length > 0) {
          const existingQuestions = await Question.findAll({
            where: { id: { [Op.in]: data.questionIds } },
            attributes: ['id'],
            transaction: t,
          });

          if (existingQuestions.length !== data.questionIds.length) {
            throw createAppError(
              400,
              'VALIDATION_ERROR',
              'One or more question IDs are invalid'
            );
          }

          const quizQuestions = data.questionIds.map((qId, idx) => ({
            quizId: id,
            questionId: qId,
            questionOrder: idx + 1,
          }));

          await QuizQuestion.bulkCreate(quizQuestions, { transaction: t });
        }
      }

      return await this.getQuizById(id, user);
    });
  }

  /**
   * Publish or unpublish a quiz (enforces at least 1 question before publish)
   */
  public static async setPublishStatus(
    id: string,
    isPublished: boolean,
    user: UserContext
  ): Promise<Record<string, unknown>> {
    const quiz = await Quiz.findByPk(id, {
      include: [{ model: Question, as: 'questions', attributes: ['id'] }],
    });

    if (!quiz) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz not found');
    }

    if (user.role !== 'admin' && quiz.createdById !== user.id) {
      throw createAppError(
        403,
        'FORBIDDEN',
        'You do not have permission to publish this quiz'
      );
    }

    if (isPublished) {
      const qCount = (quiz as any).questions?.length || 0;
      if (qCount === 0) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          'Cannot publish a quiz with 0 questions. Please add questions first.'
        );
      }
    }

    quiz.isPublished = isPublished;
    await quiz.save();

    return {
      success: true,
      id: quiz.id,
      is_published: quiz.isPublished,
      isPublished: quiz.isPublished,
      message: isPublished
        ? 'Quiz published successfully'
        : 'Quiz unpublished successfully',
    };
  }

  /**
   * Delete quiz by ID
   */
  public static async deleteQuiz(
    id: string,
    user: UserContext
  ): Promise<{ success: boolean; message: string }> {
    const quiz = await Quiz.findByPk(id);
    if (!quiz) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz not found');
    }

    if (user.role !== 'admin' && quiz.createdById !== user.id) {
      throw createAppError(
        403,
        'FORBIDDEN',
        'You do not have permission to delete this quiz'
      );
    }

    await QuizQuestion.destroy({ where: { quizId: id } });
    await quiz.destroy();

    return { success: true, message: 'Quiz deleted successfully' };
  }
}
