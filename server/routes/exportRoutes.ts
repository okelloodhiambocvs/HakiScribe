import { Router, Request, Response, NextFunction } from 'express';
import { ExportController } from '../controllers/exportController';
import { createRateLimiter, JUDICIAL_ROLES, requireAuth, requireRole } from '../middleware/security';
import { sanitizeDocxFilename } from '../utils/sanitize';

const exportLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

function validateDocxParam(req: Request, res: Response, next: NextFunction): void {
  const safeName = sanitizeDocxFilename(req.params.filename);
  if (!safeName) {
    res.status(400).json({ success: false, error: { code: 'INVALID_FILENAME', message: 'Invalid export filename.' } });
    return;
  }
  next();
}

export const exportRouter = Router();

exportRouter.post('/:id/docx', requireAuth(), requireRole(JUDICIAL_ROLES), exportLimiter, ExportController.generateDocx);
exportRouter.post('/:id/summary', requireAuth(), requireRole(JUDICIAL_ROLES), exportLimiter, ExportController.generateSummary);
exportRouter.get('/:id/latest', requireAuth(), requireRole(JUDICIAL_ROLES), ExportController.getLatest);
exportRouter.get(
  '/download/:filename',
  validateDocxParam,
  requireAuth({ allowQueryToken: true }),
  requireRole(JUDICIAL_ROLES),
  ExportController.downloadFile
);
