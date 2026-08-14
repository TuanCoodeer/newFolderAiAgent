import { DataTypes, Model, ForeignKey } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from './User';
import { Quiz } from './Quiz';

export class QuizSession extends Model {
  declare id: string;
  declare studentId: ForeignKey<User['id']>;
  declare quizId: ForeignKey<Quiz['id']>;
  declare startedAt: Date;
  declare timeLimitSeconds: number;
  declare submittedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

QuizSession.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    studentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    },
    quizId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'quizzes', key: 'id' },
      onDelete: 'CASCADE',
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    timeLimitSeconds: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    submittedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'QuizSession',
    tableName: 'quiz_sessions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['student_id', 'quiz_id', 'started_at'],
        name: 'idx_quiz_sessions_student_id',
      },
    ],
  }
);

export class QuizSubmission extends Model {
  declare id: string;
  declare quizId: ForeignKey<Quiz['id']>;
  declare studentId: ForeignKey<User['id']>;
  declare sessionId: ForeignKey<QuizSession['id']>;
  declare submittedAt: Date;
  declare score: number;
  declare passed: boolean;
  declare timeSpentSeconds: number;
  declare isAutoSubmitted: boolean;
  declare attemptNumber: number;
  declare createdAt: Date;
  declare updatedAt: Date;
}

QuizSubmission.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    quizId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'quizzes', key: 'id' },
      onDelete: 'CASCADE',
    },
    studentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    },
    sessionId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'quiz_sessions', key: 'id' },
      onDelete: 'CASCADE',
    },
    submittedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },
    passed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
    },
    timeSpentSeconds: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    isAutoSubmitted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    attemptNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
  },
  {
    sequelize,
    modelName: 'QuizSubmission',
    tableName: 'quiz_submissions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['student_id', 'submitted_at'],
        name: 'idx_quiz_submissions_student_id',
      },
      {
        fields: ['quiz_id', 'student_id', 'attempt_number'],
        unique: true,
        name: 'idx_quiz_submissions_unique',
      },
    ],
  }
);

QuizSession.hasOne(QuizSubmission, {
  foreignKey: 'sessionId',
  as: 'submission',
  onDelete: 'CASCADE',
});

QuizSubmission.belongsTo(QuizSession, { foreignKey: 'sessionId' });
