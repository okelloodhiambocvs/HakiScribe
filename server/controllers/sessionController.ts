import { Request, Response } from 'express';
import { SessionService } from '../services/sessionService';
import { ApiResponse, RecordingSession, Transcript } from '../../shared/types';
import { parseIdParam } from '../utils/params';
import { resolveActorName } from '../middleware/security';
import {
  isFiniteRange,
  isSafeSessionStoredPath,
  safePublicErrorMessage,
  sanitizeSingleLine,
  sanitizeText,
} from '../utils/sanitize';

export class SessionController {
  static create(req: Request, res: Response<ApiResponse<RecordingSession>>): void {
    try {
      const filename = sanitizeSingleLine(req.body?.filename, 200);
      const storedPath = typeof req.body?.storedPath === 'string' ? req.body.storedPath.trim() : '';
      const sha256 = sanitizeSingleLine(req.body?.sha256, 128);
      const sizeBytes = Number(req.body?.sizeBytes);
      const durationSec = Number(req.body?.durationSec);
      const uploadedBy = resolveActorName(req, req.body?.uploadedBy);
      const syntheticAttestation = req.body?.syntheticAttestation === true;
      const captureSource = req.body?.captureSource === 'live' ? 'live' : 'upload';

      if (!filename) {
        res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Valid filename is required.' } });
        return;
      }
      if (!isSafeSessionStoredPath(storedPath)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_PATH', message: 'Invalid or disallowed audio storage path.' } });
        return;
      }
      if (!sha256 || !/^[a-zA-Z0-9_-]{8,128}$/.test(sha256)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_HASH', message: 'Valid SHA-256 fingerprint is required.' } });
        return;
      }
      if (!isFiniteRange(sizeBytes, 1, 100 * 1024 * 1024) || !isFiniteRange(durationSec, 0.1, 36000)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_METRICS', message: 'Audio size and duration must be valid positive numbers.' } });
        return;
      }

      const session = SessionService.createSession({
        filename,
        storedPath,
        sha256,
        sizeBytes: Math.trunc(sizeBytes),
        durationSec,
        uploadedBy,
        syntheticAttestation,
        captureSource,
      });
      res.status(201).json({ success: true, data: session });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'SESSION_CREATE_FAILED', message: safePublicErrorMessage(err, 'Session creation failed.') },
      });
    }
  }

  static saveLive(req: Request, res: Response<ApiResponse<{ session: RecordingSession; transcript: Transcript }>>): void {
    try {
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const rawDuration = Number(req.body?.durationSec);
      const durationSec = isFiniteRange(rawDuration, 0.5, 36000) ? rawDuration : 1;
      const liveEngine = req.body?.liveEngine === 'meta' ? 'meta' : 'demo';

      let rawTurns: unknown = req.body?.turns;
      if (typeof rawTurns === 'string') {
        try {
          rawTurns = JSON.parse(rawTurns);
        } catch {
          res.status(400).json({ success: false, error: { code: 'INVALID_TURNS', message: 'Live turns payload must be valid JSON.' } });
          return;
        }
      }

      if (!Array.isArray(rawTurns) || rawTurns.length === 0 || rawTurns.length > 500) {
        res.status(400).json({ success: false, error: { code: 'INVALID_TURNS', message: 'Live session must include between 1 and 500 valid turns.' } });
        return;
      }

      const sanitizedTurns = rawTurns.map((t: any, idx: number) => ({
        turn_idx: typeof t?.turn_idx === 'number' && Number.isFinite(t.turn_idx) ? Math.max(0, Math.trunc(t.turn_idx)) : idx,
        speaker: sanitizeSingleLine(t?.speaker, 80) || `Speaker ${String.fromCharCode(65 + (idx % 8))}`,
        start_s: isFiniteRange(Number(t?.start_s), 0, 86400) ? Number(t.start_s) : 0,
        end_s: isFiniteRange(Number(t?.end_s), 0, 86400) ? Number(t.end_s) : 1,
        text: sanitizeText(t?.text, 4000),
      }));

      const saved = SessionService.createLiveSession({
        reviewer,
        durationSec,
        turns: sanitizedTurns,
        file: req.file,
        liveEngine,
      });
      res.status(201).json({ success: true, data: saved });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'LIVE_SESSION_SAVE_FAILED', message: safePublicErrorMessage(err, 'Live session could not be saved.') },
      });
    }
  }

  static loadDemo(req: Request, res: Response<ApiResponse<RecordingSession>>): void {
    try {
      const reviewer = resolveActorName(req, req.body?.reviewer) || 'Judicial Clerk';
      const session = SessionService.loadDemoSession(reviewer);
      res.status(201).json({ success: true, data: session });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'LOAD_DEMO_FAILED', message: safePublicErrorMessage(err, 'Failed to load demo session.') },
      });
    }
  }

  static getById(req: Request, res: Response<ApiResponse<RecordingSession>>): void {
    try {
      const id = parseIdParam(req.params.id);
      if (id <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid session ID.' } });
        return;
      }
      const session = SessionService.getSession(id);
      res.json({ success: true, data: session });
    } catch (err: any) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: safePublicErrorMessage(err, 'Session not found.') },
      });
    }
  }

  static listAll(_req: Request, res: Response<ApiResponse<RecordingSession[]>>): void {
    const list = SessionService.listSessions();
    res.json({ success: true, data: list });
  }

  static deleteSession(req: Request, res: Response<ApiResponse<{ message: string; recording_id: number }>>): void {
    try {
      const id = parseIdParam(req.params.id);
      if (id <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid session ID.' } });
        return;
      }
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const confirmation = sanitizeSingleLine(req.body?.confirmation, 20);
      SessionService.deleteSession(id, reviewer, confirmation);
      res.json({ success: true, data: { message: 'Session permanently removed with content-free log entry.', recording_id: id } });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'DELETE_FAILED', message: safePublicErrorMessage(err, 'Failed to delete session.') },
      });
    }
  }
}
