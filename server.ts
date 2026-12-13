import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { initDatabase } from './server/db/database';
import { apiRouter } from './server/routes/apiRouter';
import { RealtimeTranscribeBridge } from './server/integrations/meta/realtimeTranscribe';
import {
  isAllowedOrigin,
  JUDICIAL_ROLES,
  requireAuth,
  requireRole,
  restrictedCors,
  securityHeaders,
  verifySessionToken,
} from './server/middleware/security';
import { ExportController } from './server/controllers/exportController';
import { sanitizeDocxFilename } from './server/utils/sanitize';

dotenv.config();

initDatabase();

const app = express();
const server = http.createServer(app);
const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(restrictedCors);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Serve demo audio and evaluation fixtures safely
app.use('/demo-data', express.static(path.resolve(process.cwd(), 'demo-data')));
app.use('/evaluation', express.static(path.resolve(process.cwd(), 'evaluation')));

// Consolidated authenticated export download route for validated .docx files
app.get(
  '/storage/exports/:filename',
  (req, res, next) => {
    const safeName = sanitizeDocxFilename(req.params.filename);
    if (!safeName) {
      res.status(400).json({ success: false, error: { code: 'INVALID_FILENAME', message: 'Invalid export filename.' } });
      return;
    }
    next();
  },
  requireAuth({ allowQueryToken: true }),
  requireRole(JUDICIAL_ROLES),
  ExportController.downloadFile
);

// Mount versioned API
app.use('/api/v1', apiRouter);

// Global error guard preventing raw stack traces
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON request body.' } });
    return;
  }
  res.status(err?.status || 500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Request could not be processed.' },
  });
});

// WebSocket server with origin, authentication, and bounded frame validation
const wss = new WebSocketServer({ noServer: true, maxPayload: 262144 });

server.on('upgrade', (request, socket, head) => {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
  } catch {
    socket.destroy();
    return;
  }

  if (parsedUrl.pathname !== '/api/v1/audio/live-stream') {
    socket.destroy();
    return;
  }
  if (!isAllowedOrigin(request.headers.origin, request.headers.host, request.headers['x-forwarded-host'])) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  const headerAuth = typeof request.headers.authorization === 'string'
    ? /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(request.headers.authorization.trim())?.[1] || null
    : null;
  const queryToken = parsedUrl.searchParams.get('token');
  const token = headerAuth || (queryToken && /^[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+$/.test(queryToken) ? queryToken : null);
  const payload = token ? verifySessionToken(token) : null;

  if (!payload || !JUDICIAL_ROLES.includes((payload.role || '').toUpperCase())) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', (ws: WebSocket) => {
  const bridge = new RealtimeTranscribeBridge(ws);
  bridge.initSession();

  ws.on('message', (data: Buffer | ArrayBuffer | Buffer[], isBinary: boolean) => {
    if (!isBinary) return;
    const size = Buffer.isBuffer(data)
      ? data.byteLength
      : data instanceof ArrayBuffer
      ? data.byteLength
      : 0;
    if (size === 0 || size > 262144) return;
    bridge.handleAudioChunk(data as Buffer | ArrayBuffer);
  });

  ws.on('close', () => {
    bridge.close();
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: HOST,
        port: PORT,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (/-[A-Za-z0-9_-]{8,}\.(js|css|woff2?|png|svg|webp)$/i.test(path.basename(filePath))) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
    app.get('/{*path}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(indexHtmlPath);
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`[HakiScribe-AI] Server listening on http://${HOST}:${PORT}`);
    console.log(`[HakiScribe-AI] API v1 mounted at http://${HOST}:${PORT}/api/v1`);
  });
}

startServer().catch((err) => {
  console.error('[HakiScribe-AI] Fatal server startup error:', err);
  process.exit(1);
});
