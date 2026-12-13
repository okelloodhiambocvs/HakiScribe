import { Router } from 'express';
import multer from 'multer';
import { SessionController } from '../controllers/sessionController';
import { createRateLimiter, JUDICIAL_ROLES, requireAuth, requireRole } from '../middleware/security';

const liveUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const sessionMutationLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

export const sessionRouter = Router();

sessionRouter.use(requireAuth());
sessionRouter.use(requireRole(JUDICIAL_ROLES));

sessionRouter.post('/', sessionMutationLimiter, SessionController.create);
sessionRouter.post('/live', sessionMutationLimiter, liveUpload.single('audio'), SessionController.saveLive);
sessionRouter.post('/demo', sessionMutationLimiter, SessionController.loadDemo);
sessionRouter.get('/', SessionController.listAll);
sessionRouter.get('/:id', SessionController.getById);
sessionRouter.delete('/:id', sessionMutationLimiter, SessionController.deleteSession);
