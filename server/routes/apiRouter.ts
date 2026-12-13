import { Router, Request, Response } from 'express';
import { authRouter } from './authRoutes';
import { sessionRouter } from './sessionRoutes';
import { audioRouter } from './audioRoutes';
import { transcriptRouter } from './transcriptRoutes';
import { reviewRouter } from './reviewRoutes';
import { exportRouter } from './exportRoutes';
import { auditRouter } from './auditRoutes';

export const apiRouter = Router();

// Consolidated endpoint inventory registry
apiRouter.get('/', (_req: Request, res: Response) => {
  res.json({
    name: 'HakiScribe-AI API',
    version: 'v1',
    description: 'Consolidated API for human-in-the-loop court transcription',
    endpoints: {
      auth: [
        'GET  /api/v1/auth/status',
        'POST /api/v1/auth/prototype',
        'POST /api/v1/auth/claim',
        'POST /api/v1/auth/login',
        'POST /api/v1/auth/logout',
        'GET  /api/v1/auth/me',
        'GET  /api/v1/auth/users',
      ],
      sessions: [
        'POST   /api/v1/sessions',
        'POST   /api/v1/sessions/live',
        'POST   /api/v1/sessions/demo',
        'GET    /api/v1/sessions',
        'GET    /api/v1/sessions/:id',
        'DELETE /api/v1/sessions/:id',
      ],
      audio: [
        'POST /api/v1/audio/upload',
        'GET  /api/v1/audio/:id/stream',
        'POST /api/v1/audio/:id/transcribe',
        'WS   /api/v1/audio/live-stream',
      ],
      transcripts: [
        'POST /api/v1/transcripts/translate',
        'GET  /api/v1/transcripts/:id',
        'GET  /api/v1/transcripts/:id/segments',
        'PUT  /api/v1/transcripts/segments/:segmentId',
        'GET  /api/v1/transcripts/:id/history',
      ],
      review: [
        'POST   /api/v1/review/:id/run',
        'GET    /api/v1/review/:id/flags',
        'POST   /api/v1/review/flags/:flagId/decide',
        'POST   /api/v1/review/:id/roles',
        'GET    /api/v1/review/:id/roles',
        'POST   /api/v1/review/:id/roles/clear',
        'POST   /api/v1/review/:id/participants',
        'GET    /api/v1/review/:id/participants',
        'POST   /api/v1/review/:id/participants/:participantId/verify',
        'DELETE /api/v1/review/:id/participants/:participantId',
      ],
      export: [
        'POST /api/v1/export/:id/docx',
        'POST /api/v1/export/:id/summary',
        'GET  /api/v1/export/:id/latest',
        'GET  /api/v1/export/download/:filename',
      ],
      audit: [
        'GET  /api/v1/audit/events',
        'GET  /api/v1/audit/ledger',
        'GET  /api/v1/audit/health',
        'GET  /api/v1/audit/diagnostics/scenarios',
        'POST /api/v1/audit/diagnostics',
      ],
    },
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/sessions', sessionRouter);
apiRouter.use('/audio', audioRouter);
apiRouter.use('/transcripts', transcriptRouter);
apiRouter.use('/review', reviewRouter);
apiRouter.use('/export', exportRouter);
apiRouter.use('/audit', auditRouter);
