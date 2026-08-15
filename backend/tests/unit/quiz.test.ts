import { Request, Response } from 'express';
import { QuizService } from '../../src/services/quiz.service';
import { QuizController } from '../../src/controllers/quiz.controller';
import { Quiz, QuizQuestion } from '../../src/models/Quiz';
import { Question } from '../../src/models/Question';

jest.mock('../../src/config/database', () => ({
  sequelize: {
    transaction: jest.fn(async (cb) => await cb({})),
  },
}));

jest.mock('../../src/models/Quiz', () => ({
  Quiz: {
    create: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
  },
  QuizQuestion: {
    bulkCreate: jest.fn(),
    destroy: jest.fn(),
  },
}));

jest.mock('../../src/models/Question', () => ({
  Question: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
  },
  QuestionOption: {},
}));

const mockedQuizCreate = Quiz.create as jest.Mock;
const mockedQuizFindByPk = Quiz.findByPk as jest.Mock;
const mockedQuizFindAndCountAll = Quiz.findAndCountAll as jest.Mock;
const mockedQuizQuestionBulkCreate = QuizQuestion.bulkCreate as jest.Mock;
const mockedQuizQuestionDestroy = QuizQuestion.destroy as jest.Mock;
const mockedQuestionFindAll = Question.findAll as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    user: { id: 'user-admin-1', username: 'admin', role: 'admin' },
    ...overrides,
  } as unknown as Request);

const makeRes = (): {
  res: Response;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} => {
  const statusMock = jest.fn().mockReturnThis();
  const jsonMock = jest.fn().mockReturnThis();
  const res = {
    status: statusMock,
    json: jsonMock,
  } as unknown as Response;
  return { res, statusMock, jsonMock };
};

const makeNext = (): jest.Mock => jest.fn();

describe('Task 5: Quiz Management (QuizService, QuizController, Access Control)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('QuizService.createQuiz', () => {
    it('successfully creates quiz and links questions inside transaction', async () => {
      mockedQuizCreate.mockResolvedValue({
        id: 'quiz-1',
        title: 'JavaScript Basics',
        timeLimitMinutes: 30,
        passingScore: 60,
        accessLevel: 'PUBLIC',
      });
      mockedQuestionFindAll.mockResolvedValue([{ id: 'q-1' }, { id: 'q-2' }]);
      mockedQuizQuestionBulkCreate.mockResolvedValue([]);

      const result = await QuizService.createQuiz(
        {
          title: 'JavaScript Basics',
          description: 'Test your JS knowledge',
          timeLimitMinutes: 30,
          passingScore: 60,
          accessLevel: 'PUBLIC',
          questionIds: ['q-1', 'q-2'],
        },
        'user-admin-1'
      );

      expect(result.id).toBe('quiz-1');
      expect(mockedQuizCreate).toHaveBeenCalledTimes(1);
      expect(mockedQuizQuestionBulkCreate).toHaveBeenCalledTimes(1);
    });

    it('rejects empty title with 400 VALIDATION_ERROR', async () => {
      await expect(
        QuizService.createQuiz({ title: '' }, 'user-admin-1')
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('rejects time limit < 1 with 400 VALIDATION_ERROR', async () => {
      await expect(
        QuizService.createQuiz(
          { title: 'Test Quiz', timeLimitMinutes: 0 },
          'user-admin-1'
        )
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('rejects when some question IDs do not exist', async () => {
      mockedQuizCreate.mockResolvedValue({ id: 'quiz-1' });
      mockedQuestionFindAll.mockResolvedValue([{ id: 'q-1' }]); // only 1 of 2 exists

      await expect(
        QuizService.createQuiz(
          { title: 'Test Quiz', questionIds: ['q-1', 'q-missing'] },
          'user-admin-1'
        )
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    });
  });

  describe('QuizService.listQuizzes Access Control & Visibility', () => {
    it('restricts students to only published and non-private quizzes', async () => {
      mockedQuizFindAndCountAll.mockResolvedValue({
        rows: [
          {
            toJSON: () => ({
              id: 'quiz-pub-1',
              title: 'Public Quiz',
              isPublished: true,
              accessLevel: 'PUBLIC',
              timeLimitMinutes: 20,
              questions: [],
            }),
          },
        ],
        count: 1,
      });

      const result = await QuizService.listQuizzes(
        { id: 'student-1', role: 'student' },
        { page: 1, limit: 10 }
      );

      expect(result.quizzes.length).toBe(1);
      expect(mockedQuizFindAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isPublished: true,
          }),
        })
      );
    });

    it('allows admins to view unpublished quizzes and private quizzes', async () => {
      mockedQuizFindAndCountAll.mockResolvedValue({
        rows: [
          {
            toJSON: () => ({
              id: 'quiz-priv-1',
              title: 'Draft Quiz',
              isPublished: false,
              accessLevel: 'PRIVATE',
              questions: [],
            }),
          },
        ],
        count: 1,
      });

      const result = await QuizService.listQuizzes(
        { id: 'admin-1', role: 'admin' },
        { page: 1, limit: 10 }
      );

      expect(result.quizzes.length).toBe(1);
      // Ensure where does not force isPublished = true for admin
      const whereArg = mockedQuizFindAndCountAll.mock.calls[0][0].where;
      expect(whereArg.isPublished).toBeUndefined();
    });
  });

  describe('QuizService.getQuizById & Student Answer Scrubbing', () => {
    const fullQuizMock = {
      id: 'quiz-1',
      title: 'Security Exam',
      isPublished: true,
      accessLevel: 'PUBLIC',
      toJSON: () => ({
        id: 'quiz-1',
        title: 'Security Exam',
        isPublished: true,
        accessLevel: 'PUBLIC',
        questions: [
          {
            id: 'q-1',
            text: 'What is 2+2?',
            questionType: 'multiple_choice',
            explanation: 'Basic arithmetic explanation',
            options: [
              { id: 'opt-1', optionText: '3', isCorrect: false, optionOrder: 1 },
              { id: 'opt-2', optionText: '4', isCorrect: true, optionOrder: 2 },
            ],
            QuizQuestion: { questionOrder: 1 },
          },
        ],
      }),
    };

    it('scrubs isCorrect and explanation when student requests quiz details', async () => {
      mockedQuizFindByPk.mockResolvedValue(fullQuizMock);

      const result = await QuizService.getQuizById('quiz-1', {
        id: 'student-1',
        role: 'student',
      });

      expect(result.id).toBe('quiz-1');
      const questions = result.questions as any[];
      expect(questions[0].explanation).toBeUndefined(); // Scrubbed
      expect(questions[0].options[0].isCorrect).toBeUndefined(); // Scrubbed
      expect(questions[0].options[1].isCorrect).toBeUndefined(); // Scrubbed
      expect(questions[0].options[1].text).toBe('4');
    });

    it('retains isCorrect and explanation when admin/teacher requests quiz details', async () => {
      mockedQuizFindByPk.mockResolvedValue(fullQuizMock);

      const result = await QuizService.getQuizById('quiz-1', {
        id: 'admin-1',
        role: 'admin',
      });

      const questions = result.questions as any[];
      expect(questions[0].explanation).toBe('Basic arithmetic explanation');
      expect(questions[0].options[1].isCorrect).toBe(true);
    });

    it('rejects student access to PRIVATE quiz with 403 FORBIDDEN', async () => {
      mockedQuizFindByPk.mockResolvedValue({
        isPublished: true,
        accessLevel: 'PRIVATE',
        toJSON: () => ({ isPublished: true, accessLevel: 'PRIVATE' }),
      });

      await expect(
        QuizService.getQuizById('quiz-priv', {
          id: 'student-1',
          role: 'student',
        })
      ).rejects.toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
      });
    });

    it('rejects student access to unpublished quiz with 404 NOT_FOUND', async () => {
      mockedQuizFindByPk.mockResolvedValue({
        isPublished: false,
        accessLevel: 'PUBLIC',
        toJSON: () => ({ isPublished: false, accessLevel: 'PUBLIC' }),
      });

      await expect(
        QuizService.getQuizById('quiz-draft', {
          id: 'student-1',
          role: 'student',
        })
      ).rejects.toMatchObject({
        status: 404,
        code: 'NOT_FOUND',
      });
    });
  });

  describe('QuizService.setPublishStatus & deleteQuiz', () => {
    it('prevents publishing a quiz with 0 questions', async () => {
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-empty',
        createdById: 'user-admin-1',
        questions: [],
      });

      await expect(
        QuizService.setPublishStatus('quiz-empty', true, {
          id: 'user-admin-1',
          role: 'admin',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('successfully publishes quiz with >= 1 questions', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-with-q',
        createdById: 'user-admin-1',
        questions: [{ id: 'q-1' }],
        save: mockSave,
      });

      const result = await QuizService.setPublishStatus(
        'quiz-with-q',
        true,
        {
          id: 'user-admin-1',
          role: 'admin',
        }
      );

      expect(result.success).toBe(true);
      expect(result.is_published).toBe(true);
      expect(mockSave).toHaveBeenCalledTimes(1);
    });

    it('deletes quiz and cleans up QuizQuestion links', async () => {
      const mockDestroy = jest.fn().mockResolvedValue(true);
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-to-del',
        createdById: 'user-admin-1',
        destroy: mockDestroy,
      });

      const result = await QuizService.deleteQuiz('quiz-to-del', {
        id: 'user-admin-1',
        role: 'admin',
      });

      expect(result.success).toBe(true);
      expect(mockedQuizQuestionDestroy).toHaveBeenCalledWith({
        where: { quizId: 'quiz-to-del' },
      });
      expect(mockDestroy).toHaveBeenCalledTimes(1);
    });
  });

  describe('QuizController Unit Tests', () => {
    it('createQuiz returns 201 with created quiz', async () => {
      mockedQuizCreate.mockResolvedValue({ id: 'quiz-c1' });
      mockedQuestionFindAll.mockResolvedValue([]);

      const req = makeReq({
        body: {
          title: 'Controller Quiz',
          time_limit_minutes: 45,
          passing_score: 75,
        },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuizController.createQuiz(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(201);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
        })
      );
    });

    it('listQuizzes returns 200 with paginated results', async () => {
      mockedQuizFindAndCountAll.mockResolvedValue({
        rows: [],
        count: 0,
      });

      const req = makeReq({ query: { page: '1', limit: '10' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuizController.listQuizzes(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          pagination: expect.any(Object),
        })
      );
    });

    it('publishQuiz returns 200 on success', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-pub',
        createdById: 'user-admin-1',
        questions: [{ id: 'q-1' }],
        save: mockSave,
      });

      const req = makeReq({
        params: { id: 'quiz-pub' },
        body: { is_published: true },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuizController.publishQuiz(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          is_published: true,
        })
      );
    });
  });
});
