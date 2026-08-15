import { DataTypes, Model, ForeignKey } from 'sequelize';
import { sequelize } from '../config/database';
import { User } from './User';

export class Question extends Model {
  declare id: string;
  declare text: string;
  declare questionType: 'multiple_choice' | 'short_answer' | 'true_false';
  declare category: string;
  declare difficulty: 'easy' | 'medium' | 'hard';
  declare explanation: string;
  declare createdById: ForeignKey<User['id']>;
  declare createdAt: Date;
  declare updatedAt: Date;
}

Question.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    questionType: {
      type: DataTypes.STRING(50),
      defaultValue: 'multiple_choice',
      validate: {
        isIn: [['multiple_choice', 'short_answer', 'true_false']],
      },
    },
    category: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    difficulty: {
      type: DataTypes.STRING(50),
      defaultValue: 'medium',
      validate: {
        isIn: [['easy', 'medium', 'hard']],
      },
    },
    explanation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    createdById: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
  },
  {
    sequelize,
    modelName: 'Question',
    tableName: 'questions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['category'],
        name: 'idx_questions_category',
      },
    ],
  }
);

export class QuestionOption extends Model {
  declare id: string;
  declare questionId: ForeignKey<Question['id']>;
  declare optionText: string;
  declare isCorrect: boolean;
  declare optionOrder: number;
}

QuestionOption.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    questionId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'questions', key: 'id' },
      onDelete: 'CASCADE',
    },
    optionText: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isCorrect: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    optionOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'QuestionOption',
    tableName: 'question_options',
    timestamps: false,
    underscored: true,
  }
);

Question.hasMany(QuestionOption, {
  foreignKey: 'questionId',
  as: 'options',
  onDelete: 'CASCADE',
});
QuestionOption.belongsTo(Question);
