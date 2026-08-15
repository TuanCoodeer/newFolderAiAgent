import { Router } from 'express';
import multer from 'multer';
import { QuestionController } from '../controllers/question.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { importLimiter } from '../middleware/rateLimiter';

const router = Router();

// Multer in-memory storage, 10MB file limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per SPEC §3
  },
  fileFilter: (_req, file, cb) => {
    // Only accept text files or generic stream
    if (
      file.mimetype === 'text/plain' ||
      file.originalname.endsWith('.txt') ||
      file.mimetype === 'application/octet-stream'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only .txt text files are allowed for question import'));
    }
  },
});

// Import endpoint with 1 req/min rate limiter and Admin/Teacher guard
router.post(
  '/import',
  authenticate,
  requireRole('admin', 'teacher'),
  importLimiter,
  upload.single('file'),
  QuestionController.importQuestions
);

// CRUD Endpoints
router.get('/', authenticate, QuestionController.listQuestions);
router.get('/:id', authenticate, QuestionController.getQuestion);
router.post(
  '/',
  authenticate,
  requireRole('admin', 'teacher'),
  QuestionController.createQuestion
);
router.put(
  '/:id',
  authenticate,
  requireRole('admin', 'teacher'),
  QuestionController.updateQuestion
);
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  QuestionController.deleteQuestion
);

export default router;
