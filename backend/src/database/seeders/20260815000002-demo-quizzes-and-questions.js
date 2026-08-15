'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const adminId = '11111111-1111-4111-8111-111111111111';
    const q1Id = 'aaaa1111-1111-4111-8111-111111111111';
    const q2Id = 'aaaa2222-2222-4222-8222-222222222222';
    const q3Id = 'aaaa3333-3333-4333-8333-333333333333';
    const quizId = '44444444-4444-4444-8444-444444444444';

    // 1. Insert Questions
    await queryInterface.bulkInsert('questions', [
      {
        id: q1Id,
        text: 'What is 2 + 2?',
        question_type: 'multiple_choice',
        category: 'Math',
        difficulty: 'easy',
        explanation: '2 + 2 equals 4 according to standard arithmetic.',
        created_by_id: adminId,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: q2Id,
        text: 'TypeScript is a typed superset of JavaScript that compiles to plain JavaScript.',
        question_type: 'true_false',
        category: 'Programming',
        difficulty: 'easy',
        explanation: 'TypeScript adds optional static typing and class-based OOP to JavaScript.',
        created_by_id: adminId,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: q3Id,
        text: 'Which JavaScript keyword is used to declare a block-scoped constant variable?',
        question_type: 'short_answer',
        category: 'Programming',
        difficulty: 'easy',
        explanation: 'The "const" declaration creates block-scoped immutable bindings.',
        created_by_id: adminId,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);

    // 2. Insert Question Options
    await queryInterface.bulkInsert('question_options', [
      // Q1 options
      {
        id: 'bbbb1111-0001-4111-8111-111111111111',
        question_id: q1Id,
        option_text: '3',
        is_correct: false,
        option_order: 1,
      },
      {
        id: 'bbbb1111-0002-4111-8111-111111111111',
        question_id: q1Id,
        option_text: '4',
        is_correct: true,
        option_order: 2,
      },
      {
        id: 'bbbb1111-0003-4111-8111-111111111111',
        question_id: q1Id,
        option_text: '5',
        is_correct: false,
        option_order: 3,
      },
      {
        id: 'bbbb1111-0004-4111-8111-111111111111',
        question_id: q1Id,
        option_text: '22',
        is_correct: false,
        option_order: 4,
      },
      // Q2 options
      {
        id: 'bbbb2222-0001-4222-8222-222222222222',
        question_id: q2Id,
        option_text: 'True',
        is_correct: true,
        option_order: 1,
      },
      {
        id: 'bbbb2222-0002-4222-8222-222222222222',
        question_id: q2Id,
        option_text: 'False',
        is_correct: false,
        option_order: 2,
      },
      // Q3 option (correct answer for grading)
      {
        id: 'bbbb3333-0001-4333-8333-333333333333',
        question_id: q3Id,
        option_text: 'const',
        is_correct: true,
        option_order: 1,
      },
    ]);

    // 3. Insert Sample Quiz
    await queryInterface.bulkInsert('quizzes', [
      {
        id: quizId,
        title: 'Introductory Math & Coding Assessment',
        description: 'A starter evaluation covering basic arithmetic and TypeScript concepts.',
        time_limit_minutes: 15,
        passing_score: 60,
        access_level: 'PUBLIC',
        created_by_id: adminId,
        is_published: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);

    // 4. Link Quiz to Questions
    await queryInterface.bulkInsert('quiz_questions', [
      {
        quiz_id: quizId,
        question_id: q1Id,
        question_order: 1,
      },
      {
        quiz_id: quizId,
        question_id: q2Id,
        question_order: 2,
      },
      {
        quiz_id: quizId,
        question_id: q3Id,
        question_order: 3,
      },
    ]);
  },

  async down(queryInterface) {
    const q1Id = 'aaaa1111-1111-4111-8111-111111111111';
    const q2Id = 'aaaa2222-2222-4222-8222-222222222222';
    const q3Id = 'aaaa3333-3333-4333-8333-333333333333';
    const quizId = '44444444-4444-4444-8444-444444444444';

    await queryInterface.bulkDelete('quiz_questions', { quiz_id: quizId });
    await queryInterface.bulkDelete('quizzes', { id: quizId });
    await queryInterface.bulkDelete('question_options', {
      question_id: [q1Id, q2Id, q3Id],
    });
    await queryInterface.bulkDelete('questions', { id: [q1Id, q2Id, q3Id] });
  },
};
