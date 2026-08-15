import { SubmissionService } from '../../src/services/submission.service';
import { QuizSession } from '../../src/models/QuizSubmission';
import { Quiz } from '../../src/models/Quiz';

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
    findByPk: jest.fn(),
  },
  QuizSubmission: {
    count: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock('../../src/models/StudentAnswer', () => ({
  StudentAnswer: {
    bulkCreate: jest.fn(),
  },
}));

describe('Security: Time-Bypass & Replay Interception Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects submissions where the deadline has elapsed (409 SUBMISSION_EXPIRED)', async () => {
    // 30 minute quiz (1800s) started 35 minutes ago (2100s ago)
    const thirtyFiveMinutesAgo = new Date(Date.now() - 35 * 60 * 1000);

    const expiredSession: any = {
      id: 'session-expired-1',
      studentId: 'student-123',
      quizId: 'quiz-time-1',
      startedAt: thirtyFiveMinutesAgo,
      timeLimitSeconds: 1800,
      submittedAt: null,
    };

    (QuizSession.findByPk as jest.Mock).mockResolvedValue(expiredSession);
    (Quiz.findByPk as jest.Mock).mockResolvedValue({
      id: 'quiz-time-1',
      timeLimitMinutes: 30,
      passingScore: 60,
      questions: [],
    });

    await expect(
      SubmissionService.submitQuiz('quiz-time-1', 'student-123', {
        sessionId: 'session-expired-1',
        answers: [],
        isAutoSubmitted: false,
      })
    ).rejects.toMatchObject({
      status: 409,
      code: 'SUBMISSION_EXPIRED',
    });
  });

  it('rejects duplicate submission replay attacks on completed sessions (409 ALREADY_SUBMITTED)', async () => {
    const completedSession: any = {
      id: 'session-completed-1',
      studentId: 'student-123',
      quizId: 'quiz-time-1',
      startedAt: new Date(),
      timeLimitSeconds: 1800,
      submittedAt: new Date(), // already submitted
    };

    (QuizSession.findByPk as jest.Mock).mockResolvedValue(completedSession);
    (Quiz.findByPk as jest.Mock).mockResolvedValue({
      id: 'quiz-time-1',
      timeLimitMinutes: 30,
      passingScore: 60,
      questions: [],
    });

    await expect(
      SubmissionService.submitQuiz('quiz-time-1', 'student-123', {
        sessionId: 'session-completed-1',
        answers: [],
      })
    ).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_SUBMITTED',
    });
  });

  it('rejects unauthorized session hijacking by foreign student (403 FORBIDDEN)', async () => {
    const victimSession: any = {
      id: 'session-victim-1',
      studentId: 'student-victim',
      quizId: 'quiz-time-1',
      startedAt: new Date(),
      timeLimitSeconds: 1800,
      submittedAt: null,
    };

    (QuizSession.findByPk as jest.Mock).mockResolvedValue(victimSession);
    (Quiz.findByPk as jest.Mock).mockResolvedValue({
      id: 'quiz-time-1',
      timeLimitMinutes: 30,
      passingScore: 60,
      questions: [],
    });

    await expect(
      SubmissionService.submitQuiz('quiz-time-1', 'student-attacker', {
        sessionId: 'session-victim-1',
        answers: [],
      })
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });
});
