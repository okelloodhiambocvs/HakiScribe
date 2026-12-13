import crypto from 'crypto';
import { RecordingSession, Transcript, TranscriptSegment } from '../../shared/types';
import { detectSegmentLanguage } from '../../shared/language';
import { SessionRepo } from '../db/repositories/sessionRepo';
import { SegmentRepo } from '../db/repositories/segmentRepo';
import { AuditRepo } from '../db/repositories/auditRepo';
import { AudioService } from './audioService';
import { sanitizeSingleLine, sanitizeText } from '../utils/sanitize';

export class SessionService {
  static createSession(data: {
    filename: string;
    storedPath: string;
    sha256: string;
    sizeBytes: number;
    durationSec: number;
    uploadedBy: string;
    syntheticAttestation: boolean;
    captureSource?: 'upload' | 'live';
  }): RecordingSession {
    const uploadedBy = sanitizeSingleLine(data.uploadedBy, 120);
    if (!uploadedBy) {
      throw new Error('Reviewer name is required to initialize a recording session.');
    }
    if (!data.syntheticAttestation) {
      throw new Error('Synthetic attestation is strictly required for hackathon court demonstration.');
    }

    const safeFilename = sanitizeSingleLine(data.filename, 180) || 'proceeding.wav';
    const safeStoredPath = sanitizeSingleLine(data.storedPath, 400);

    const session = SessionRepo.create({
      filename: safeFilename,
      stored_path: safeStoredPath,
      sha256: sanitizeSingleLine(data.sha256, 64),
      size_bytes: data.sizeBytes,
      duration_sec: data.durationSec,
      uploaded_by: uploadedBy,
      synthetic_attestation: true,
      transcription_source: null,
      transcription_model: null,
      capture_source: data.captureSource || 'upload',
      status: 'UPLOADED',
      created_at: new Date().toISOString(),
    });

    AuditRepo.logEvent({
      recording_id: session.id,
      actor: uploadedBy,
      action: 'SESSION_CREATED',
      details: `Created session for ${session.filename} (SHA256: ${session.sha256.slice(0, 12)}...)`,
      timestamp: new Date().toISOString(),
    });

    return session;
  }

  static createLiveSession(data: {
    reviewer: string;
    durationSec: number;
    turns: Array<{
      turn_idx?: number;
      speaker: string;
      start_s: number;
      end_s: number;
      text: string;
    }>;
    file?: Express.Multer.File;
    liveEngine?: 'meta' | 'demo';
  }): { session: RecordingSession; transcript: Transcript } {
    const reviewer = sanitizeSingleLine(data.reviewer, 120);
    if (!reviewer) {
      throw new Error('Reviewer name is required to save a live recording session.');
    }
    if (!Array.isArray(data.turns) || data.turns.length === 0) {
      throw new Error('Cannot save live session without any recorded transcript turns.');
    }

    const isMeta = data.liveEngine === 'meta';
    let filename = `live_court_session_${new Date().toISOString().slice(0, 10)}.webm`;
    let storedPath = '';
    let sha256 = crypto
      .createHash('sha256')
      .update(JSON.stringify(data.turns) + Date.now())
      .digest('hex');
    let sizeBytes = Math.max(1024, Math.round((data.durationSec || 1) * 24000));
    let durationSec = Math.max(1, Number(data.durationSec) || 1);

    if (data.file && data.file.buffer && data.file.buffer.length > 0) {
      const validated = AudioService.validateAudioFile(data.file);
      filename = validated.filename;
      storedPath = validated.storedPath;
      sha256 = validated.sha256;
      sizeBytes = validated.sizeBytes;
      durationSec = validated.durationSec > 0 ? validated.durationSec : durationSec;
    } else {
      storedPath = AudioService.getDemoAudioPath();
    }

    const session = SessionRepo.create({
      filename,
      stored_path: storedPath,
      sha256,
      size_bytes: sizeBytes,
      duration_sec: durationSec,
      uploaded_by: reviewer,
      synthetic_attestation: true,
      transcription_source: isMeta ? 'real' : 'mock',
      transcription_model: isMeta ? 'muse-voice-transcribe-1.0' : 'mock-stream',
      capture_source: 'live',
      status: 'TRANSCRIBED',
      created_at: new Date().toISOString(),
    });

    const segmentsToInsert: Omit<TranscriptSegment, 'id'>[] = data.turns.map((t, i) => {
      const cleanSpeaker = sanitizeSingleLine(t.speaker, 80) || `Speaker ${String.fromCharCode(65 + (i % 8))}`;
      const cleanText = sanitizeText(t.text, 4000);
      return {
        recording_id: session.id,
        idx: typeof t.turn_idx === 'number' ? t.turn_idx : i,
        speaker: cleanSpeaker,
        speaker_label: cleanSpeaker,
        start_sec: Number(t.start_s) || 0,
        end_sec: Number(t.end_s) || Math.max(Number(t.start_s) || 0, 0.5),
        text_original: cleanText,
        text_current: cleanText,
        confidence: null,
        language: detectSegmentLanguage(cleanText),
      };
    });

    const inserted = SegmentRepo.bulkInsert(segmentsToInsert);

    AuditRepo.logEvent({
      recording_id: session.id,
      actor: reviewer,
      action: 'SESSION_CREATED',
      details: `Saved live microphone session (${inserted.length} turns, ${durationSec.toFixed(1)}s, SHA256: ${sha256.slice(0, 12)}...)`,
      timestamp: new Date().toISOString(),
    });

    const speakers = Array.from(new Set(inserted.map((s) => s.speaker)));
    return {
      session,
      transcript: {
        recording_id: session.id,
        segments: inserted,
        speakers,
        total_segments: inserted.length,
        source: isMeta ? 'real' : 'mock',
      },
    };
  }

  static loadDemoSession(reviewer: string): RecordingSession {
    const demoAudioPath = AudioService.getDemoAudioPath();
    return this.createSession({
      filename: 'case-cr-123-2026.wav',
      storedPath: demoAudioPath,
      sha256: '9f8b4a2e5c1d7f0e3b6a9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f',
      sizeBytes: 3676366,
      durationSec: 85.5,
      uploadedBy: reviewer,
      syntheticAttestation: true,
      captureSource: 'upload',
    });
  }

  static getSession(id: number): RecordingSession {
    const session = SessionRepo.getById(id);
    if (!session) {
      throw new Error(`Recording session #${id} not found.`);
    }
    return session;
  }

  static listSessions(): RecordingSession[] {
    return SessionRepo.listAll();
  }

  static deleteSession(id: number, reviewer: string, confirmation: string): void {
    if (!reviewer || !reviewer.trim()) {
      throw new Error('Reviewer name is required to authenticate deletion.');
    }
    if (confirmation.trim().toUpperCase() !== 'DELETE') {
      throw new Error("Must type 'DELETE' to confirm permanent removal.");
    }

    const session = SessionRepo.getById(id);
    if (!session) {
      throw new Error(`Session #${id} does not exist or was already deleted.`);
    }

    SessionRepo.deleteSessionPermanently(id, reviewer.trim());

    AuditRepo.logEvent({
      recording_id: null,
      actor: reviewer.trim(),
      action: 'SESSION_DELETED',
      details: `Permanent deletion of session #${id} (${session.filename}); content-free receipt preserved.`,
      timestamp: new Date().toISOString(),
    });
  }
}
