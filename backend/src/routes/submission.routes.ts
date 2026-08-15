import { Router } from 'express';
import { SubmissionController } from '../controllers/submission.controller';
import { authenticate } from '../middleware/auth';
import { submitLimiter } from '../middleware/rateLimiter';

const router = Router();

// Start quiz session (Students & Teachers)
router.post('/:quizId/start', authenticate, SubmissionController.startSession);

// Submit quiz answers (guarded by submitLimiter 10/min per student)
router.post(
  '/:quizId/submit',
  authenticate,
  submitLimiter,
  SubmissionController.submitQuiz
);

export default router;
