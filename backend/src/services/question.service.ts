import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import { Question, QuestionOption } from '../models/Question';
import { parseQuestionTxt } from '../utils/txtParser';
import { createAppError } from '../middleware/errorHandler';

export interface ImportOptions {
  category?: string;
  duplicateAction?: 'skip' | 'replace' | 'allow';
}

export interface DuplicateReport {
  question_text: string;
  existing_id: string;
  action: 'skipped' | 'replaced' | 'allowed' | 'pending';
}

export interface ImportResult {
  success: boolean;
  imported_count: number;
  failed_count: number;
  duplicate_detection: DuplicateReport[];
  message: string;
}

export interface QuestionFilter {
  category?: string;
  difficulty?: string;
  questionType?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateOptionDto {
  optionText: string;
  isCorrect: boolean;
  optionOrder?: number;
}

export interface CreateQuestionDto {
  text: string;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer';
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  explanation?: string;
  options: CreateOptionDto[];
}

export interface UpdateQuestionDto {
  text?: string;
  questionType?: 'multiple_choice' | 'true_false' | 'short_answer';
  category?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  explanation?: string;
  options?: CreateOptionDto[];
}

export interface PaginatedQuestions {
  questions: Question[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_questions: number;
    limit: number;
  };
}

export class QuestionService {
  /**
   * Import questions from TXT content with duplicate detection
   */
  public static async importQuestions(
    rawContent: string | Buffer,
    createdById: string,
    options: ImportOptions = {}
  ): Promise<ImportResult> {
    const { category, duplicateAction } = options;
    const { questions: parsedQuestions } = parseQuestionTxt(
      rawContent,
      category || 'General'
    );

    const duplicateReports: DuplicateReport[] = [];
    let importedCount = 0;
    const failedCount = 0;

    await sequelize.transaction(async (t: Transaction) => {
      for (const q of parsedQuestions) {
        // Parameterized search for exact duplicate question text
        const existing = await Question.findOne({
          where: {
            text: q.text,
          },
          transaction: t,
        });

        if (existing) {
          if (!duplicateAction) {
            duplicateReports.push({
              question_text: q.text,
              existing_id: existing.id,
              action: 'pending',
            });
            continue;
          } else if (duplicateAction === 'skip') {
            duplicateReports.push({
              question_text: q.text,
              existing_id: existing.id,
              action: 'skipped',
            });
            continue;
          } else if (duplicateAction === 'replace') {
            await QuestionOption.destroy({
              where: { questionId: existing.id },
              transaction: t,
            });
            await existing.destroy({ transaction: t });

            duplicateReports.push({
              question_text: q.text,
              existing_id: existing.id,
              action: 'replaced',
            });
          } else if (duplicateAction === 'allow') {
            duplicateReports.push({
              question_text: q.text,
              existing_id: existing.id,
              action: 'allowed',
            });
          }
        }

        const newQuestion = await Question.create(
          {
            text: q.text,
            questionType: q.questionType,
            category: q.category,
            difficulty: q.difficulty,
            explanation: q.explanation,
            createdById,
          },
          { transaction: t }
        );

        const optionsToInsert = q.options.map((opt, idx) => ({
          questionId: newQuestion.id,
          optionText: opt.text,
          isCorrect: opt.isCorrect,
          optionOrder: opt.order || idx + 1,
        }));

        await QuestionOption.bulkCreate(optionsToInsert, { transaction: t });
        importedCount++;
      }
    });

    if (!duplicateAction && duplicateReports.length > 0 && importedCount === 0) {
      return {
        success: false,
        imported_count: 0,
        failed_count: duplicateReports.length,
        duplicate_detection: duplicateReports,
        message: `${duplicateReports.length} duplicate questions detected. Please select duplicate action (skip, replace, allow).`,
      };
    }

    return {
      success: true,
      imported_count: importedCount,
      failed_count: failedCount,
      duplicate_detection: duplicateReports,
      message: `Successfully imported ${importedCount} questions.`,
    };
  }

  /**
   * List paginated questions with filters
   */
  public static async listQuestions(
    filter: QuestionFilter = {}
  ): Promise<PaginatedQuestions> {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filter.limit) || 20));
    const offset = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (filter.category) {
      where.category = filter.category;
    }
    if (filter.difficulty) {
      where.difficulty = filter.difficulty;
    }
    if (filter.questionType) {
      where.questionType = filter.questionType;
    }
    if (filter.search) {
      where.text = { [Op.iLike]: `%${filter.search}%` };
    }

    const { rows: questions, count: total } = await Question.findAndCountAll({
      where,
      limit,
      offset,
      include: [
        {
          model: QuestionOption,
          as: 'options',
        },
      ],
      order: [['created_at', 'DESC']],
    });

    return {
      questions,
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit) || 1,
        total_questions: total,
        limit,
      },
    };
  }

  /**
   * Get single question by ID with options
   */
  public static async getQuestionById(id: string): Promise<Question> {
    const question = await Question.findByPk(id, {
      include: [
        {
          model: QuestionOption,
          as: 'options',
        },
      ],
    });

    if (!question) {
      throw createAppError(404, 'NOT_FOUND', 'Question not found');
    }

    return question;
  }

  /**
   * Manually create a question with options
   */
  public static async createQuestion(
    data: CreateQuestionDto,
    createdById: string
  ): Promise<Question> {
    const { text, questionType, category, difficulty, explanation, options } =
      data;

    if (!text || !category || !options || options.length === 0) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Question text, category, and options are required'
      );
    }

    return await sequelize.transaction(async (t: Transaction) => {
      const question = await Question.create(
        {
          text,
          questionType: questionType || 'multiple_choice',
          category,
          difficulty: difficulty || 'medium',
          explanation,
          createdById,
        },
        { transaction: t }
      );

      const createdOptions = await Promise.all(
        options.map((opt, idx) =>
          QuestionOption.create(
            {
              questionId: question.id,
              optionText: opt.optionText,
              isCorrect: opt.isCorrect || false,
              optionOrder: opt.optionOrder || idx + 1,
            },
            { transaction: t }
          )
        )
      );

      // Return hydrated question with options
      (question as any).options = createdOptions;
      return question;
    });
  }

  /**
   * Update question by ID
   */
  public static async updateQuestion(
    id: string,
    data: UpdateQuestionDto
  ): Promise<Question> {
    const question = await this.getQuestionById(id);

    return await sequelize.transaction(async (t: Transaction) => {
      if (data.text !== undefined) question.text = data.text;
      if (data.category !== undefined) question.category = data.category;
      if (data.difficulty !== undefined) question.difficulty = data.difficulty;
      if (data.questionType !== undefined) question.questionType = data.questionType;
      if (data.explanation !== undefined) question.explanation = data.explanation;

      await question.save({ transaction: t });

      if (data.options && Array.isArray(data.options)) {
        await QuestionOption.destroy({
          where: { questionId: id },
          transaction: t,
        });

        await Promise.all(
          data.options.map((opt, idx) =>
            QuestionOption.create(
              {
                questionId: id,
                optionText: opt.optionText,
                isCorrect: opt.isCorrect || false,
                optionOrder: opt.optionOrder || idx + 1,
              },
              { transaction: t }
            )
          )
        );
      }

      return await this.getQuestionById(id);
    });
  }

  /**
   * Delete question by ID
   */
  public static async deleteQuestion(
    id: string
  ): Promise<{ success: boolean; message: string }> {
    const question = await this.getQuestionById(id);
    await question.destroy();
    return { success: true, message: 'Question deleted successfully' };
  }
}
