'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('quiz_submissions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      quiz_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'quizzes',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      student_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      session_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'quiz_sessions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      submitted_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      score: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: false,
      },
      passed: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      time_spent_seconds: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      is_auto_submitted: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
        allowNull: false,
      },
      attempt_number: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    });

    await queryInterface.addIndex(
      'quiz_submissions',
      ['student_id', 'submitted_at'],
      {
        name: 'idx_quiz_submissions_student_id',
      }
    );

    await queryInterface.addIndex(
      'quiz_submissions',
      ['quiz_id', 'student_id', 'attempt_number'],
      {
        name: 'idx_quiz_submissions_unique',
        unique: true,
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('quiz_submissions');
  },
};
