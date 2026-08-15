import { DataTypes, Model, ForeignKey } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from './User';
import { Question } from './Question';

export class Quiz extends Model {
  declare id: string;
  declare title: string;
  declare description: string;
  declare timeLimitMinutes: number;
  declare passingScore: number;
  declare accessLevel: 'PUBLIC' | 'CLASS_RESTRICTED' | 'PRIVATE';
  declare createdById: ForeignKey<User['id']>;
  declare isPublished: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

Quiz.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    timeLimitMinutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1 },
    },
    passingScore: {
      type: DataTypes.INTEGER,
      defaultValue: 60,
      validate: { min: 0, max: 100 },
    },
    accessLevel: {
      type: DataTypes.STRING(50),
      defaultValue: 'PRIVATE',
      validate: {
        isIn: [['PUBLIC', 'CLASS_RESTRICTED', 'PRIVATE']],
      },
    },
    createdById: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'Quiz',
    tableName: 'quizzes',
    timestamps: true,
    underscored: true,
  }
);

export class QuizQuestion extends Model {
  declare quizId: ForeignKey<Quiz['id']>;
  declare questionId: ForeignKey<Question['id']>;
  declare questionOrder: number;
}

QuizQuestion.init(
  {
    quizId: {
      type: DataTypes.UUID,
      primaryKey: true,
      references: { model: 'quizzes', key: 'id' },
      onDelete: 'CASCADE',
    },
    questionId: {
      type: DataTypes.UUID,
      primaryKey: true,
      references: { model: 'questions', key: 'id' },
      onDelete: 'CASCADE',
    },
    questionOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'QuizQuestion',
    tableName: 'quiz_questions',
    timestamps: false,
    underscored: true,
  }
);

Quiz.belongsToMany(Question, {
  through: QuizQuestion,
  foreignKey: 'quizId',
  otherKey: 'questionId',
  as: 'questions',
});

Question.belongsToMany(Quiz, {
  through: QuizQuestion,
  foreignKey: 'questionId',
  otherKey: 'quizId',
});
