import { Op } from 'sequelize';
import bcryptjs from 'bcryptjs';
import { User } from '../models/User';
import { QuizSubmission, QuizSession } from '../models/QuizSubmission';
import { StudentAnswer } from '../models/StudentAnswer';
import { Quiz } from '../models/Quiz';
import { Question, QuestionOption } from '../models/Question';
import { decryptData } from '../config/encryption';
import { createAppError } from '../middleware/errorHandler';

export interface UserContext {
  id: string;
  role: string;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface UpdateProfileDto {
  fullName?: string;
  email?: string;
}

export interface ChangePasswordDto {
  oldPassword: string;
  newPassword: string;
  confirmPassword?: string;
}

export class StudentService {
  /**
   * Helper to enforce student data ownership boundary
   */
  private static checkOwnership(studentId: string, requestUser: UserContext): void {
    if (requestUser.role !== 'admin' && requestUser.id !== studentId) {
      throw createAppError(
        403,
        'FORBIDDEN',
        'You do not have permission to access another student’s data'
      );
    }
  }

  /**
   * Get paginated quiz submission history for a student
   */
  public static async getQuizHistory(
    studentId: string,
    requestUser: UserContext,
    query: PaginationQuery = {}
  ): Promise<{
    history: any[];
    pagination: {
      current_page: number;
      total_pages: number;
      total_submissions: number;
      limit: number;
    };
  }> {
    this.checkOwnership(studentId, requestUser);

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const offset = (page - 1) * limit;

    const { rows: submissions, count: total } =
      await QuizSubmission.findAndCountAll({
        where: { studentId },
        limit,
        offset,
        order: [['submitted_at', 'DESC']],
        include: [
          {
            model: Quiz,
            attributes: [
              'id',
              'title',
              'description',
              'timeLimitMinutes',
              'passingScore',
              'accessLevel',
            ],
          },
        ],
      });

    const history = submissions.map((s) => {
      const json = s.toJSON() as any;
      return {
        id: json.id,
        quiz_id: json.quizId,
        quiz_title: json.Quiz?.title || 'Unknown Quiz',
        score: Number(json.score),
        passed: json.passed,
        passing_score: json.Quiz?.passingScore || 60,
        time_spent_seconds: json.timeSpentSeconds,
        attempt_number: json.attemptNumber,
        is_auto_submitted: json.isAutoSubmitted,
        submitted_at: json.submittedAt,
        quiz: json.Quiz,
      };
    });

    return {
      history,
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit) || 1,
        total_submissions: total,
        limit,
      },
    };
  }

  /**
   * Get single attempt detail with server-side decrypted answers and explanations
   */
  public static async getAttemptDetail(
    studentId: string,
    attemptId: string,
    requestUser: UserContext
  ): Promise<Record<string, unknown>> {
    this.checkOwnership(studentId, requestUser);

    const submission = await QuizSubmission.findOne({
      where: {
        id: attemptId,
        studentId,
      },
      include: [
        {
          model: Quiz,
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
        },
        {
          model: StudentAnswer,
          as: 'answers',
        },
      ],
    });

    if (!submission) {
      throw createAppError(404, 'NOT_FOUND', 'Quiz submission attempt not found');
    }

    const subJson = submission.toJSON() as any;
    const answerMap = new Map<string, { decryptedAnswer: string; isCorrect: boolean }>();

    for (const ans of subJson.answers || []) {
      let decrypted = '';
      try {
        decrypted = decryptData(ans.studentAnswer);
      } catch {
        decrypted = ans.studentAnswer;
      }
      answerMap.set(ans.questionId, {
        decryptedAnswer: decrypted,
        isCorrect: ans.isCorrect,
      });
    }

    const quizQuestions = subJson.Quiz?.questions || [];
    const questionDetails = quizQuestions.map((q: any) => {
      const studentAnsData = answerMap.get(q.id);
      const correctOpt = (q.options || []).find((opt: any) => opt.isCorrect);

      return {
        question_id: q.id,
        question_text: q.text,
        question_type: q.questionType,
        category: q.category,
        difficulty: q.difficulty,
        student_answer: studentAnsData?.decryptedAnswer || '',
        is_correct: Boolean(studentAnsData?.isCorrect),
        correct_answer: correctOpt ? correctOpt.optionText : '',
        explanation: q.explanation || null,
        options: (q.options || []).map((opt: any) => ({
          id: opt.id,
          text: opt.optionText,
          is_correct: opt.isCorrect,
        })),
      };
    });

    return {
      submission_id: subJson.id,
      quiz_id: subJson.quizId,
      quiz_title: subJson.Quiz?.title || 'Unknown Quiz',
      student_id: subJson.studentId,
      score: Number(subJson.score),
      passed: subJson.passed,
      passing_score: subJson.Quiz?.passingScore || 60,
      time_spent_seconds: subJson.timeSpentSeconds,
      attempt_number: subJson.attemptNumber,
      is_auto_submitted: subJson.isAutoSubmitted,
      submitted_at: subJson.submittedAt,
      questions: questionDetails,
    };
  }

  /**
   * Get student profile
   */
  public static async getProfile(
    studentId: string,
    requestUser: UserContext
  ): Promise<Record<string, unknown>> {
    this.checkOwnership(studentId, requestUser);

    const user = await User.findByPk(studentId, {
      attributes: [
        'id',
        'username',
        'email',
        'fullName',
        'role',
        'emailVerified',
        'isActive',
        'createdAt',
      ],
    });

    if (!user) {
      throw createAppError(404, 'NOT_FOUND', 'Student profile not found');
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.fullName,
      fullName: user.fullName,
      role: user.role,
      email_verified: user.emailVerified,
      emailVerified: user.emailVerified,
      is_active: user.isActive,
      isActive: user.isActive,
      created_at: user.createdAt,
    };
  }

  /**
   * Update student profile
   */
  public static async updateProfile(
    studentId: string,
    requestUser: UserContext,
    data: UpdateProfileDto
  ): Promise<Record<string, unknown>> {
    this.checkOwnership(studentId, requestUser);

    const user = await User.findByPk(studentId);
    if (!user) {
      throw createAppError(404, 'NOT_FOUND', 'Student not found');
    }

    if (data.fullName !== undefined) {
      user.fullName = data.fullName.trim();
    }

    if (data.email !== undefined) {
      const emailNorm = data.email.toLowerCase().trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailNorm)) {
        throw createAppError(400, 'INVALID_EMAIL', 'Invalid email address format');
      }

      if (emailNorm !== user.email) {
        const duplicate = await User.findOne({
          where: { email: emailNorm, id: { [Op.ne]: studentId } },
        });
        if (duplicate) {
          throw createAppError(409, 'EMAIL_ALREADY_EXISTS', 'Email is already in use');
        }
        user.email = emailNorm;
        user.emailVerified = false; // Require re-verification on email change
      }
    }

    await user.save();

    return this.getProfile(studentId, requestUser);
  }

  /**
   * Change password with old password verification and complexity validation
   */
  public static async changePassword(
    studentId: string,
    requestUser: UserContext,
    data: ChangePasswordDto
  ): Promise<{ success: boolean; message: string }> {
    this.checkOwnership(studentId, requestUser);

    const { oldPassword, newPassword, confirmPassword } = data;

    if (!oldPassword || !newPassword) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Both old password and new password are required'
      );
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      throw createAppError(
        400,
        'PASSWORDS_DO_NOT_MATCH',
        'New password and confirm password do not match'
      );
    }

    const user = await User.findByPk(studentId);
    if (!user) {
      throw createAppError(404, 'NOT_FOUND', 'User not found');
    }

    const isValidOld = await user.validatePassword(oldPassword);
    if (!isValidOld) {
      throw createAppError(400, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    }

    // Complexity validation
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      throw createAppError(
        400,
        'WEAK_PASSWORD',
        'New password must be at least 8 characters long and contain uppercase, lowercase, and a number or symbol'
      );
    }

    user.passwordHash = await bcryptjs.hash(newPassword, 10);
    await user.save();

    return {
      success: true,
      message: 'Password changed successfully',
    };
  }

  /**
   * GDPR Data Portability Export
   */
  public static async exportStudentData(
    studentId: string,
    requestUser: UserContext
  ): Promise<Record<string, unknown>> {
    this.checkOwnership(studentId, requestUser);

    const userProfile = await this.getProfile(studentId, requestUser);
    const { history } = await this.getQuizHistory(studentId, requestUser, {
      limit: 100,
    });

    const detailedAttempts = await Promise.all(
      history.map((h) => this.getAttemptDetail(studentId, h.id, requestUser))
    );

    const sessions = await QuizSession.findAll({
      where: { studentId },
      order: [['started_at', 'DESC']],
    });

    return {
      export_metadata: {
        student_id: studentId,
        exported_at: new Date().toISOString(),
        gdpr_article_20_compliant: true,
        version: '1.0',
      },
      profile: userProfile,
      quiz_history_summary: history,
      detailed_submissions: detailedAttempts,
      sessions: sessions.map((s) => s.toJSON()),
    };
  }
}
