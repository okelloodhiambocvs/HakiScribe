import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { initDatabase } from './server/db/database';
import { apiRouter } from './server/routes/apiRouter';
import { RealtimeTranscribeBridge } from './server/integrations/meta/realtimeTranscribe';
import { isAllowedOrigin, restrictedCors, securityHeaders } from './server/middleware/security';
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

// Restrict exported documents directory strictly to validated .docx downloads
const exportsDir = path.resolve(process.env.STORAGE_DIR || path.join(process.cwd(), 'storage'), 'exports');
app.get('/storage/exports/:filename', (req, res) => {
  const safeName = sanitizeDocxFilename(req.params.filename);
  if (!safeName) {
    res.status(400).json({ success: false, error: { code: 'INVALID_FILENAME', message: 'Invalid export filename.' } });
    return;
  }
  const resolved = path.resolve(exportsDir, safeName);
  if (!resolved.startsWith(exportsDir + path.sep)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.sendFile(resolved, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Export file not found.' } });
    }
  });
});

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

// WebSocket server with origin validation and bounded frame size
const wss = new WebSocketServer({ noServer: true, maxPayload: 262144 });

server.on('upgrade', (request, socket, head) => {
  const pathname = request.url
    ? new URL(request.url, `http://${request.headers.host || 'localhost'}`).pathname
    : '';
  if (pathname !== '/api/v1/audio/live-stream') {
    socket.destroy();
    return;
  }
  if (!isAllowedOrigin(request.headers.origin, request.headers.host)) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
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
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.resolve(process.cwd(), 'dist/index.html'));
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
