import { Router } from 'express';
import { AuditController } from '../controllers/auditController';
import { createRateLimiter } from '../middleware/security';

const diagnosticLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

export const auditRouter = Router();

auditRouter.get('/events', AuditController.getEvents);
auditRouter.get('/ledger', AuditController.getLedger);
auditRouter.get('/health', AuditController.getSystemHealth);
auditRouter.get('/diagnostics/scenarios', AuditController.getDiagnosticScenarios);
auditRouter.post('/diagnostics', diagnosticLimiter, AuditController.runDiagnostics);
