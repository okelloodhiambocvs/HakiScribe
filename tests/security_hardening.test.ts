import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'http';
import path from 'path';
import { db, initDatabase } from '../server/db/database';
import { apiRouter } from '../server/routes/apiRouter';
import {
  securityHeaders,
  restrictedCors,
  isAllowedOrigin,
  issueSessionToken,
} from '../server/middleware/security';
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
import { UserRepo } from '../server/db/repositories/userRepo';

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
      const prevEnv = process.env.AUTH_REVIEWER_PASSCODE;
      process.env.AUTH_REVIEWER_PASSCODE = 'TestSuitePasscode#2026';
      try {
        const unauthMe = await fetch(`${baseUrl}/api/v1/auth/me`);
        assert.strictEqual(unauthMe.status, 401);

        const tamperedUsers = await fetch(`${baseUrl}/api/v1/auth/users`, {
          headers: { Authorization: 'Bearer fakeHeader.fakeSignature' },
        });
        assert.strictEqual(tamperedUsers.status, 401);

        const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'magistrate.audit@court.ke',
            name: 'Magistrate Audit',
            passcode: 'TestSuitePasscode#2026',
          }),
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
      } finally {
        if (prevEnv === undefined) delete process.env.AUTH_REVIEWER_PASSCODE;
        else process.env.AUTH_REVIEWER_PASSCODE = prevEnv;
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

    it('supports one-time passcode claim with scrypt, enforces 409 lock, and revokes token on logout', async () => {
      const prevEnv = process.env.AUTH_REVIEWER_PASSCODE;
      const prevSetting = UserRepo.getAppSetting('reviewer_passcode_hash');
      delete process.env.AUTH_REVIEWER_PASSCODE;
      UserRepo.deleteAppSetting('reviewer_passcode_hash');

      try {
        const statusBefore = await (await fetch(`${baseUrl}/api/v1/auth/status`)).json() as any;
        assert.strictEqual(statusBefore.data.passcodeRequired, false);

        const claimRes = await fetch(`${baseUrl}/api/v1/auth/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'chamber.lead@court.ke',
            name: 'Chamber Lead',
            passcode: 'ChamberSecret#2026',
          }),
        });
        assert.strictEqual(claimRes.status, 201);
        const claimJson = (await claimRes.json()) as any;
        assert.ok(claimJson.data.token);

        const storedHash = UserRepo.getAppSetting('reviewer_passcode_hash');
        assert.ok(storedHash && storedHash.startsWith('scrypt:'));

        const duplicateClaim = await fetch(`${baseUrl}/api/v1/auth/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'attacker@example.com',
            name: 'Attacker',
            passcode: 'AnotherSecret#2026',
          }),
        });
        assert.strictEqual(duplicateClaim.status, 409);

        const wrongPassRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'chamber.lead@court.ke', passcode: 'WrongPass123' }),
        });
        assert.strictEqual(wrongPassRes.status, 401);

        const rightPassRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'chamber.lead@court.ke', passcode: 'ChamberSecret#2026' }),
        });
        assert.strictEqual(rightPassRes.status, 200);
        const rightJson = (await rightPassRes.json()) as any;
        const token = rightJson.data.token as string;

        const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.strictEqual(logoutRes.status, 200);

        const postLogoutMe = await fetch(`${baseUrl}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.strictEqual(postLogoutMe.status, 401);
      } finally {
        UserRepo.deleteAppSetting('reviewer_passcode_hash');
        if (prevSetting) {
          UserRepo.setAppSettingIfAbsent('reviewer_passcode_hash', prevSetting);
        }
        if (prevEnv !== undefined) {
          process.env.AUTH_REVIEWER_PASSCODE = prevEnv;
        }
      }
    });

    it('supports optional open prototype session when AUTH_REQUIRE_LOGIN is not true', async () => {
      const prevRequire = process.env.AUTH_REQUIRE_LOGIN;
      delete process.env.AUTH_REQUIRE_LOGIN;
      try {
        const protoRes = await fetch(`${baseUrl}/api/v1/auth/prototype`, { method: 'POST' });
        assert.strictEqual(protoRes.status, 200);
        const protoJson = (await protoRes.json()) as any;
        assert.ok(protoJson.data.token);
        assert.strictEqual(protoJson.data.user.role, 'REVIEWER');

        const sessionsRes = await fetch(`${baseUrl}/api/v1/sessions`, {
          headers: { Authorization: `Bearer ${protoJson.data.token}` },
        });
        assert.strictEqual(sessionsRes.status, 200);

        process.env.AUTH_REQUIRE_LOGIN = 'true';
        const lockedRes = await fetch(`${baseUrl}/api/v1/auth/prototype`, { method: 'POST' });
        assert.strictEqual(lockedRes.status, 403);
      } finally {
        if (prevRequire === undefined) delete process.env.AUTH_REQUIRE_LOGIN;
        else process.env.AUTH_REQUIRE_LOGIN = prevRequire;
      }
    });

    it('enforces 401 authentication and 403 RBAC across protected judicial routes', async () => {
      const protectedCalls: Array<[string, string]> = [
        ['GET', '/api/v1/sessions'],
        ['POST', '/api/v1/sessions/demo'],
        ['POST', '/api/v1/audio/upload'],
        ['GET', '/api/v1/transcripts/1'],
        ['GET', '/api/v1/review/1/flags'],
        ['POST', '/api/v1/export/1/docx'],
        ['GET', '/api/v1/export/download/valid_file.docx'],
        ['GET', '/api/v1/audit/events'],
        ['GET', '/api/v1/audit/ledger'],
      ];

      for (const [method, endpoint] of protectedCalls) {
        const res = await fetch(`${baseUrl}${endpoint}`, { method });
        assert.strictEqual(res.status, 401, `${method} ${endpoint} should require authentication`);
      }

      const observerUser = {
        id: 'usr_test_observer_' + Date.now(),
        name: 'External Observer',
        email: 'observer.test@court.ke',
        role: 'OBSERVER',
        court_station: 'Public Gallery',
      };
      UserRepo.create(observerUser);
      try {
        const observerToken = issueSessionToken(observerUser);
        const forbiddenRes = await fetch(`${baseUrl}/api/v1/sessions`, {
          headers: { Authorization: `Bearer ${observerToken}` },
        });
        assert.strictEqual(forbiddenRes.status, 403);
      } finally {
        db.prepare('DELETE FROM users WHERE id = ?').run(observerUser.id);
      }
    });
  });

  describe('Path Traversal, CRLF & Input Purification', () => {
    it('rejects traversal, CRLF, and non-docx filenames on export download endpoint', async () => {
      for (const bad of ['../../package.json', '..%2F..%2Fpackage.json', 'evil.txt', 'bad%0d%0aname.docx']) {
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

      assert.strictEqual(sanitizeText('Hello\x00\x07\x1bCourt\u202E'), 'HelloCourt');
      assert.strictEqual(sanitizeSingleLine('Line1\r\nLine2\tClerk\u2066'), 'Line1 Line2 Clerk');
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
      assert.strictEqual(
        isAllowedOrigin('https://hakiscribe-ai.onrender.com', '127.0.0.1:3000', 'hakiscribe-ai.onrender.com'),
        true
      );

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
