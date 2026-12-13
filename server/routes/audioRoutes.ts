import { Router } from 'express';
import multer from 'multer';
import { AudioController } from '../controllers/audioController';
import { createRateLimiter, JUDICIAL_ROLES, requireAuth, requireRole } from '../middleware/security';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

const audioMutationLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

export const audioRouter = Router();

audioRouter.post('/upload', requireAuth(), requireRole(JUDICIAL_ROLES), audioMutationLimiter, upload.single('audio'), AudioController.upload);
audioRouter.get('/:id/stream', requireAuth({ allowQueryToken: true }), requireRole(JUDICIAL_ROLES), AudioController.stream);
audioRouter.post('/:id/transcribe', requireAuth(), requireRole(JUDICIAL_ROLES), audioMutationLimiter, AudioController.transcribe);
