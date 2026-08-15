import { Request, Response } from 'express';
import bcryptjs from 'bcryptjs';
import { StudentService } from '../../src/services/student.service';
import { StudentController } from '../../src/controllers/student.controller';
import { User } from '../../src/models/User';
import { QuizSubmission, QuizSession } from '../../src/models/QuizSubmission';
import { encryptData } from '../../src/config/encryption';

jest.mock('../../src/config/database', () => ({
  sequelize: {
    transaction: jest.fn(async (cb) => await cb({})),
  },
}));

jest.mock('../../src/models/User', () => ({
  User: {
    findByPk: jest.fn(),
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/models/QuizSubmission', () => ({
  QuizSubmission: {
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
  },
  QuizSession: {
    findAll: jest.fn(),
  },
}));

jest.mock('../../src/models/StudentAnswer', () => ({
  StudentAnswer: {
    bulkCreate: jest.fn(),
  },
}));

jest.mock('../../src/models/Quiz', () => ({
  Quiz: {
    findByPk: jest.fn(),
  },
  QuizQuestion: {},
}));

jest.mock('../../src/models/Question', () => ({
  Question: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
  },
  QuestionOption: {},
}));

const mockedUserFindByPk = User.findByPk as jest.Mock;
const mockedUserFindOne = User.findOne as jest.Mock;
const mockedSubmissionFindAndCountAll = QuizSubmission.findAndCountAll as jest.Mock;
const mockedSubmissionFindOne = QuizSubmission.findOne as jest.Mock;
const mockedSessionFindAll = QuizSession.findAll as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    user: { id: 'student-1', username: 'student1', role: 'student' },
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

describe('Task 7: History & Student Profile (StudentService, StudentController, Security Boundaries)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('StudentService.getQuizHistory & Inter-Student Isolation', () => {
    it('allows student to fetch their own quiz history', async () => {
      mockedSubmissionFindAndCountAll.mockResolvedValue({
        rows: [
          {
            toJSON: () => ({
              id: 'sub-1',
              quizId: 'quiz-1',
              score: 90,
              passed: true,
              timeSpentSeconds: 120,
              attemptNumber: 1,
              Quiz: { title: 'JS Exam', passingScore: 60 },
            }),
          },
        ],
        count: 1,
      });

      const result = await StudentService.getQuizHistory(
        'student-1',
        { id: 'student-1', role: 'student' },
        { page: 1, limit: 10 }
      );

      expect(result.history.length).toBe(1);
      expect(result.history[0].score).toBe(90);
    });

    it('rejects cross-student history lookup with 403 FORBIDDEN (Inter-Student Isolation)', async () => {
      await expect(
        StudentService.getQuizHistory(
          'student-2', // Student 1 requesting Student 2's data
          { id: 'student-1', role: 'student' }
        )
      ).rejects.toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
      });
    });

    it('allows admin to fetch any student’s history', async () => {
      mockedSubmissionFindAndCountAll.mockResolvedValue({
        rows: [],
        count: 0,
      });

      const result = await StudentService.getQuizHistory(
        'student-2',
        { id: 'admin-1', role: 'admin' }
      );

      expect(result.history).toEqual([]);
    });
  });

  describe('StudentService.getAttemptDetail & Answer Decryption', () => {
    it('decrypts encrypted student answers and combines question details', async () => {
      const encryptedAnswer = encryptData('Sample answer text');

      mockedSubmissionFindOne.mockResolvedValue({
        toJSON: () => ({
          id: 'sub-1',
          studentId: 'student-1',
          quizId: 'quiz-1',
          score: 100,
          passed: true,
          Quiz: {
            title: 'Math Quiz',
            questions: [
              {
                id: 'q-1',
                text: 'What is 2+2?',
                questionType: 'multiple_choice',
                explanation: 'Math logic',
                options: [{ id: 'opt-1', optionText: '4', isCorrect: true }],
              },
            ],
          },
          answers: [
            {
              questionId: 'q-1',
              studentAnswer: encryptedAnswer,
              isCorrect: true,
            },
          ],
        }),
      });

      const result = await StudentService.getAttemptDetail(
        'student-1',
        'sub-1',
        { id: 'student-1', role: 'student' }
      );

      expect(result.submission_id).toBe('sub-1');
      const questions = result.questions as any[];
      expect(questions[0].student_answer).toBe('Sample answer text'); // Successfully decrypted!
      expect(questions[0].is_correct).toBe(true);
      expect(questions[0].explanation).toBe('Math logic');
    });

    it('throws 404 when attempt detail is not found', async () => {
      mockedSubmissionFindOne.mockResolvedValue(null);

      await expect(
        StudentService.getAttemptDetail(
          'student-1',
          'sub-missing',
          { id: 'student-1', role: 'student' }
        )
      ).rejects.toMatchObject({
        status: 404,
        code: 'NOT_FOUND',
      });
    });
  });

  describe('StudentService Profile & Password Management', () => {
    it('updates profile and validates duplicate emails', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        email: 'old@example.com',
        fullName: 'Old Name',
        save: mockSave,
      });
      mockedUserFindOne.mockResolvedValue(null); // No duplicate

      const result = await StudentService.updateProfile(
        'student-1',
        { id: 'student-1', role: 'student' },
        { fullName: 'New Name', email: 'new@example.com' }
      );

      expect(mockSave).toHaveBeenCalledTimes(1);
    });

    it('rejects duplicate email with 409 EMAIL_ALREADY_EXISTS', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        email: 'old@example.com',
      });
      mockedUserFindOne.mockResolvedValue({ id: 'student-2', email: 'existing@example.com' });

      await expect(
        StudentService.updateProfile(
          'student-1',
          { id: 'student-1', role: 'student' },
          { email: 'existing@example.com' }
        )
      ).rejects.toMatchObject({
        status: 409,
        code: 'EMAIL_ALREADY_EXISTS',
      });
    });

    it('validates old password and updates password hash', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      const mockValidate = jest.fn().mockResolvedValue(true);

      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        validatePassword: mockValidate,
        save: mockSave,
      });

      const result = await StudentService.changePassword(
        'student-1',
        { id: 'student-1', role: 'student' },
        {
          oldPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!',
          confirmPassword: 'NewPassword123!',
        }
      );

      expect(result.success).toBe(true);
      expect(mockValidate).toHaveBeenCalledWith('OldPassword123!');
      expect(mockSave).toHaveBeenCalledTimes(1);
    });

    it('rejects invalid old password with 400 INVALID_CREDENTIALS', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        validatePassword: jest.fn().mockResolvedValue(false), // wrong old password
      });

      await expect(
        StudentService.changePassword(
          'student-1',
          { id: 'student-1', role: 'student' },
          {
            oldPassword: 'WrongPassword!',
            newPassword: 'NewPassword123!',
          }
        )
      ).rejects.toMatchObject({
        status: 400,
        code: 'INVALID_CREDENTIALS',
      });
    });
  });

  describe('StudentService GDPR Data Export', () => {
    it('exports complete structured student data bundle', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        username: 'student1',
        email: 'student@example.com',
        fullName: 'Student One',
        role: 'student',
        emailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });
      mockedSubmissionFindAndCountAll.mockResolvedValue({
        rows: [],
        count: 0,
      });
      mockedSessionFindAll.mockResolvedValue([]);

      const result = await StudentService.exportStudentData('student-1', {
        id: 'student-1',
        role: 'student',
      });

      expect(result.export_metadata).toBeDefined();
      expect((result.export_metadata as any).gdpr_article_20_compliant).toBe(true);
      expect(result.profile).toBeDefined();
    });
  });

  describe('StudentController Unit Tests', () => {
    it('getQuizHistory returns 200 with history payload', async () => {
      mockedSubmissionFindAndCountAll.mockResolvedValue({
        rows: [],
        count: 0,
      });

      const req = makeReq({ params: { id: 'student-1' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await StudentController.getQuizHistory(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          history: expect.any(Array),
        })
      );
    });

    it('exportData returns 200 with export metadata', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        username: 'student1',
        email: 'student@example.com',
        fullName: 'Student One',
      });
      mockedSubmissionFindAndCountAll.mockResolvedValue({ rows: [], count: 0 });
      mockedSessionFindAll.mockResolvedValue([]);

      const req = makeReq({ params: { id: 'student-1' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await StudentController.exportData(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          export_metadata: expect.any(Object),
        })
      );
    });
  });
});
