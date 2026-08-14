import { DataTypes, Model, ForeignKey } from 'sequelize';
import { sequelize } from '../config/database';
import { QuizSubmission } from './QuizSubmission';
import { Question } from './Question';

export class StudentAnswer extends Model {
  declare id: string;
  declare submissionId: ForeignKey<QuizSubmission['id']>;
  declare questionId: ForeignKey<Question['id']>;
  declare studentAnswer: string; // AES-256 encrypted
  declare isCorrect: boolean;
  declare createdAt: Date;
}

StudentAnswer.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    submissionId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'quiz_submissions', key: 'id' },
      onDelete: 'CASCADE',
    },
    questionId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'questions', key: 'id' },
      onDelete: 'CASCADE',
    },
    studentAnswer: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Encrypted student answer (AES-256-GCM)',
    },
    isCorrect: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'StudentAnswer',
    tableName: 'student_answers',
    timestamps: true,
    underscored: true,
    updatedAt: false,
    indexes: [
      {
        fields: ['submission_id'],
        name: 'idx_student_answers_submission_id',
      },
    ],
  }
);

QuizSubmission.hasMany(StudentAnswer, {
  foreignKey: 'submissionId',
  as: 'answers',
  onDelete: 'CASCADE',
});

StudentAnswer.belongsTo(QuizSubmission, { foreignKey: 'submissionId' });
