import { Router } from 'express';
import { StudentController } from '../controllers/student.controller';
import { authenticate } from '../middleware/auth';
import { historyLimiter } from '../middleware/rateLimiter';

const router = Router();

// Quiz history listing (guarded by historyLimiter 100/min)
router.get(
  '/:id/quiz-history',
  authenticate,
  historyLimiter,
  StudentController.getQuizHistory
);

// Quiz attempt details with decrypted answers
router.get(
  '/:id/quiz-history/:attemptId',
  authenticate,
  historyLimiter,
  StudentController.getAttemptDetail
);

// Profile management
router.get('/:id', authenticate, StudentController.getProfile);
router.put('/:id', authenticate, StudentController.updateProfile);
router.put('/:id/password', authenticate, StudentController.changePassword);

// GDPR Data export
router.get('/:id/export', authenticate, StudentController.exportData);

export default router;
