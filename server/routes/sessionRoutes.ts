import { Router } from 'express';
import multer from 'multer';
import { SessionController } from '../controllers/sessionController';

const liveUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const sessionRouter = Router();

sessionRouter.post('/', SessionController.create);
sessionRouter.post('/live', liveUpload.single('audio'), SessionController.saveLive);
sessionRouter.post('/demo', SessionController.loadDemo);
sessionRouter.get('/', SessionController.listAll);
sessionRouter.get('/:id', SessionController.getById);
sessionRouter.delete('/:id', SessionController.deleteSession);
