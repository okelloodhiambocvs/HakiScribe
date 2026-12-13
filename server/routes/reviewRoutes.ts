import { Router } from 'express';
import { ReviewController } from '../controllers/reviewController';
import { createRateLimiter, JUDICIAL_ROLES, requireAuth, requireRole } from '../middleware/security';

const reviewMutationLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

export const reviewRouter = Router();

reviewRouter.use(requireAuth());
reviewRouter.use(requireRole(JUDICIAL_ROLES));

reviewRouter.post('/:id/run', reviewMutationLimiter, ReviewController.triggerReview);
reviewRouter.get('/:id/flags', ReviewController.getFlags);
reviewRouter.post('/flags/:flagId/decide', reviewMutationLimiter, ReviewController.decideFlag);
reviewRouter.post('/:id/roles', reviewMutationLimiter, ReviewController.assignRole);
reviewRouter.get('/:id/roles', ReviewController.getRoles);
reviewRouter.post('/:id/roles/clear', reviewMutationLimiter, ReviewController.clearRole);
reviewRouter.post('/:id/participants', reviewMutationLimiter, ReviewController.registerParticipant);
reviewRouter.get('/:id/participants', ReviewController.listParticipants);
reviewRouter.post('/:id/participants/:participantId/verify', reviewMutationLimiter, ReviewController.verifyParticipant);
reviewRouter.delete('/:id/participants/:participantId', reviewMutationLimiter, ReviewController.deleteParticipant);
