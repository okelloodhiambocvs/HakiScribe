import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'http';
import path from 'path';
import { db, initDatabase } from '../server/db/database';
import { apiRouter } from '../server/routes/apiRouter';
import { securityHeaders, restrictedCors, isAllowedOrigin } from '../server/middleware/security';
import {
  clampInt,
  isSafeSessionStoredPath,
  isValidEmail,
  sanitizeDocxFilename,
  sanitizeSingleLine,
  sanitizeText,
} from '../server/utils/sanitize';
import { ExportService } from '../server/services/exportService';
import { SessionService } from '../server/services/sessionService';
import { AuditRepo } from '../server/db/repositories/auditRepo';

describe('Production Security Hardening Suite', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    initDatabase();
    const app = express();
    app.disable('x-powered-by');
    app.use(securityHeaders);
    app.use(restrictedCors);
    app.use(express.json({ limit: '1mb' }));
    app.use('/api/v1', apiRouter);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('Authentication & Session Tokens', () => {
    it('rejects malformed email login requests with 400', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      });
      assert.strictEqual(res.status, 400);
    });

    it('enforces HMAC Bearer authentication on /auth/me and /auth/users and redacts emails in user list', async () => {
      const unauthMe = await fetch(`${baseUrl}/api/v1/auth/me`);
      assert.strictEqual(unauthMe.status, 401);

      const tamperedUsers = await fetch(`${baseUrl}/api/v1/auth/users`, {
        headers: { Authorization: 'Bearer fakeHeader.fakeSignature' },
      });
      assert.strictEqual(tamperedUsers.status, 401);

      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'magistrate.audit@court.ke', name: 'Magistrate Audit' }),
      });
      assert.strictEqual(loginRes.status, 200);
      const loginJson = (await loginRes.json()) as any;
      assert.ok(loginJson.data.token && loginJson.data.token.includes('.'));

      const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${loginJson.data.token}` },
      });
      assert.strictEqual(meRes.status, 200);
      const meJson = (await meRes.json()) as any;
      assert.strictEqual(meJson.data.email, 'magistrate.audit@court.ke');

      const usersRes = await fetch(`${baseUrl}/api/v1/auth/users`, {
        headers: { Authorization: `Bearer ${loginJson.data.token}` },
      });
      assert.strictEqual(usersRes.status, 200);
      const usersJson = (await usersRes.json()) as any;
      assert.ok(Array.isArray(usersJson.data) && usersJson.data.length > 0);
      for (const u of usersJson.data) {
        assert.strictEqual('email' in u, false, 'listed users must omit email addresses');
      }
    });

    it('rejects wrong reviewer passcode when AUTH_REVIEWER_PASSCODE is configured', async () => {
      const prev = process.env.AUTH_REVIEWER_PASSCODE;
      process.env.AUTH_REVIEWER_PASSCODE = 'JudicialPasscode#2026';
      try {
        const badRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'clerk@court.ke', passcode: 'wrong' }),
        });
        assert.strictEqual(badRes.status, 401);

        const goodRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'clerk@court.ke', passcode: 'JudicialPasscode#2026' }),
        });
        assert.strictEqual(goodRes.status, 200);
      } finally {
        if (prev === undefined) delete process.env.AUTH_REVIEWER_PASSCODE;
        else process.env.AUTH_REVIEWER_PASSCODE = prev;
      }
    });
  });

  describe('Path Traversal, CRLF & Input Purification', () => {
    it('rejects traversal, CRLF, and non-docx filenames on export download endpoint', async () => {
      for (const bad of ['../../package.json', '..%2F..%2Fpackage.json', 'evil.txt', 'bad\r\nname.docx']) {
        const res = await fetch(`${baseUrl}/api/v1/export/download/${bad}`);
        assert.ok(res.status === 400 || res.status === 404, `rejected filename ${bad} with status ${res.status}`);
      }
    });

    it('confines stored paths and sanitized inputs strictly', () => {
      assert.strictEqual(sanitizeDocxFilename('../../secret.docx'), null);
      assert.strictEqual(sanitizeDocxFilename('valid_draft-1.docx'), 'valid_draft-1.docx');
      assert.strictEqual(isSafeSessionStoredPath('/etc/passwd'), false);
      assert.strictEqual(isSafeSessionStoredPath('storage/uploads/../../secret.wav'), false);
      assert.strictEqual(isSafeSessionStoredPath('/demo-data/synthetic/case-cr-123-2026.wav'), true);

      const resolvedExport = ExportService.getExportFilePath('../../outside.docx');
      assert.strictEqual(path.basename(resolvedExport), 'outside.docx');

      assert.strictEqual(sanitizeText('Hello\x00\x07\x1bCourt'), 'HelloCourt');
      assert.strictEqual(sanitizeSingleLine('Line1\r\nLine2\tClerk'), 'Line1 Line2 Clerk');
      assert.strictEqual(isValidEmail('judge@judiciary.go.ke'), true);
      assert.strictEqual(isValidEmail('bad\r\n@court.ke'), false);
      assert.strictEqual(clampInt('99999', 50, 1, 200), 200);
      assert.strictEqual(clampInt('-5', 50, 1, 200), 1);
    });
  });

  describe('CORS, Security Headers & Parameterized SQL Integrity', () => {
    it('sets security headers and blocks untrusted cross-origin requests', async () => {
      const okRes = await fetch(`${baseUrl}/api/v1/audit/health`);
      assert.strictEqual(okRes.status, 200);
      assert.strictEqual(okRes.headers.get('x-content-type-options'), 'nosniff');
      assert.strictEqual(okRes.headers.get('x-frame-options'), 'SAMEORIGIN');

      assert.strictEqual(isAllowedOrigin('https://evil.example.com', 'localhost:3000'), false);
      assert.strictEqual(isAllowedOrigin('http://localhost:3000', 'localhost:3000'), true);

      const blockedRes = await fetch(`${baseUrl}/api/v1/audit/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.strictEqual(blockedRes.status, 403);
    });

    it('handles SQL injection strings harmlessly via parameterized SQLite statements', () => {
      const payload = `Clerk'; DROP TABLE recordings; --`;
      const session = SessionService.loadDemoSession(payload);
      assert.strictEqual(session.uploaded_by, payload);

      const events = AuditRepo.getEvents(session.id, 10000);
      assert.ok(events.length >= 1);

      const tableExists = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='recordings'")
        .get() as { name: string } | undefined;
      assert.strictEqual(tableExists?.name, 'recordings');
    });
  });
});
