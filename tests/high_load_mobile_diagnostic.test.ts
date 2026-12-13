import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import express from 'express';
import { initDatabase } from '../server/db/database';
import { AuditRepo } from '../server/db/repositories/auditRepo';
import {
  isValidApiKeyValue,
  META_API_CONFIG,
  validateMetaConfiguration,
  getMetaRuntimeStatus,
} from '../server/integrations/meta/metaClient';
import { transcribeAudio } from '../server/integrations/meta/voiceTranscribe';
import { runSparkReview } from '../server/integrations/meta/sparkReview';
import { generateWonderSummary } from '../server/integrations/meta/wonderSummary';
import { RealtimeTranscribeBridge } from '../server/integrations/meta/realtimeTranscribe';
import { DiagnosticService } from '../server/services/diagnosticService';
import { auditRouter } from '../server/routes/auditRoutes';
import { detectSegmentLanguage } from '../shared/language';
import { Segment, TranscriptSegment } from '../shared/types';
import {
  clampSeekTime,
  extractPeaksFromChannelData,
  findSegmentAtTime,
  formatWaveformTime,
  generateSegmentAwareWaveform,
  ratioToSeekTime,
  timeToRatio,
} from '../src/utils/waveform';

function readSource(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function buildValidWav(sampleRate = 16000, seconds = 1): Buffer {
  const dataBytes = sampleRate * 2 * seconds;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);
  return Buffer.concat([header, Buffer.alloc(dataBytes)]);
}

describe('Meta Credentials, Code-Switching Accuracy, High Load & Mobile Diagnostics', () => {
  before(() => {
    initDatabase();
  });

  describe('Meta API Credential Validation & Robust Multilingual Fallback', () => {
    it('rejects empty or placeholder API keys and validates endpoint configuration', () => {
      assert.strictEqual(isValidApiKeyValue(''), false);
      assert.strictEqual(isValidApiKeyValue('your_meta_api_key'), false);
      assert.strictEqual(isValidApiKeyValue('changeme'), false);
      assert.strictEqual(isValidApiKeyValue('<META_API_KEY>'), false);
      assert.strictEqual(isValidApiKeyValue('test-only-key'), true);

      const prevBase = process.env.META_API_BASE;
      process.env.META_API_BASE = 'not-a-valid-url';
      try {
        const bad = validateMetaConfiguration();
        assert.strictEqual(bad.valid, false);
        assert.ok(bad.issues.some((i) => i.includes('META_API_BASE')));
      } finally {
        if (prevBase === undefined) delete process.env.META_API_BASE;
        else process.env.META_API_BASE = prevBase;
      }

      const status = getMetaRuntimeStatus();
      assert.strictEqual(status.configValid, true);
      assert.deepStrictEqual(status.multilingualProfile.languages, [
        'English',
        'Kiswahili',
        'Kenyan Sheng (Code-Switched)',
      ]);
    });

    it('normalizes transcript-only Meta ASR responses and falls back to EN/Kiswahili/Sheng on 503', async () => {
      const prevKey = META_API_CONFIG.apiKey;
      const prevFetch = globalThis.fetch;
      const prevLog = AuditRepo.logApiCall;
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hakiscribe-meta-fallback-'));
      const wavPath = path.join(tmpDir, 'court.wav');
      fs.writeFileSync(wavPath, buildValidWav());

      try {
        META_API_CONFIG.apiKey = 'valid-test-meta-key';
        AuditRepo.logApiCall = (c) => ({ ...c, id: 1 });

        // Case 1: API returns top-level transcript without turns array
        globalThis.fetch = async () =>
          new Response(
            JSON.stringify({
              sessionId: 's-1',
              transcript: 'Mheshimiwa, witness confirms alikuwa kwa ground katika mtaa.',
              audioDurationMs: 4200,
              turns: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );

        const realRes = await transcribeAudio(wavPath, 777, false, { multilingualProfile: true });
        assert.strictEqual(realRes.source, 'real');
        assert.strictEqual(realRes.segments.length, 1);
        assert.strictEqual(realRes.segments[0].language, 'en-sw-sheng');

        // Case 2: API outage (503) triggers deterministic Kenyan multilingual fallback
        globalThis.fetch = async () =>
          new Response('Service Unavailable', { status: 503 });

        const fallbackRes = await transcribeAudio(wavPath, 778, false, { multilingualProfile: true });
        assert.strictEqual(fallbackRes.source, 'mock');
        const langs = new Set(fallbackRes.segments.map((s) => s.language));
        assert.ok(langs.has('en'));
        assert.ok(langs.has('sw'));
        assert.ok(langs.has('en-sw-sheng'));
      } finally {
        META_API_CONFIG.apiKey = prevKey;
        globalThis.fetch = prevFetch;
        AuditRepo.logApiCall = prevLog;
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('gracefully falls back on Spark and Wonder outages and streams multilingual realtime mock turns', async () => {
      const prevKey = META_API_CONFIG.apiKey;
      const prevFetch = globalThis.fetch;
      const prevLog = AuditRepo.logApiCall;
      const emitted: string[] = [];

      try {
        META_API_CONFIG.apiKey = 'valid-test-meta-key';
        AuditRepo.logApiCall = (c) => ({ ...c, id: 1 });
        globalThis.fetch = async () =>
          new Response('{malformed json', { status: 200, headers: { 'Content-Type': 'application/json' } });

        const segs: TranscriptSegment[] = [
          {
            id: 1,
            recording_id: 500,
            idx: 0,
            speaker: 'Witness PW1',
            speaker_label: 'Speaker A',
            start_sec: 0,
            end_sec: 5,
            text_original: 'Mheshimiwa, makarao walifika katika mtaa na nduthi on 14 November 2026.',
            text_current: 'Mheshimiwa, makarao walifika katika mtaa na nduthi on 14 November 2026.',
            confidence: null,
            language: 'en-sw-sheng',
          },
        ];

        const [spark, wonder] = await Promise.all([
          runSparkReview(500, segs, false),
          generateWonderSummary(segs, false),
        ]);

        assert.strictEqual(spark.model, 'muse-spark-mock');
        assert.ok(spark.flagsCreated >= 2);
        assert.strictEqual(wonder.model, 'muse-wonder-mock');
        assert.ok(wonder.summaryEn.includes('14 November 2026'));
        assert.ok(wonder.summarySw.includes('nduthi'));

        // Verify RealtimeTranscribeBridge multilingual fallback when key absent
        META_API_CONFIG.apiKey = '';
        const fakeWs = {
          readyState: 1,
          send: (payload: string) => emitted.push(payload),
        } as any;
        const bridge = new RealtimeTranscribeBridge(fakeWs);
        bridge.initSession();
        bridge.close();
        assert.ok(emitted.some((msg) => msg.includes('multilingual demo stream')));
      } finally {
        META_API_CONFIG.apiKey = prevKey;
        globalThis.fetch = prevFetch;
        AuditRepo.logApiCall = prevLog;
      }
    });
  });

  describe('High-Load Code-Switching Audio & API Diagnostics', () => {
    let server: http.Server;
    let baseUrl = '';

    before(async () => {
      const app = express();
      app.use(express.json());
      app.use('/api/v1/audit', auditRouter);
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

    it('sustains high-concurrency trilingual diagnostic batches with 0 WER/CER and 100% language accuracy', async () => {
      const codeSwitchTurns = Array.from({ length: 20 }, (_, idx) => {
        const mod = idx % 4;
        if (mod === 0) {
          return {
            speaker: `Magistrate ${idx}`,
            text: `Court is now in session for Criminal Case CR ${100 + idx} of 2026 under Section 268 of the Penal Code.`,
            referenceText: `Court is now in session for Criminal Case CR ${100 + idx} of 2026 under Section 268 of the Penal Code.`,
            expectedLanguage: 'en',
          };
        }
        if (mod === 1) {
          return {
            speaker: `Advocate ${idx}`,
            text: 'Mheshimiwa, naomba dhamana kwa mteja wangu ambaye yupo kotini leo.',
            referenceText: 'Mheshimiwa, naomba dhamana kwa mteja wangu ambaye yupo kotini leo.',
            expectedLanguage: 'sw',
          };
        }
        if (mod === 2) {
          return {
            speaker: `Witness ${idx}`,
            text: 'Makarao walifika mtaa karibu na kibandaski, alafu mbogi ikajaribu kuhepa na nduthi.',
            referenceText: 'Makarao walifika mtaa karibu na kibandaski, alafu mbogi ikajaribu kuhepa na nduthi.',
            expectedLanguage: 'sheng',
          };
        }
        return {
          speaker: `Witness ${idx}`,
          text: 'Mheshimiwa, witness confirms alikuwa kwa ground katika mtaa before boarding the mathree.',
          referenceText: 'Mheshimiwa, witness confirms alikuwa kwa ground katika mtaa before boarding the mathree.',
          expectedLanguage: 'en-sw-sheng',
        };
      });

      const startedAt = Date.now();
      const batchResults = await Promise.all(
        Array.from({ length: 30 }, () =>
          DiagnosticService.runSuite({ customTurns: codeSwitchTurns, probeMetaApi: false })
        )
      );
      const elapsedMs = Date.now() - startedAt;

      assert.strictEqual(batchResults.length, 30);
      assert.ok(elapsedMs < 8000, `High-load diagnostic batch completed in ${elapsedMs}ms`);
      for (const res of batchResults) {
        const report = res.scenarios[0];
        assert.strictEqual(report.turns.length, 20);
        assert.strictEqual(report.averageWer, 0);
        assert.strictEqual(report.averageCer, 0);
        assert.ok(report.turns.every((t) => t.languageMatched === true));
      }

      // Direct 120-segment code-switched review stress check
      const largeTranscript: TranscriptSegment[] = Array.from({ length: 120 }, (_, i) => {
        const turn = codeSwitchTurns[i % codeSwitchTurns.length];
        return {
          id: i + 1,
          recording_id: 990,
          idx: i,
          speaker: turn.speaker,
          speaker_label: turn.speaker,
          start_sec: i * 3.5,
          end_sec: (i + 1) * 3.5,
          text_original: turn.text,
          text_current: turn.text,
          confidence: null,
          language: detectSegmentLanguage(turn.text),
        };
      });
      const sparkLarge = await runSparkReview(990, largeTranscript, true);
      assert.ok(sparkLarge.flagsCreated >= 120);
      assert.strictEqual(
        detectSegmentLanguage('Mheshimiwa, witness saw makarao kwa ground katika mtaa.'),
        'en-sw-sheng'
      );
    });

    it('handles concurrent HTTP diagnostic requests and enforces rate limits cleanly under bursts', async () => {
      const burstOk = await Promise.all(
        Array.from({ length: 15 }, () =>
          fetch(`${baseUrl}/api/v1/audit/diagnostics`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId: 'trilingual_codeswitch' }),
          })
        )
      );
      for (const res of burstOk) {
        assert.strictEqual(res.status, 200);
      }

      // Exceed diagnosticLimiter (max 30 / 60s) to confirm graceful 429 load shedding
      const overflow = await Promise.all(
        Array.from({ length: 20 }, () =>
          fetch(`${baseUrl}/api/v1/audit/diagnostics`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId: 'english_plea' }),
          })
        )
      );
      assert.ok(overflow.some((r) => r.status === 429));
    });
  });

  describe('Interactive Audio Waveform Scrub Logic & UI / Mobile Contracts', () => {
    it('computes segment-aware waveform peaks, PCM amplitudes, and exact timestamp segment sync', () => {
      const segs: Segment[] = [
        { id: 1, recording_id: 1, idx: 0, speaker: 'Speaker A', speaker_label: 'Speaker A', start_sec: 0.4, end_sec: 4.2, text_original: 'One', text_current: 'One', confidence: null, language: 'en' },
        { id: 2, recording_id: 1, idx: 1, speaker: 'Speaker B', speaker_label: 'Speaker B', start_sec: 5.0, end_sec: 10.0, text_original: 'Two', text_current: 'Two', confidence: null, language: 'sw' },
        { id: 3, recording_id: 1, idx: 2, speaker: 'Speaker C', speaker_label: 'Speaker C', start_sec: 11.2, end_sec: 16.0, text_original: 'Three', text_current: 'Three', confidence: null, language: 'sheng' },
      ];

      const peaks = generateSegmentAwareWaveform('case-cr-123', 16.0, segs, 64);
      assert.strictEqual(peaks.length, 64);
      assert.ok(peaks.every((p) => p >= 0.1 && p <= 1.0));

      const pcm = new Float32Array(1600);
      for (let i = 0; i < pcm.length; i++) pcm[i] = Math.sin(i / 12) * 0.8;
      const pcmPeaks = extractPeaksFromChannelData(pcm, 40);
      assert.strictEqual(pcmPeaks.length, 40);
      assert.ok(pcmPeaks.some((p) => p > 0.8));

      assert.strictEqual(findSegmentAtTime(segs, 6.5)?.idx, 1);
      assert.strictEqual(findSegmentAtTime(segs, 13.0)?.idx, 2);
      assert.strictEqual(findSegmentAtTime(segs, 4.3)?.idx, 0);
      assert.strictEqual(clampSeekTime(-5, 16), 0);
      assert.strictEqual(clampSeekTime(25, 16), 16);
      assert.strictEqual(ratioToSeekTime(0.5, 20), 10);
      assert.strictEqual(timeToRatio(10, 20), 0.5);
      assert.strictEqual(formatWaveformTime(65.4), '1:05.4');
    });

    it('enforces uniform Workflow Actions sidebar (no Mic icon) and mobile responsiveness under high segment load', () => {
      const sidebar = readSource('src/components/Sidebar.tsx');
      assert.ok(!sidebar.includes('hasMicIcon'), 'Sidebar Workflow Actions removes mic icon flag for uniformity');
      assert.ok(!sidebar.includes('<Mic '), 'Sidebar does not render Mic icon in Workflow Actions');
      assert.ok(sidebar.includes('Live Microphone'), 'Sidebar preserves Live Microphone nav label');
      assert.ok(sidebar.includes('min-h-[44px]'), 'Sidebar enforces 44px mobile touch targets');

      const reviewView = readSource('src/views/ReviewView.tsx');
      assert.ok(reviewView.includes('AudioWaveformScrubBar'), 'ReviewView mounts interactive waveform scrub bar');
      assert.ok(reviewView.includes('useWaveformAudioSync'), 'ReviewView syncs audio playback with segment timestamps');
      assert.ok(reviewView.includes('min-h-[44px]'), 'ReviewView keeps mobile touch targets >= 44px');

      const waveformComp = readSource('src/components/review/AudioWaveformScrubBar.tsx');
      assert.ok(waveformComp.includes('role="slider"'), 'Waveform scrub bar exposes accessible slider role');
      assert.ok(waveformComp.includes('touch-none'), 'Waveform scrub bar handles pointer drag cleanly on mobile');

      const segList = readSource('src/components/review/SegmentList.tsx');
      assert.ok(segList.includes('lg:max-h-[700px]'), 'SegmentList bounds desktop height for high-segment transcripts');

      const css = readSource('src/index.css');
      assert.ok(css.includes('overflow-x: clip'), 'Global CSS prevents horizontal viewport overflow on mobile');
    });
  });
});
