import { Router } from 'express';
import { AuditController } from '../controllers/auditController';
import { createRateLimiter, JUDICIAL_ROLES, requireAuth, requireRole } from '../middleware/security';

const diagnosticLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

export const auditRouter = Router();

auditRouter.get('/events', requireAuth(), requireRole(JUDICIAL_ROLES), AuditController.getEvents);
auditRouter.get('/ledger', requireAuth(), requireRole(JUDICIAL_ROLES), AuditController.getLedger);
auditRouter.get('/health', AuditController.getSystemHealth);
auditRouter.get('/diagnostics/scenarios', AuditController.getDiagnosticScenarios);
auditRouter.post('/diagnostics', diagnosticLimiter, AuditController.runDiagnostics);
