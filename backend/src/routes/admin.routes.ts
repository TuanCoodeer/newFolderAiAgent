import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

// All admin routes strictly require admin role
router.use(authenticate, requireRole('admin'));

// Student management
router.post('/students', AdminController.createStudent);
router.get('/students', AdminController.listStudents);
router.delete('/students/:id', AdminController.deleteStudent);

// Score adjustment with mandatory audit logging
router.put('/submissions/:id/adjust-score', AdminController.adjustSubmissionScore);

// Audit logs
router.get('/audit-logs', AdminController.getAuditLogs);

export default router;
