'use strict';

const bcrypt = require('bcryptjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const teacherHash = await bcrypt.hash('teacher123', 10);
    const studentHash = await bcrypt.hash('student123', 10);

    await queryInterface.bulkInsert('users', [
      {
        id: '11111111-1111-4111-8111-111111111111',
        username: 'admin',
        email: 'admin@quizsystem.local',
        full_name: 'System Administrator',
        password_hash: adminHash,
        role: 'admin',
        email_verified: true,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        username: 'teacher1',
        email: 'teacher@quizsystem.local',
        full_name: 'Professor Oak',
        password_hash: teacherHash,
        role: 'teacher',
        email_verified: true,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        username: 'student1',
        email: 'student@quizsystem.local',
        full_name: 'Alice Johnson',
        password_hash: studentHash,
        role: 'student',
        email_verified: true,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', {
      id: [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        '33333333-3333-4333-8333-333333333333',
      ],
    });
  },
};
