import { Request, Response } from 'express';
import { AdminService } from '../../src/services/admin.service';
import { AdminController } from '../../src/controllers/admin.controller';
import { User } from '../../src/models/User';
import { QuizSubmission, QuizSession } from '../../src/models/QuizSubmission';
import { StudentAnswer } from '../../src/models/StudentAnswer';
import { AuditLog } from '../../src/models/AuditLog';
import { writeAuditLog } from '../../src/middleware/auditLogger';

jest.mock('../../src/config/database', () => ({
  sequelize: {
    transaction: jest.fn(async (cb) => await cb({})),
  },
}));

jest.mock('../../src/models/User', () => ({
  User: {
    findByPk: jest.fn(),
    findOne: jest.fn(),
    findAndCountAll: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock('../../src/models/QuizSubmission', () => ({
  QuizSubmission: {
    findByPk: jest.fn(),
    findAll: jest.fn(),
    destroy: jest.fn(),
  },
  QuizSession: {
    destroy: jest.fn(),
  },
}));

jest.mock('../../src/models/StudentAnswer', () => ({
  StudentAnswer: {
    destroy: jest.fn(),
  },
}));

jest.mock('../../src/models/Quiz', () => ({
  Quiz: {
    findByPk: jest.fn(),
  },
}));

jest.mock('../../src/models/Question', () => ({
  Question: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
  },
  QuestionOption: {},
}));

jest.mock('../../src/models/AuditLog', () => ({
  AuditLog: {
    findAndCountAll: jest.fn(),
  },
}));

jest.mock('../../src/middleware/auditLogger', () => ({
  writeAuditLog: jest.fn().mockResolvedValue(true),
  audit: jest.fn(),
}));

const mockedUserFindByPk = User.findByPk as jest.Mock;
const mockedUserFindOne = User.findOne as jest.Mock;
const mockedUserFindAndCountAll = User.findAndCountAll as jest.Mock;
const mockedUserCreate = User.create as jest.Mock;
const mockedSubmissionFindByPk = QuizSubmission.findByPk as jest.Mock;
const mockedSubmissionFindAll = QuizSubmission.findAll as jest.Mock;
const mockedAuditLogFindAndCountAll = AuditLog.findAndCountAll as jest.Mock;
const mockedWriteAuditLog = writeAuditLog as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    user: { id: 'admin-1', username: 'admin', role: 'admin' },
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

describe('Task 8: Admin Endpoints (AdminService, AdminController, Audit Trails)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AdminService.createStudent & Audit Trail', () => {
    it('successfully provisions student and writes CREATE_USER audit log', async () => {
      mockedUserFindOne.mockResolvedValue(null);
      mockedUserCreate.mockResolvedValue({
        id: 'student-new',
        username: 'john_doe',
        email: 'john@example.com',
        fullName: 'John Doe',
        role: 'student',
        emailVerified: true,
        isActive: true,
        createdAt: new Date(),
      });

      const result = await AdminService.createStudent(
        {
          username: 'john_doe',
          email: 'john@example.com',
          fullName: 'John Doe',
        },
        'admin-1'
      );

      expect(result.student.id).toBe('student-new');
      expect(result.temporaryPassword).toBeDefined();
      expect(mockedWriteAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'CREATE_USER',
          resourceType: 'User',
          resourceId: 'student-new',
        })
      );
    });

    it('rejects duplicate email with 409 EMAIL_EXISTS', async () => {
      mockedUserFindOne.mockResolvedValue({ email: 'existing@example.com', username: 'other' });

      await expect(
        AdminService.createStudent(
          {
            username: 'john_doe',
            email: 'existing@example.com',
            fullName: 'John Doe',
          },
          'admin-1'
        )
      ).rejects.toMatchObject({
        status: 409,
        code: 'EMAIL_EXISTS',
      });
    });
  });

  describe('AdminService.deleteStudent (Soft & Hard Delete with Audit Logs)', () => {
    it('performs soft delete and writes DEACTIVATE_ACCOUNT audit log', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        role: 'student',
        isActive: true,
        save: mockSave,
      });

      const result = await AdminService.deleteStudent('student-1', 'admin-1', {
        hardDelete: false,
      });

      expect(result.success).toBe(true);
      expect(mockSave).toHaveBeenCalled();
      expect(mockedWriteAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'DEACTIVATE_ACCOUNT',
          resourceId: 'student-1',
        })
      );
    });

    it('performs hard delete when valid reason is provided and writes DELETE_ACCOUNT audit log', async () => {
      const mockDestroy = jest.fn().mockResolvedValue(true);
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        username: 'john',
        role: 'student',
        destroy: mockDestroy,
      });
      mockedSubmissionFindAll.mockResolvedValue([]);

      const result = await AdminService.deleteStudent('student-1', 'admin-1', {
        hardDelete: true,
        reason: 'Student left the university institution permanently',
      });

      expect(result.success).toBe(true);
      expect(mockDestroy).toHaveBeenCalled();
      expect(mockedWriteAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'DELETE_ACCOUNT',
          resourceId: 'student-1',
          reason: 'Student left the university institution permanently',
        })
      );
    });

    it('rejects hard delete if reason is missing with 400 REASON_REQUIRED', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'student-1',
        role: 'student',
      });

      await expect(
        AdminService.deleteStudent('student-1', 'admin-1', {
          hardDelete: true,
          reason: '', // missing reason
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'REASON_REQUIRED',
      });
    });

    it('rejects deleting admin accounts with 403 FORBIDDEN', async () => {
      mockedUserFindByPk.mockResolvedValue({
        id: 'admin-2',
        role: 'admin',
      });

      await expect(
        AdminService.deleteStudent('admin-2', 'admin-1')
      ).rejects.toMatchObject({
        status: 403,
        code: 'FORBIDDEN',
      });
    });
  });

  describe('AdminService.adjustSubmissionScore & Audit Trail', () => {
    it('adjusts score, recomputes passed state, and logs MODIFY_SCORE audit', async () => {
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedSubmissionFindByPk.mockResolvedValue({
        id: 'sub-1',
        quizId: 'quiz-1',
        studentId: 'student-1',
        score: 50,
        passed: false,
        Quiz: { passingScore: 60 },
        save: mockSave,
      });

      const result = await AdminService.adjustSubmissionScore('sub-1', 'admin-1', {
        newScore: 75,
        reason: 'Grade curve adjustment approved by teacher',
      });

      expect(result.new_score).toBe(75);
      expect(result.passed).toBe(true);
      expect(mockSave).toHaveBeenCalled();
      expect(mockedWriteAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'MODIFY_SCORE',
          resourceType: 'QuizSubmission',
          resourceId: 'sub-1',
          changes: expect.objectContaining({
            oldScore: 50,
            newScore: 75,
            newPassed: true,
          }),
        })
      );
    });

    it('rejects adjustment without reason with 400 REASON_REQUIRED', async () => {
      await expect(
        AdminService.adjustSubmissionScore('sub-1', 'admin-1', {
          newScore: 80,
          reason: '',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'REASON_REQUIRED',
      });
    });
  });

  describe('AdminController Unit Tests', () => {
    it('createStudent returns 201 with created student payload', async () => {
      mockedUserFindOne.mockResolvedValue(null);
      mockedUserCreate.mockResolvedValue({
        id: 'std-ctrl',
        username: 'stdctrl',
        email: 'std@example.com',
        fullName: 'Student Control',
      });

      const req = makeReq({
        body: { username: 'stdctrl', email: 'std@example.com', fullName: 'Student Control' },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AdminController.createStudent(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(201);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          student: expect.any(Object),
        })
      );
    });

    it('adjustSubmissionScore returns 200 with updated score payload', async () => {
      mockedSubmissionFindByPk.mockResolvedValue({
        id: 'sub-ctrl',
        score: 40,
        passed: false,
        Quiz: { passingScore: 60 },
        save: jest.fn().mockResolvedValue(true),
      });

      const req = makeReq({
        params: { id: 'sub-ctrl' },
        body: { newScore: 85, reason: 'Approved bonus points' },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AdminController.adjustSubmissionScore(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          submission: expect.objectContaining({ new_score: 85 }),
        })
      );
    });
  });
});
