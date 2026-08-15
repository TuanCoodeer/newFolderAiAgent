import crypto from 'crypto';
import bcryptjs from 'bcryptjs';
import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from '../models/User';
import { QuizSubmission, QuizSession } from '../models/QuizSubmission';
import { StudentAnswer } from '../models/StudentAnswer';
import { Quiz } from '../models/Quiz';
import { AuditLog } from '../models/AuditLog';
import { writeAuditLog } from '../middleware/auditLogger';
import { createAppError } from '../middleware/errorHandler';

export interface CreateStudentDto {
  username: string;
  email: string;
  fullName: string;
  temporaryPassword?: string;
}

export interface ListStudentsQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export interface DeleteStudentOptions {
  hardDelete?: boolean;
  reason?: string;
}

export interface AdjustScoreDto {
  newScore: number;
  reason: string;
}

export class AdminService {
  /**
   * Provision a new student account with temporary password and audit log
   */
  public static async createStudent(
    data: CreateStudentDto,
    actorId: string
  ): Promise<{ student: any; temporaryPassword: string }> {
    const { username, email, fullName, temporaryPassword: userTempPass } = data;

    if (!username || !email || !fullName) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Username, email, and fullName are required'
      );
    }

    const emailNorm = email.toLowerCase().trim();
    const usernameNorm = username.trim();

    // Check existing
    const existing = await User.findOne({
      where: {
        [Op.or]: [{ email: emailNorm }, { username: usernameNorm }],
      },
    });

    if (existing) {
      if (existing.email === emailNorm) {
        throw createAppError(409, 'EMAIL_EXISTS', 'Email is already registered');
      }
      throw createAppError(409, 'USERNAME_EXISTS', 'Username is already taken');
    }

    // Generate random 12-char secure temporary password if not provided
    const tempPassword =
      userTempPass ||
      `Temp!${crypto.randomBytes(4).toString('hex')}A1`;

    const passwordHash = await bcryptjs.hash(tempPassword, 10);

    const student = await User.create({
      username: usernameNorm,
      email: emailNorm,
      fullName: fullName.trim(),
      passwordHash,
      role: 'student',
      emailVerified: true,
      isActive: true,
    });

    await writeAuditLog({
      actorId,
      action: 'CREATE_USER',
      resourceType: 'User',
      resourceId: student.id,
      changes: {
        username: student.username,
        email: student.email,
        role: 'student',
      },
      reason: 'Admin provisioned student account',
    });

    return {
      student: {
        id: student.id,
        username: student.username,
        email: student.email,
        full_name: student.fullName,
        fullName: student.fullName,
        role: student.role,
        email_verified: student.emailVerified,
        is_active: student.isActive,
        created_at: student.createdAt,
      },
      temporaryPassword: tempPassword,
    };
  }

  /**
   * List students with pagination and search
   */
  public static async listStudents(
    query: ListStudentsQuery = {}
  ): Promise<{
    students: any[];
    pagination: {
      current_page: number;
      total_pages: number;
      total_students: number;
      limit: number;
    };
  }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const offset = (page - 1) * limit;

    const where: any = { role: 'student' };

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search) {
      const s = `%${query.search.trim()}%`;
      where[Op.or] = [
        { username: { [Op.iLike]: s } },
        { email: { [Op.iLike]: s } },
        { fullName: { [Op.iLike]: s } },
      ];
    }

    const { rows: students, count: total } = await User.findAndCountAll({
      where,
      limit,
      offset,
      order: [['created_at', 'DESC']],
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

    return {
      students: students.map((s) => s.toJSON()),
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit) || 1,
        total_students: total,
        limit,
      },
    };
  }

  /**
   * Delete student (Soft deactivation or Hard purge with audit log)
   */
  public static async deleteStudent(
    studentId: string,
    actorId: string,
    options: DeleteStudentOptions = {}
  ): Promise<{ success: boolean; message: string }> {
    const { hardDelete = false, reason } = options;

    const student = await User.findByPk(studentId);
    if (!student) {
      throw createAppError(404, 'NOT_FOUND', 'Student account not found');
    }

    if (student.role === 'admin') {
      throw createAppError(
        403,
        'FORBIDDEN',
        'Administrative accounts cannot be deleted through this endpoint'
      );
    }

    if (hardDelete) {
      if (!reason || reason.trim().length < 5) {
        throw createAppError(
          400,
          'REASON_REQUIRED',
          'A valid justification reason (min 5 chars) is mandatory for hard deletion'
        );
      }

      await sequelize.transaction(async (t: Transaction) => {
        // Cascade submissions and answers
        const submissions = await QuizSubmission.findAll({
          where: { studentId },
          transaction: t,
        });

        const submissionIds = submissions.map((s) => s.id);
        if (submissionIds.length > 0) {
          await StudentAnswer.destroy({
            where: { submissionId: { [Op.in]: submissionIds } },
            transaction: t,
          });
          await QuizSubmission.destroy({
            where: { studentId },
            transaction: t,
          });
        }

        await QuizSession.destroy({
          where: { studentId },
          transaction: t,
        });

        await student.destroy({ transaction: t });
      });

      await writeAuditLog({
        actorId,
        action: 'DELETE_ACCOUNT',
        resourceType: 'User',
        resourceId: studentId,
        changes: { mode: 'HARD_DELETE', username: student.username },
        reason: reason.trim(),
      });

      return {
        success: true,
        message: 'Student account and all associated data permanently purged',
      };
    } else {
      // Soft Delete / Deactivation
      student.isActive = false;
      await student.save();

      await writeAuditLog({
        actorId,
        action: 'DEACTIVATE_ACCOUNT',
        resourceType: 'User',
        resourceId: studentId,
        changes: { mode: 'SOFT_DELETE', isActive: false },
        reason: reason || 'Soft account deactivation (90-day retention window)',
      });

      return {
        success: true,
        message: 'Student account deactivated successfully',
      };
    }
  }

  /**
   * Adjust submission score with audit log trail and passing state re-evaluation
   */
  public static async adjustSubmissionScore(
    submissionId: string,
    actorId: string,
    data: AdjustScoreDto
  ): Promise<any> {
    const { newScore, reason } = data;

    if (newScore === undefined || newScore < 0 || newScore > 100) {
      throw createAppError(
        400,
        'INVALID_SCORE',
        'Score must be a number between 0 and 100'
      );
    }

    if (!reason || reason.trim().length < 5) {
      throw createAppError(
        400,
        'REASON_REQUIRED',
        'A valid reason (min 5 chars) is mandatory for score adjustment'
      );
    }

    const submission = await QuizSubmission.findByPk(submissionId, {
      include: [{ model: Quiz }],
    });

    if (!submission) {
      throw createAppError(404, 'NOT_FOUND', 'Submission not found');
    }

    const oldScore = Number(submission.score);
    const oldPassed = submission.passed;
    const passingScore = (submission as any).Quiz?.passingScore || 60;
    const newPassed = newScore >= passingScore;

    await sequelize.transaction(async (t: Transaction) => {
      submission.score = Number(newScore.toFixed(2));
      submission.passed = newPassed;
      await submission.save({ transaction: t });
    });

    await writeAuditLog({
      actorId,
      action: 'MODIFY_SCORE',
      resourceType: 'QuizSubmission',
      resourceId: submission.id,
      changes: {
        oldScore,
        newScore,
        oldPassed,
        newPassed,
      },
      reason: reason.trim(),
    });

    return {
      submission_id: submission.id,
      quiz_id: submission.quizId,
      student_id: submission.studentId,
      old_score: oldScore,
      new_score: submission.score,
      passed: submission.passed,
      reason: reason.trim(),
    };
  }

  /**
   * Get paginated audit logs for system governance
   */
  public static async getAuditLogs(
    query: { page?: number; limit?: number; action?: string; resourceType?: string } = {}
  ): Promise<{
    logs: any[];
    pagination: {
      current_page: number;
      total_pages: number;
      total_logs: number;
      limit: number;
    };
  }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const offset = (page - 1) * limit;

    const where: any = {};
    if (query.action) where.action = query.action;
    if (query.resourceType) where.resourceType = query.resourceType;

    const { rows: logs, count: total } = await AuditLog.findAndCountAll({
      where,
      limit,
      offset,
      order: [['created_at', 'DESC']],
      include: [
        {
          model: User,
          as: 'actor',
          attributes: ['id', 'username', 'email', 'fullName', 'role'],
        },
      ],
    });

    return {
      logs: logs.map((l) => l.toJSON()),
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit) || 1,
        total_logs: total,
        limit,
      },
    };
  }
}
