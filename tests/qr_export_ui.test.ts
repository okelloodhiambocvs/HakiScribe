import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildExportShareUrl,
  generateQrDataUrl,
  sanitizeShareUrl,
} from '../src/utils/qrShare';
import { AudioService } from '../server/services/audioService';
import { isSafeMetaEndpointUrl } from '../server/integrations/meta/metaClient';
import { safePublicErrorMessage } from '../server/utils/sanitize';

function readSource(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

describe('QR Code Sharing, Compact UI & Deepened Security Tests', () => {
  describe('QR Code URL Sanitization & Local Generation', () => {
    it('blocks unsafe URL schemes and preserves valid http/https links', () => {
      assert.equal(sanitizeShareUrl('https://court.example.ke/session/1'), 'https://court.example.ke/session/1');
      assert.equal(sanitizeShareUrl('javascript:alert(1)', 'https://safe.example.ke'), 'https://safe.example.ke/');
      assert.equal(sanitizeShareUrl('data:text/html,<script>alert(1)</script>'), 'http://localhost:3000/');
    });

    it('builds safe same-origin export download URLs only for valid .docx filenames', () => {
      assert.equal(
        buildExportShareUrl('https://hakiscribe.court.ke', 'HakiScribe_Draft_case1.docx'),
        'https://hakiscribe.court.ke/storage/exports/HakiScribe_Draft_case1.docx'
      );
      assert.equal(buildExportShareUrl('https://hakiscribe.court.ke', '../../etc/passwd'), null);
      assert.equal(buildExportShareUrl('https://hakiscribe.court.ke', 'script.html'), null);
      assert.equal(buildExportShareUrl('javascript:alert(1)', 'draft.docx'), null);
    });

    it('generates a local PNG data URL QR code without external network calls', async () => {
      const dataUrl = await generateQrDataUrl('https://hakiscribe.court.ke/storage/exports/draft.docx');
      assert.ok(dataUrl.startsWith('data:image/png;base64,'));
      assert.ok(dataUrl.length > 200);
    });
  });

  describe('Compact Button & ExportView UI Guardrails', () => {
    it('removes background and border from Dashboard header action buttons and shrinks CTA buttons', () => {
      const dashboard = readSource('src/views/DashboardView.tsx');
      assert.ok(dashboard.includes('bg-transparent border-0'));
      assert.ok(!dashboard.includes('min-h-[44px] px-5 py-2.5'));
      assert.ok(dashboard.includes('min-h-[32px] px-3 py-1.5'));
    });

    it('minimizes Stepper, UploadView, and HistoryView action buttons', () => {
      const stepper = readSource('src/components/Stepper.tsx');
      const history = readSource('src/views/HistoryView.tsx');
      const upload = readSource('src/views/UploadView.tsx');

      assert.ok(stepper.includes('min-h-[32px]'));
      assert.ok(!stepper.includes('min-h-[44px]'));
      assert.ok(history.includes('min-h-[30px] px-2.5 py-1'));
      assert.ok(!history.includes('min-h-[44px] px-3.5 py-2'));
      assert.ok(upload.includes('min-h-[34px] px-3.5 py-1.5'));
    });

    it('removes MetricsSummaryGrid and evaluation accuracy metrics from ExportView and exposes QR access', () => {
      const exportView = readSource('src/views/ExportView.tsx');
      assert.ok(!exportView.includes('MetricsSummaryGrid'));
      assert.ok(!exportView.includes('calculateMetrics'));
      assert.ok(!exportView.includes('evaluation metrics'));
      assert.ok(!exportView.includes('Appendix E accuracy metrics'));
      assert.ok(exportView.includes('QrAccessModal'));
      assert.ok(exportView.includes('generateQrDataUrl'));
    });
  });

  describe('Additional Security Hardening PoC Checks', () => {
    it('rejects non-audio binary payloads disguised with .wav or .mp3 extensions', () => {
      const htmlAsWav: Express.Multer.File = {
        fieldname: 'audio',
        originalname: 'xss_payload.wav',
        encoding: '7bit',
        mimetype: 'audio/wav',
        size: 32,
        buffer: Buffer.from('<html><script>alert(1)</script></html>'),
        destination: '',
        filename: '',
        path: '',
        stream: null as any,
      };
      assert.throws(() => AudioService.validateAudioFile(htmlAsWav), /binary signature/);

      const exeAsMp3: Express.Multer.File = {
        ...htmlAsWav,
        originalname: 'dropper.mp3',
        mimetype: 'audio/mpeg',
        buffer: Buffer.from('MZ\x90\x00This program cannot be run in DOS mode'),
      };
      assert.throws(() => AudioService.validateAudioFile(exeAsMp3), /binary signature/);
    });

    it('blocks cloud metadata and private IP endpoints in Meta API configuration', () => {
      assert.equal(isSafeMetaEndpointUrl('https://api.meta.ai/v1', ['https:', 'http:']), true);
      assert.equal(isSafeMetaEndpointUrl('http://169.254.169.254/latest/meta-data/', ['https:', 'http:']), false);
      assert.equal(isSafeMetaEndpointUrl('http://10.0.0.5/v1', ['https:', 'http:']), false);
      assert.equal(isSafeMetaEndpointUrl('http://192.168.1.10/v1', ['https:', 'http:']), false);
      assert.equal(isSafeMetaEndpointUrl('http://metadata.google.internal/v1', ['https:', 'http:']), false);
    });

    it('redacts internal filesystem paths and SQLite errors from public error responses', () => {
      const leaked = safePublicErrorMessage(
        new Error("ENOENT: no such file or directory, open '/app/applet/storage/exports/secret.docx'"),
        'File could not be accessed.'
      );
      assert.equal(leaked, 'File could not be accessed.');

      const sqliteErr = safePublicErrorMessage(
        new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed: users.email'),
        'Record conflict.'
      );
      assert.equal(sqliteErr, 'Record conflict.');
    });
  });
});
