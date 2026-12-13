import { Router } from 'express';
import multer from 'multer';
import { AudioController } from '../controllers/audioController';
import { createRateLimiter } from '../middleware/security';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

const audioMutationLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

export const audioRouter = Router();

audioRouter.post('/upload', audioMutationLimiter, upload.single('audio'), AudioController.upload);
audioRouter.get('/:id/stream', AudioController.stream);
audioRouter.post('/:id/transcribe', audioMutationLimiter, AudioController.transcribe);
