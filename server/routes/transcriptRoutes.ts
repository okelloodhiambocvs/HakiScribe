import { Router } from 'express';
import { TranscriptController } from '../controllers/transcriptController';
import { createRateLimiter } from '../middleware/security';

const transcriptMutationLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

export const transcriptRouter = Router();

transcriptRouter.post('/translate', transcriptMutationLimiter, TranscriptController.translatePassage);
transcriptRouter.get('/:id', TranscriptController.getTranscript);
transcriptRouter.get('/:id/segments', TranscriptController.getSegments);
transcriptRouter.put('/segments/:segmentId', transcriptMutationLimiter, TranscriptController.editSegment);
transcriptRouter.get('/:id/history', TranscriptController.getHistory);
