import { Request, Response } from 'express';
import { GradingService } from '../../src/services/grading.service';
import { SubmissionService } from '../../src/services/submission.service';
import { SubmissionController } from '../../src/controllers/submission.controller';
import { Quiz } from '../../src/models/Quiz';
import { QuizSession, QuizSubmission } from '../../src/models/QuizSubmission';
import { StudentAnswer } from '../../src/models/StudentAnswer';

jest.mock('../../src/config/database', () => ({
  sequelize: {
    transaction: jest.fn(async (cb) => await cb({})),
  },
}));

jest.mock('../../src/models/Question', () => ({
  Question: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
  },
  QuestionOption: {},
}));

jest.mock('../../src/models/Quiz', () => ({
  Quiz: {
    findByPk: jest.fn(),
  },
  QuizQuestion: {},
}));

jest.mock('../../src/models/QuizSubmission', () => ({
  QuizSession: {
    create: jest.fn(),
    findByPk: jest.fn(),
  },
  QuizSubmission: {
    create: jest.fn(),
    count: jest.fn(),
  },
}));

jest.mock('../../src/models/StudentAnswer', () => ({
  StudentAnswer: {
    bulkCreate: jest.fn(),
  },
}));

const mockedQuizFindByPk = Quiz.findByPk as jest.Mock;
const mockedQuizSessionCreate = QuizSession.create as jest.Mock;
const mockedQuizSessionFindByPk = QuizSession.findByPk as jest.Mock;
const mockedQuizSubmissionCreate = QuizSubmission.create as jest.Mock;
const mockedQuizSubmissionCount = QuizSubmission.count as jest.Mock;
const mockedStudentAnswerBulkCreate = StudentAnswer.bulkCreate as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    user: { id: 'student-1', username: 'student', role: 'student' },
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

describe('Task 6: Grading & Submission Engine (GradingService, SubmissionService, Security Bounds)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GradingService Unit Tests', () => {
    const mockQuestions = [
      {
        id: 'q-mc',
        text: 'What is 2+2?',
        questionType: 'multiple_choice',
        explanation: 'Math rule',
        options: [
          { id: 'opt-1', optionText: '3', isCorrect: false },
          { id: 'opt-2', optionText: '4', isCorrect: true },
        ],
      },
      {
        id: 'q-tf',
        text: 'Is the sky blue?',
        questionType: 'true_false',
        options: [
          { id: 'opt-3', optionText: 'True', isCorrect: true },
          { id: 'opt-4', optionText: 'False', isCorrect: false },
        ],
      },
      {
        id: 'q-sa',
        text: 'Keyword for constant in JS?',
        questionType: 'short_answer',
        options: [{ id: 'opt-5', optionText: 'const', isCorrect: true }],
      },
    ] as any[];

    it('accurately grades 100% correct answers with whitespace/case normalization', () => {
      const answers = [
        { questionId: 'q-mc', answer: '4' },
        { questionId: 'q-tf', answer: 'true' },
        { questionId: 'q-sa', answer: '  CONST  ' }, // whitespace & uppercase
      ];

      const result = GradingService.gradeSubmission(answers, mockQuestions, 60);

      expect(result.score).toBe(100);
      expect(result.passed).toBe(true);
      expect(result.correctCount).toBe(3);
      expect(result.details[2].isCorrect).toBe(true);
    });

    it('accurately grades partial score (66.67%)', () => {
      const answers = [
        { questionId: 'q-mc', answer: '4' }, // correct
        { questionId: 'q-tf', answer: 'false' }, // wrong
        { questionId: 'q-sa', answer: 'const' }, // correct
      ];

      const result = GradingService.gradeSubmission(answers, mockQuestions, 60);

      expect(result.score).toBe(66.67);
      expect(result.passed).toBe(true);
      expect(result.correctCount).toBe(2);
      expect(result.details[1].isCorrect).toBe(false);
    });

    it('marks failed when score is below passing threshold', () => {
      const answers = [
        { questionId: 'q-mc', answer: '3' }, // wrong
        { questionId: 'q-tf', answer: 'false' }, // wrong
        { questionId: 'q-sa', answer: 'var' }, // wrong
      ];

      const result = GradingService.gradeSubmission(answers, mockQuestions, 60);

      expect(result.score).toBe(0);
      expect(result.passed).toBe(false);
      expect(result.correctCount).toBe(0);
    });
  });

  describe('SubmissionService.startSession', () => {
    it('creates session with time limit in seconds and returns scrubbed questions', async () => {
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-1',
        title: 'Midterm Exam',
        timeLimitMinutes: 15,
        isPublished: true,
        accessLevel: 'PUBLIC',
        toJSON: () => ({
          id: 'quiz-1',
          title: 'Midterm Exam',
          timeLimitMinutes: 15,
          questions: [
            {
              id: 'q-1',
              text: 'Q1',
              questionType: 'multiple_choice',
              options: [{ id: 'opt-1', optionText: 'A' }],
            },
          ],
        }),
      });

      mockedQuizSessionCreate.mockResolvedValue({
        id: 'session-1',
        quizId: 'quiz-1',
        studentId: 'student-1',
        startedAt: new Date(),
        timeLimitSeconds: 900,
      });

      const result = await SubmissionService.startSession(
        'quiz-1',
        'student-1',
        'student'
      );

      expect(result.session_id).toBe('session-1');
      expect(result.time_limit_seconds).toBe(900); // 15 min * 60
      expect(result.questions.length).toBe(1);
      expect(mockedQuizSessionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          timeLimitSeconds: 900,
          studentId: 'student-1',
        })
      );
    });
  });

  describe('SubmissionService.submitQuiz & Security Bounds', () => {
    const mockSession = {
      id: 'session-1',
      quizId: 'quiz-1',
      studentId: 'student-1',
      startedAt: new Date(Date.now() - 60 * 1000), // 1 min ago
      timeLimitSeconds: 600, // 10 min limit
      submittedAt: null,
      save: jest.fn().mockResolvedValue(true),
    };

    it('successfully processes submission, increments attempt_number, and encrypts answers at rest', async () => {
      mockedQuizSessionFindByPk.mockResolvedValue({ ...mockSession });
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-1',
        passingScore: 60,
        questions: [
          {
            id: 'q-1',
            text: 'Question 1',
            questionType: 'multiple_choice',
            options: [{ id: 'opt-1', optionText: 'Correct Answer', isCorrect: true }],
          },
        ],
      });
      mockedQuizSubmissionCount.mockResolvedValue(0);
      mockedQuizSubmissionCreate.mockResolvedValue({
        id: 'submission-1',
        attemptNumber: 1,
      });
      mockedStudentAnswerBulkCreate.mockResolvedValue([]);

      const result = await SubmissionService.submitQuiz('quiz-1', 'student-1', {
        sessionId: 'session-1',
        answers: [{ questionId: 'q-1', answer: 'Correct Answer' }],
      });

      expect(result.success).toBe(true);
      expect(result.score).toBe(100);
      expect(result.attempt_number).toBe(1);
      expect(mockedStudentAnswerBulkCreate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            submissionId: 'submission-1',
            studentAnswer: expect.stringMatching(/^[0-9a-f]+:[0-9a-f]+:[0-9a-f]+$/i), // AES-256-GCM iv:tag:ciphertext
            isCorrect: true,
          }),
        ]),
        expect.anything()
      );
    });

    it('rejects expired submission with 409 SUBMISSION_EXPIRED (Server-side deadline check)', async () => {
      const expiredSession = {
        id: 'session-exp',
        quizId: 'quiz-1',
        studentId: 'student-1',
        startedAt: new Date(Date.now() - 700 * 1000), // 700 seconds ago
        timeLimitSeconds: 600, // 600 second limit + 5s grace = 605s max
        submittedAt: null,
      };
      mockedQuizSessionFindByPk.mockResolvedValue(expiredSession);

      await expect(
        SubmissionService.submitQuiz('quiz-1', 'student-1', {
          sessionId: 'session-exp',
          answers: [],
          isAutoSubmitted: false,
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'SUBMISSION_EXPIRED',
      });
    });

    it('accepts expired submission if isAutoSubmitted is true', async () => {
      const expiredSession = {
        id: 'session-exp-auto',
        quizId: 'quiz-1',
        studentId: 'student-1',
        startedAt: new Date(Date.now() - 700 * 1000),
        timeLimitSeconds: 600,
        submittedAt: null,
        save: jest.fn().mockResolvedValue(true),
      };
      mockedQuizSessionFindByPk.mockResolvedValue(expiredSession);
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-1',
        passingScore: 60,
        questions: [],
      });
      mockedQuizSubmissionCount.mockResolvedValue(1);
      mockedQuizSubmissionCreate.mockResolvedValue({
        id: 'sub-auto',
        attemptNumber: 2,
      });

      const result = await SubmissionService.submitQuiz('quiz-1', 'student-1', {
        sessionId: 'session-exp-auto',
        answers: [],
        isAutoSubmitted: true,
      });

      expect(result.success).toBe(true);
      expect(result.attempt_number).toBe(2);
    });

    it('rejects duplicate/replay submission with 409 ALREADY_SUBMITTED', async () => {
      const alreadySubmittedSession = {
        id: 'session-done',
        quizId: 'quiz-1',
        studentId: 'student-1',
        startedAt: new Date(),
        timeLimitSeconds: 600,
        submittedAt: new Date(), // already submitted
      };
      mockedQuizSessionFindByPk.mockResolvedValue(alreadySubmittedSession);

      await expect(
        SubmissionService.submitQuiz('quiz-1', 'student-1', {
          sessionId: 'session-done',
          answers: [],
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'ALREADY_SUBMITTED',
      });
    });

    it('rejects cross-student submission attempt with 403 FORBIDDEN', async () => {
      const otherStudentSession = {
        id: 'session-other',
        quizId: 'quiz-1',
        studentId: 'student-2', // belongs to student-2
        startedAt: new Date(),
        timeLimitSeconds: 600,
        submittedAt: null,
      };
      mockedQuizSessionFindByPk.mockResolvedValue(otherStudentSession);

      await expect(
        SubmissionService.submitQuiz('quiz-1', 'student-1', {
          sessionId: 'session-other',
          answers: [],
        })
      ).rejects.toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
      });
    });
  });

  describe('SubmissionController Unit Tests', () => {
    it('startSession returns 200 with session details', async () => {
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-1',
        title: 'Quiz Title',
        timeLimitMinutes: 10,
        isPublished: true,
        accessLevel: 'PUBLIC',
        toJSON: () => ({ id: 'quiz-1', questions: [] }),
      });
      mockedQuizSessionCreate.mockResolvedValue({
        id: 'sess-ctrl',
        startedAt: new Date(),
        timeLimitSeconds: 600,
      });

      const req = makeReq({ params: { quizId: 'quiz-1' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await SubmissionController.startSession(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          session_id: 'sess-ctrl',
        })
      );
    });

    it('submitQuiz returns 200 with grade results', async () => {
      mockedQuizSessionFindByPk.mockResolvedValue({
        id: 'sess-sub',
        quizId: 'quiz-1',
        studentId: 'student-1',
        startedAt: new Date(),
        timeLimitSeconds: 600,
        submittedAt: null,
        save: jest.fn().mockResolvedValue(true),
      });
      mockedQuizFindByPk.mockResolvedValue({
        id: 'quiz-1',
        passingScore: 60,
        questions: [],
      });
      mockedQuizSubmissionCount.mockResolvedValue(0);
      mockedQuizSubmissionCreate.mockResolvedValue({
        id: 'sub-res',
        attemptNumber: 1,
      });

      const req = makeReq({
        params: { quizId: 'quiz-1' },
        body: { session_id: 'sess-sub', answers: [] },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await SubmissionController.submitQuiz(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          submission_id: 'sub-res',
        })
      );
    });
  });
});
