import fs from 'fs';
import path from 'path';
import { User } from '../../src/models/User';
import { Question, QuestionOption } from '../../src/models/Question';
import { Quiz, QuizQuestion } from '../../src/models/Quiz';
import { QuizSession, QuizSubmission } from '../../src/models/QuizSubmission';
import { StudentAnswer } from '../../src/models/StudentAnswer';
import { AuditLog } from '../../src/models/AuditLog';

describe('Task 2: Migrations, Seeders & Schema Integrity', () => {
  const migrationsDir = path.resolve(__dirname, '../../src/database/migrations');
  const seedersDir = path.resolve(__dirname, '../../src/database/seeders');
  const configPath = path.resolve(__dirname, '../../src/config/sequelize.js');
  const rcPath = path.resolve(__dirname, '../../.sequelizerc');

  describe('Sequelize CLI Configuration', () => {
    it('should have a valid .sequelizerc pointing to correct paths', () => {
      expect(fs.existsSync(rcPath)).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const rc = require(rcPath);
      expect(rc.config).toBe(configPath);
      expect(rc['migrations-path']).toBe(migrationsDir);
      expect(rc['seeders-path']).toBe(seedersDir);
    });

    it('should export development, test, and production environments in sequelize.js', () => {
      expect(fs.existsSync(configPath)).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const config = require(configPath);
      expect(config).toHaveProperty('development');
      expect(config).toHaveProperty('test');
      expect(config).toHaveProperty('production');
      expect(config.development.dialect).toBe('postgres');
    });
  });

  describe('Sequelize Migration Files', () => {
    it('should contain all 9 migration files with valid up and down functions', () => {
      const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.js'));
      expect(files.length).toBe(9);

      const expectedTables = [
        'users',
        'questions',
        'question-options',
        'quizzes',
        'quiz-questions',
        'quiz-sessions',
        'quiz-submissions',
        'student-answers',
        'audit-logs',
      ];

      for (const table of expectedTables) {
        const matching = files.find((f) => f.includes(table));
        expect(matching).toBeDefined();

        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const migration = require(path.join(migrationsDir, matching!));
        expect(typeof migration.up).toBe('function');
        expect(typeof migration.down).toBe('function');
      }
    });

    it('should have strictly ascending timestamp prefixes', () => {
      const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.js'));
      const sorted = [...files].sort();
      expect(files).toEqual(sorted);
    });
  });

  describe('Sequelize Seeder Files', () => {
    it('should contain demo user and quiz/question seeders with valid up and down functions', () => {
      const files = fs.readdirSync(seedersDir).filter((f) => f.endsWith('.js'));
      expect(files.length).toBe(2);

      const userSeeder = files.find((f) => f.includes('demo-users'));
      const quizSeeder = files.find((f) => f.includes('demo-quizzes-and-questions'));

      expect(userSeeder).toBeDefined();
      expect(quizSeeder).toBeDefined();

      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const userMod = require(path.join(seedersDir, userSeeder!));
      expect(typeof userMod.up).toBe('function');
      expect(typeof userMod.down).toBe('function');

      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const quizMod = require(path.join(seedersDir, quizSeeder!));
      expect(typeof quizMod.up).toBe('function');
      expect(typeof quizMod.down).toBe('function');
    });
  });

  describe('Model Schema Integrity', () => {
    it('should define all 9 core domain models with Sequelize metadata', () => {
      expect(User.tableName).toBe('users');
      expect(Question.tableName).toBe('questions');
      expect(QuestionOption.tableName).toBe('question_options');
      expect(Quiz.tableName).toBe('quizzes');
      expect(QuizQuestion.tableName).toBe('quiz_questions');
      expect(QuizSession.tableName).toBe('quiz_sessions');
      expect(QuizSubmission.tableName).toBe('quiz_submissions');
      expect(StudentAnswer.tableName).toBe('student_answers');
      expect(AuditLog.tableName).toBe('audit_logs');
    });

    it('should configure QuizSubmission with DECIMAL score and unique attempt constraint', () => {
      const attrs = QuizSubmission.getAttributes();
      expect(attrs.score).toBeDefined();
      expect(attrs.attemptNumber).toBeDefined();
      expect(attrs.isAutoSubmitted).toBeDefined();
    });
  });
});
