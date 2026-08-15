import { Router } from 'express';
import { QuizController } from '../controllers/quiz.controller';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

// List quizzes (filtered by user role & access level)
router.get('/', authenticate, QuizController.listQuizzes);

// Get single quiz detail (students receive answer-scrubbed version)
router.get('/:id', authenticate, QuizController.getQuiz);

// Create quiz (Admin & Teacher)
router.post(
  '/',
  authenticate,
  requireRole('admin', 'teacher'),
  QuizController.createQuiz
);

// Update quiz (Admin & Teacher)
router.put(
  '/:id',
  authenticate,
  requireRole('admin', 'teacher'),
  QuizController.updateQuiz
);

// Toggle publish status (Admin & Teacher)
router.patch(
  '/:id/publish',
  authenticate,
  requireRole('admin', 'teacher'),
  QuizController.publishQuiz
);

// Delete quiz (Admin & Teacher)
router.delete(
  '/:id',
  authenticate,
  requireRole('admin', 'teacher'),
  QuizController.deleteQuiz
);

export default router;
