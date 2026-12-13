import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { createRateLimiter, requireAuth } from '../middleware/security';

export const authRouter = Router();

const authLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

authRouter.get('/status', AuthController.getStatus);
authRouter.post('/prototype', authLimiter, AuthController.prototypeSession);
authRouter.post('/claim', authLimiter, AuthController.claimBootstrap);
authRouter.post('/login', authLimiter, AuthController.login);
authRouter.post('/logout', requireAuth(), AuthController.logout);
authRouter.get('/me', requireAuth(), AuthController.getCurrentUser);
authRouter.get('/users', requireAuth(), AuthController.listUsers);
