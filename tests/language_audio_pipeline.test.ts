import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

import {
  detectSegmentLanguage,
  extractKenyanGlossaryMatches,
  formatLanguageLabel,
} from '../shared/language';
import { runSparkReview } from '../server/integrations/meta/sparkReview';
import { generateWonderSummary } from '../server/integrations/meta/wonderSummary';
import { AudioService } from '../server/services/audioService';
import { initDatabase } from '../server/db/database';
import { SessionService } from '../server/services/sessionService';
import { SegmentRepo } from '../server/db/repositories/segmentRepo';
import { ExportService } from '../server/services/exportService';
import { TranscriptSegment } from '../shared/types';

function createMinimalWavBuffer(durationSec = 1, sampleRate = 16000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buf.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

describe('Kenyan Language Detection, Audio Pipeline, and Human-Grade Exports', () => {
  const tempFiles: string[] = [];
  const createdSessionIds: number[] = [];

  before(() => {
    initDatabase();
  });

  after(() => {
    for (const id of createdSessionIds) {
      try {
        SessionService.deleteSession(id, 'Test Cleanup', 'DELETE');
      } catch {
        // Ignore if already deleted
      }
    }
    for (const file of tempFiles) {
      if (fs.existsSync(file)) {
        try {
          fs.unlinkSync(file);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  });

  it('detects English, Kiswahili, Sheng, code-switched segments, and keeps test default und', () => {
    assert.strictEqual(
      detectSegmentLanguage('Court is now in session for mention of the criminal matter.'),
      'en'
    );
    assert.strictEqual(
      detectSegmentLanguage('Mheshimiwa, mshtakiwa yupo kotini leo na anahitaji dhamana.'),
      'sw'
    );
    assert.strictEqual(
      detectSegmentLanguage('Maze makarao mbogi ya mtaa.'),
      'sheng'
    );
    assert.strictEqual(
      detectSegmentLanguage('Maze makarao walimshika kwa mtaa bila rada.'),
      'sw-sheng'
    );
    assert.strictEqual(
      detectSegmentLanguage('Mheshimiwa, makarao took the accused to the station bila doh.'),
      'en-sw-sheng'
    );
    assert.strictEqual(detectSegmentLanguage('Test transcription'), 'und');

    const matches = extractKenyanGlossaryMatches('Makarao walipata nduthi na ganji ya rwabe.');
    assert.ok(matches.some((m) => m.term.toLowerCase() === 'makarao'));
    assert.ok(matches.some((m) => m.term.toLowerCase() === 'nduthi'));
    assert.ok(matches.some((m) => m.term.toLowerCase() === 'ganji'));
    assert.ok(matches.some((m) => m.term.toLowerCase() === 'rwabe'));
    assert.strictEqual(formatLanguageLabel('en-sw-sheng'), 'English / Kiswahili / Sheng');
  });

  it('flags non-CR123 English, Swahili, and Sheng turns with verbatim evidence and drops hallucinations', async () => {
    const customSegments: TranscriptSegment[] = [
      {
        id: 1,
        recording_id: 901,
        idx: 0,
        speaker: 'Speaker A',
        speaker_label: 'Speaker A',
        start_sec: 0.2,
        end_sec: 4.5,
        text_original: 'Mheshimiwa, case number CR 452/2026 under Section 268 of the Penal Code.',
        text_current: 'Mheshimiwa, case number CR 452/2026 under Section 268 of the Penal Code.',
        confidence: null,
        language: 'en-sw',
      },
      {
        id: 2,
        recording_id: 901,
        idx: 1,
        speaker: 'Speaker B',
        speaker_label: 'Speaker B',
        start_sec: 4.7,
        end_sec: 9.1,
        text_original: 'Nilikuwa kwa mtaa na beshte yangu ndipo makarao wakachukua ngiri mbili.',
        text_current: 'Nilikuwa kwa mtaa na beshte yangu ndipo makarao wakachukua ngiri mbili.',
        confidence: null,
        language: 'sw-sheng',
      },
    ];

    const result = await runSparkReview(901, customSegments, true);
    assert.ok(result.flagsCreated >= 3, 'Expected flags for case number, statute, and Sheng/Swahili terms');
    assert.ok(result.flagsDropped >= 1, 'Expected at least 1 ungrounded candidate dropped');

    const shengFlag = result.flags.find((f) => f.flag_type === 'LANGUAGE_SWITCH');
    assert.ok(shengFlag, 'Expected LANGUAGE_SWITCH flag for Kiswahili/Sheng segment');
    assert.strictEqual(shengFlag?.evidence_verified, 1);
  });

  it('generates dynamic bilingual summaries grounded in actual non-CR123 transcripts', async () => {
    const customSegments: TranscriptSegment[] = [
      {
        id: 10,
        recording_id: 902,
        idx: 0,
        speaker: 'Magistrate',
        speaker_label: 'Speaker A',
        start_sec: 0.5,
        end_sec: 5.0,
        text_original: 'Hearing for Misc Application 88 of 2026 scheduled on 18 November 2026.',
        text_current: 'Hearing for Misc Application 88 of 2026 scheduled on 18 November 2026.',
        confidence: null,
        language: 'en',
      },
      {
        id: 11,
        recording_id: 902,
        idx: 1,
        speaker: 'Witness',
        speaker_label: 'Speaker B',
        start_sec: 5.2,
        end_sec: 9.8,
        text_original: 'Nilipofika keja, makarao walikuwa tayari wamefika na ndai.',
        text_current: 'Nilipofika keja, makarao walikuwa tayari wamefika na ndai.',
        confidence: null,
        language: 'sw-sheng',
      },
    ];

    const summary = await generateWonderSummary(customSegments, true);
    assert.ok(!summary.summaryEn.includes('CR 123 of 2026'), 'Must not leak hardcoded CR 123 demo text');
    assert.ok(summary.summaryEn.includes('Misc Application 88 of 2026'));
    assert.ok(summary.summaryEn.includes('keja'));
    assert.ok(summary.summarySw.includes('18 November 2026'));
  });

  it('probes WAV duration accurately and confines resolved audio paths safely', () => {
    const tmpWav = path.join(os.tmpdir(), `hakiscribe_probe_${Date.now()}.wav`);
    fs.writeFileSync(tmpWav, createMinimalWavBuffer(2, 16000));
    tempFiles.push(tmpWav);

    const duration = AudioService.probeDurationSec(tmpWav);
    assert.ok(Math.abs(duration - 2.0) < 0.1, `Expected ~2.0s duration, got ${duration}`);

    assert.strictEqual(
      AudioService.resolveSafeAudioPath('../../etc/passwd'),
      null,
      'Must block path traversal attempts'
    );
    assert.strictEqual(
      AudioService.resolveSafeAudioPath(AudioService.getDemoAudioPath()) !== null,
      true,
      'Must resolve built-in demo audio file'
    );
    assert.strictEqual(
      AudioService.resolveSafeAudioPath('/demo-data/synthetic/case-cr-123-2026.wav') !== null,
      true,
      'Must resolve synthetic demo web path'
    );
  });

  it('produces clean human-grade DOCX exports without prototype/synthetic demo boilerplate for user uploads', async () => {
    const tmpUpload = path.join(os.tmpdir(), `user_hearing_${Date.now()}.wav`);
    fs.writeFileSync(tmpUpload, createMinimalWavBuffer(1.5, 16000));
    tempFiles.push(tmpUpload);

    const session = SessionService.createSession({
      filename: 'milimani_bail_hearing.wav',
      storedPath: tmpUpload,
      sha256: 'abc123def456abc123def456abc123def456abc123def456abc123def456abcd',
      sizeBytes: fs.statSync(tmpUpload).size,
      durationSec: 1.5,
      uploadedBy: 'Clerk Amina',
      syntheticAttestation: true,
      captureSource: 'upload',
    });
    createdSessionIds.push(session.id);

    SegmentRepo.bulkInsert([
      {
        recording_id: session.id,
        idx: 0,
        speaker: 'Speaker A',
        speaker_label: 'Speaker A',
        start_sec: 0.1,
        end_sec: 1.4,
        text_original: 'Mheshimiwa, naomba dhamana nafuu kwa sababu sikuwa na rada ya kosa hilo.',
        text_current: 'Mheshimiwa, naomba dhamana nafuu kwa sababu sikuwa na rada ya kosa hilo.',
        confidence: null,
        language: 'sw-sheng',
      },
    ]);

    const { filePath } = await ExportService.generateDraftDocx(session.id, 'Clerk Amina');
    tempFiles.push(filePath);

    assert.ok(fs.existsSync(filePath));
    const docXml = execFileSync('unzip', ['-p', filePath, 'word/document.xml'], {
      encoding: 'utf8',
    });

    assert.ok(!docXml.includes('PROTOTYPE'), 'Export must not label real drafts as PROTOTYPE');
    assert.ok(!docXml.includes('Synthetic Demo Notice'), 'User upload export must not show Synthetic Demo Notice');
    assert.ok(docXml.includes('REPUBLIC OF KENYA - COURT PROCEEDING DRAFT RECORD'));
    assert.ok(docXml.includes('APPENDIX E - ACCURACY'));
    assert.ok(!docXml.includes('Reference Accuracy'), 'User upload without ground-truth script must omit Reference Accuracy');
  });
});
