'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('quizzes', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      time_limit_minutes: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      passing_score: {
        type: Sequelize.INTEGER,
        defaultValue: 60,
        allowNull: false,
      },
      access_level: {
        type: Sequelize.ENUM('PUBLIC', 'CLASS_RESTRICTED', 'PRIVATE'),
        defaultValue: 'PRIVATE',
        allowNull: false,
      },
      created_by_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      is_published: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
        allowNull: false,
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

    await queryInterface.addIndex('quizzes', ['created_by_id'], {
      name: 'idx_quizzes_created_by_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('quizzes');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_quizzes_access_level";');
  },
};
