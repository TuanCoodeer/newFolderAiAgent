import { parseQuestionTxt } from '../../src/utils/txtParser';
import { QuizService } from '../../src/services/quiz.service';
import { SubmissionService } from '../../src/services/submission.service';
import { StudentService } from '../../src/services/student.service';
import { Quiz, QuizQuestion } from '../../src/models/Quiz';
import { Question } from '../../src/models/Question';
import { QuizSession, QuizSubmission } from '../../src/models/QuizSubmission';
import { StudentAnswer } from '../../src/models/StudentAnswer';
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

jest.mock('../../src/models/Question', () => ({
  Question: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
  },
  QuestionOption: {},
}));

jest.mock('../../src/models/Quiz', () => ({
  Quiz: {
    create: jest.fn(),
    findByPk: jest.fn(),
  },
  QuizQuestion: {
    bulkCreate: jest.fn(),
    count: jest.fn(),
  },
}));

jest.mock('../../src/models/QuizSubmission', () => ({
  QuizSession: {
    create: jest.fn(),
    findByPk: jest.fn(),
  },
  QuizSubmission: {
    create: jest.fn(),
    count: jest.fn(),
    findOne: jest.fn(),
  },
}));

jest.mock('../../src/models/StudentAnswer', () => ({
  StudentAnswer: {
    bulkCreate: jest.fn(),
  },
}));

describe('Integration Flow: Quiz Lifecycle (Import -> Build -> Start -> Auto-Grade -> Encrypted Review)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('executes full end-to-end quiz lifecycle with AES-256 encryption and auto-grading', async () => {
    // 1. IMPORT QUESTIONS FROM TXT SPEC FORMAT
    const rawTxt = `[Question]
text: What is the output of typeof null in JavaScript?
type: multiple_choice
category: JavaScript
difficulty: medium
[Option]
text: "object"
correct: true
[Option]
text: "null"
correct: false
[Explanation]
text: Historic JavaScript design flaw.

[Question]
text: PostgreSQL supports JSONB data types.
type: true_false
category: Database
difficulty: easy
[Option]
text: True
correct: true
[Option]
text: False
correct: false
[Explanation]
text: JSONB is binary JSON in PostgreSQL.`;

    const parsed = parseQuestionTxt(rawTxt);
    expect(parsed.questions.length).toBe(2);
    expect(parsed.questions[0].questionType).toBe('multiple_choice');
    expect(parsed.questions[1].questionType).toBe('true_false');

    // 2. QUIZ BUILDER
    const mockCreatedQuiz: any = {
      id: 'quiz-int-1',
      title: 'Full Stack Mastery Quiz',
      description: 'Comprehensive JS & SQL Assessment',
      timeLimitMinutes: 30,
      passingScore: 50,
      accessLevel: 'PUBLIC',
      isPublished: true,
      createdById: 'teacher-1',
      toJSON: () => ({
        id: 'quiz-int-1',
        title: 'Full Stack Mastery Quiz',
        timeLimitMinutes: 30,
        passingScore: 50,
        isPublished: true,
        questions: [
          {
            id: 'q-1',
            text: 'What is the output of typeof null in JavaScript?',
            questionType: 'multiple_choice',
            options: [
              { id: 'opt-a', optionText: '"object"' },
              { id: 'opt-b', optionText: '"null"' },
            ],
          },
          {
            id: 'q-2',
            text: 'PostgreSQL supports JSONB data types.',
            questionType: 'true_false',
            options: [
              { id: 'opt-t', optionText: 'True' },
              { id: 'opt-f', optionText: 'False' },
            ],
          },
        ],
      }),
    };

    (Quiz.create as jest.Mock).mockResolvedValue(mockCreatedQuiz);
    (Question.findAll as jest.Mock).mockResolvedValue([{ id: 'q-1' }, { id: 'q-2' }]);
    (QuizQuestion.bulkCreate as jest.Mock).mockResolvedValue([]);

    const createdQuiz = await QuizService.createQuiz(
      {
        title: 'Full Stack Mastery Quiz',
        description: 'Comprehensive JS & SQL Assessment',
        timeLimitMinutes: 30,
        passingScore: 50,
        accessLevel: 'PUBLIC',
        questionIds: ['q-1', 'q-2'],
      },
      'teacher-1'
    );

    expect(createdQuiz.id).toBe('quiz-int-1');

    // 3. STUDENT STARTS SESSION (Scrubbing verification)
    (Quiz.findByPk as jest.Mock).mockResolvedValue(mockCreatedQuiz);
    (QuizSession.create as jest.Mock).mockResolvedValue({
      id: 'session-int-99',
      studentId: 'student-uuid-42',
      quizId: 'quiz-int-1',
      startedAt: new Date(),
      timeLimitSeconds: 1800,
    });

    const sessionStart = await SubmissionService.startSession(
      'quiz-int-1',
      'student-uuid-42',
      'student'
    );

    expect(sessionStart.session_id).toBe('session-int-99');
    expect(sessionStart.questions.length).toBe(2);
    expect((sessionStart.questions[0] as any).correctAnswer).toBeUndefined();
    expect((sessionStart.questions[0] as any).explanation).toBeUndefined();

    // 4. STUDENT SUBMITS ANSWERS (1 Correct '"object"', 1 Incorrect 'False')
    (QuizSession.findByPk as jest.Mock).mockResolvedValue({
      id: 'session-int-99',
      studentId: 'student-uuid-42',
      quizId: 'quiz-int-1',
      startedAt: new Date(),
      timeLimitSeconds: 1800,
      submittedAt: null,
      save: jest.fn().mockResolvedValue(true),
    });

    const mockGradingQuestions: any = [
      {
        id: 'q-1',
        text: 'What is the output of typeof null in JavaScript?',
        questionType: 'multiple_choice',
        explanation: 'Historic JavaScript design flaw.',
        options: [
          { id: 'opt-a', optionText: '"object"', isCorrect: true },
          { id: 'opt-b', optionText: '"null"', isCorrect: false },
        ],
      },
      {
        id: 'q-2',
        text: 'PostgreSQL supports JSONB data types.',
        questionType: 'true_false',
        explanation: 'JSONB is binary JSON in PostgreSQL.',
        options: [
          { id: 'opt-t', optionText: 'True', isCorrect: true },
          { id: 'opt-f', optionText: 'False', isCorrect: false },
        ],
      },
    ];

    (Quiz.findByPk as jest.Mock).mockResolvedValue({
      id: 'quiz-int-1',
      passingScore: 50,
      timeLimitMinutes: 30,
      questions: mockGradingQuestions,
    });

    (QuizSubmission.count as jest.Mock).mockResolvedValue(0);
    (QuizSubmission.create as jest.Mock).mockResolvedValue({
      id: 'sub-int-777',
      attemptNumber: 1,
    });
    (StudentAnswer.bulkCreate as jest.Mock).mockResolvedValue([]);

    const submissionResult = await SubmissionService.submitQuiz(
      'quiz-int-1',
      'student-uuid-42',
      {
        sessionId: 'session-int-99',
        answers: [
          { questionId: 'q-1', answer: '"object"' },
          { questionId: 'q-2', answer: 'False' },
        ],
      }
    );

    expect(submissionResult.submission_id).toBe('sub-int-777');
    expect(submissionResult.score).toBe(50.0);
    expect(submissionResult.passed).toBe(true);
    expect(submissionResult.correct_count).toBe(1);
    expect(submissionResult.total_questions).toBe(2);

    // Verify AES-256 encrypted storage
    const bulkCalls = (StudentAnswer.bulkCreate as jest.Mock).mock.calls[0][0];
    expect(bulkCalls.length).toBe(2);
    expect(bulkCalls[0].studentAnswer).toBeDefined();
    // Ciphertext contains colons separating iv:tag:ciphertext
    expect(bulkCalls[0].studentAnswer).toMatch(/:/);

    // 5. STUDENT ATTEMPT REVIEW WITH DECRYPTED ANSWERS
    const encryptedRaw = encryptData('"object"');
    (QuizSubmission.findOne as jest.Mock).mockResolvedValue({
      toJSON: () => ({
        id: 'sub-int-777',
        quizId: 'quiz-int-1',
        studentId: 'student-uuid-42',
        score: 50.0,
        passed: true,
        submittedAt: new Date(),
        timeSpentSeconds: 120,
        attemptNumber: 1,
        isAutoSubmitted: false,
        Quiz: { id: 'quiz-int-1', title: 'Full Stack Mastery Quiz', passingScore: 50, questions: mockGradingQuestions },
        answers: [
          {
            questionId: 'q-1',
            studentAnswer: encryptedRaw,
            isCorrect: true,
          },
        ],
      }),
    });

    const review: any = await StudentService.getAttemptDetail(
      'student-uuid-42',
      'sub-int-777',
      { id: 'student-uuid-42', role: 'student' }
    );

    expect(review.quiz_title).toBe('Full Stack Mastery Quiz');
    expect(review.score).toBe(50.0);
    expect(review.questions[0].student_answer).toBe('"object"'); // Successfully decrypted!
    expect(review.questions[0].explanation).toBe('Historic JavaScript design flaw.');
  });
});
