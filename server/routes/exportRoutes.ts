import { Router } from 'express';
import { ExportController } from '../controllers/exportController';
import { createRateLimiter } from '../middleware/security';

const exportLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

export const exportRouter = Router();

exportRouter.post('/:id/docx', exportLimiter, ExportController.generateDocx);
exportRouter.post('/:id/summary', exportLimiter, ExportController.generateSummary);
exportRouter.get('/:id/latest', ExportController.getLatest);
exportRouter.get('/download/:filename', ExportController.downloadFile);
