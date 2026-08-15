import { Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import { Quiz, QuizQuestion } from '../models/Quiz';
import { Question, QuestionOption } from '../models/Question';
import { QuizSession, QuizSubmission } from '../models/QuizSubmission';
import { StudentAnswer } from '../models/StudentAnswer';
import { GradingService, SubmittedAnswerItem } from './grading.service';
import { encryptData } from '../config/encryption';
import { createAppError } from '../middleware/errorHandler';

export interface SubmitQuizDto {
  sessionId: string;
  answers: SubmittedAnswerItem[];
  isAutoSubmitted?: boolean;
}

export interface StartSessionResult {
  session_id: string;
  quiz_id: string;
  title: string;
  time_limit_seconds: number;
  timeLimitSeconds: number;
  started_at: Date;
  startedAt: Date;
  questions: any[];
}

export interface SubmitQuizResult {
  success: boolean;
  submission_id: string;
  score: number;
  passed: boolean;
  time_spent_seconds: number;
  attempt_number: number;
  total_questions: number;
  correct_count: number;
  details: any[];
}

export class SubmissionService {
  /**
   * Start a new quiz session with cached time limit and scrubbed questions
   */
  public static async startSession(
    quizId: string,
    studentId: string,
    role = 'student'
  ): Promise<StartSessionResult> {
    const quiz = await Quiz.findByPk(quizId, {
      include: [
        {
          model: Question,
          as: 'questions',
          include: [
            {
              model: QuestionOption,
              as: 'options',
              attributes: ['id', 'optionText', 'optionOrder'],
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

    if (role === 'student') {
      if (!quiz.isPublished) {
        throw createAppError(
          404,
          'NOT_FOUND',
          'Quiz not found or not published'
        );
      }
      if (quiz.accessLevel === 'PRIVATE') {
        throw createAppError(
          403,
          'FORBIDDEN',
          'You do not have access to this quiz'
        );
      }
    }

    const timeLimitSeconds = quiz.timeLimitMinutes * 60;

    const session = await QuizSession.create({
      studentId,
      quizId,
      startedAt: new Date(),
      timeLimitSeconds,
    });

    const quizJson = quiz.toJSON() as any;
    const scrubbedQuestions = (quizJson.questions || []).map((q: any) => ({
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

    return {
      session_id: session.id,
      quiz_id: quiz.id,
      title: quiz.title,
      time_limit_seconds: timeLimitSeconds,
      timeLimitSeconds,
      started_at: session.startedAt,
      startedAt: session.startedAt,
      questions: scrubbedQuestions,
    };
  }

  /**
   * Submit quiz with strict server-side deadline verification and AES-256 encrypted answers
   */
  public static async submitQuiz(
    quizId: string,
    studentId: string,
    payload: SubmitQuizDto
  ): Promise<SubmitQuizResult> {
    const { sessionId, answers = [], isAutoSubmitted = false } = payload;

    if (!sessionId) {
      throw createAppError(400, 'VALIDATION_ERROR', 'sessionId is required');
    }

    const session = await QuizSession.findByPk(sessionId);
    if (!session) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz session not found');
    }

    if (session.studentId !== studentId || session.quizId !== quizId) {
      throw createAppError(
        403,
        'FORBIDDEN',
        'Session does not match authenticated user or quiz'
      );
    }

    if (session.submittedAt) {
      throw createAppError(
        409,
        'ALREADY_SUBMITTED',
        'This quiz session has already been submitted'
      );
    }

    const now = new Date();
    const startTime = new Date(session.startedAt).getTime();
    const maxDurationMs = (session.timeLimitSeconds + 5) * 1000; // 5-second network grace window
    const elapsedMs = now.getTime() - startTime;

    // Server-side deadline check (SPEC §3 Boundary 4 & §4)
    if (elapsedMs > maxDurationMs && !isAutoSubmitted) {
      throw createAppError(
        409,
        'SUBMISSION_EXPIRED',
        'Submission rejected: Quiz time limit has expired'
      );
    }

    // Fetch quiz with questions and correct options for grading
    const quiz = await Quiz.findByPk(quizId, {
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
    });

    if (!quiz) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz not found');
    }

    const quizQuestions: Question[] = (quiz as any).questions || [];
    const gradingResult = GradingService.gradeSubmission(
      answers,
      quizQuestions,
      quiz.passingScore
    );

    const timeSpentSeconds = Math.min(
      session.timeLimitSeconds,
      Math.max(1, Math.floor(elapsedMs / 1000))
    );

    const submission = await sequelize.transaction(async (t: Transaction) => {
      session.submittedAt = now;
      await session.save({ transaction: t });

      const prevCount = await QuizSubmission.count({
        where: { quizId, studentId },
        transaction: t,
      });
      const attemptNumber = prevCount + 1;

      const createdSubmission = await QuizSubmission.create(
        {
          quizId,
          studentId,
          sessionId: session.id,
          submittedAt: now,
          score: gradingResult.score,
          passed: gradingResult.passed,
          timeSpentSeconds,
          isAutoSubmitted,
          attemptNumber,
        },
        { transaction: t }
      );

      // Encrypt answers at rest using AES-256-GCM
      const answerRecords = gradingResult.details.map((detail) => ({
        submissionId: createdSubmission.id,
        questionId: detail.questionId,
        studentAnswer: encryptData(detail.submittedAnswer || ''),
        isCorrect: detail.isCorrect,
      }));

      if (answerRecords.length > 0) {
        await StudentAnswer.bulkCreate(answerRecords, { transaction: t });
      }

      return createdSubmission;
    });

    return {
      success: true,
      submission_id: submission.id,
      score: gradingResult.score,
      passed: gradingResult.passed,
      time_spent_seconds: timeSpentSeconds,
      attempt_number: submission.attemptNumber,
      total_questions: gradingResult.totalQuestions,
      correct_count: gradingResult.correctCount,
      details: gradingResult.details,
    };
  }
}
