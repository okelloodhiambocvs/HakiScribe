import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { createRateLimiter } from '../middleware/security';

export const authRouter = Router();

const authLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

authRouter.post('/login', authLimiter, AuthController.login);
authRouter.get('/me', AuthController.getCurrentUser);
authRouter.get('/users', AuthController.listUsers);
