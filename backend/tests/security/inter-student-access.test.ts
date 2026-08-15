import { StudentService } from '../../src/services/student.service';
import { User } from '../../src/models/User';
import { QuizSubmission, QuizSession } from '../../src/models/QuizSubmission';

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

describe('Security: Inter-Student Access Boundary & Ownership Guards (403 FORBIDDEN)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects Student A attempting to read Student B history (403 FORBIDDEN)', async () => {
    await expect(
      StudentService.getQuizHistory(
        'student-b-target',
        { id: 'student-a-attacker', role: 'student' }
      )
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('rejects Student A attempting to read Student B attempt detail (403 FORBIDDEN)', async () => {
    await expect(
      StudentService.getAttemptDetail(
        'student-b-target',
        'attempt-99',
        { id: 'student-a-attacker', role: 'student' }
      )
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('rejects Student A attempting to export Student B GDPR data bundle (403 FORBIDDEN)', async () => {
    await expect(
      StudentService.exportStudentData(
        'student-b-target',
        { id: 'student-a-attacker', role: 'student' }
      )
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('rejects Student A attempting to update Student B profile (403 FORBIDDEN)', async () => {
    await expect(
      StudentService.updateProfile(
        'student-b-target',
        { id: 'student-a-attacker', role: 'student' },
        { fullName: 'Hacked Name' }
      )
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('rejects Student A attempting to modify Student B password (403 FORBIDDEN)', async () => {
    await expect(
      StudentService.changePassword(
        'student-b-target',
        { id: 'student-a-attacker', role: 'student' },
        {
          oldPassword: 'Password123!',
          newPassword: 'HackedPassword123!',
          confirmPassword: 'HackedPassword123!',
        }
      )
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('allows Admin user to access any student history without 403 error', async () => {
    (QuizSubmission.findAndCountAll as jest.Mock).mockResolvedValue({
      rows: [],
      count: 0,
    });

    const result = await StudentService.getQuizHistory(
      'student-b-target',
      { id: 'admin-super-uuid', role: 'admin' }
    );

    expect(result.history).toEqual([]);
  });
});
