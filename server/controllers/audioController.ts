import fs from 'fs';
import { Request, Response } from 'express';
import { AudioService } from '../services/audioService';
import { SessionService } from '../services/sessionService';
import { TranscriptionService } from '../services/transcriptionService';
import { ApiResponse, RecordingSession, Transcript } from '../../shared/types';
import { parseIdParam } from '../utils/params';
import { resolveActorName } from '../middleware/security';
import { sanitizeSingleLine, safePublicErrorMessage } from '../utils/sanitize';

export class AudioController {
  static upload(req: Request, res: Response<ApiResponse<RecordingSession>>): void {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No audio file provided in request.' } });
        return;
      }

      const reviewer = resolveActorName(req, req.body?.reviewer);
      const attestation = req.body?.synthetic_attestation === 'true' || req.body?.synthetic_attestation === true;

      const validated = AudioService.validateAudioFile(req.file);
      const session = SessionService.createSession({
        filename: sanitizeSingleLine(validated.filename, 200) || 'court_audio.wav',
        storedPath: validated.storedPath,
        sha256: validated.sha256,
        sizeBytes: validated.sizeBytes,
        durationSec: validated.durationSec,
        uploadedBy: reviewer,
        syntheticAttestation: attestation,
        captureSource: 'upload',
      });

      res.status(201).json({ success: true, data: session });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'UPLOAD_FAILED', message: safePublicErrorMessage(err, 'Audio upload failed.') },
      });
    }
  }

  static stream(req: Request, res: Response): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const session = SessionService.getSession(recordingId);
      const safePath = AudioService.resolveSafeAudioPath(session.stored_path);

      if (!safePath) {
        res.status(404).json({ success: false, error: { code: 'AUDIO_NOT_FOUND', message: 'Audio file is not available on disk.' } });
        return;
      }

      const stat = fs.statSync(safePath);
      const fileSize = stat.size;
      const contentType = AudioService.getMimeType(safePath);
      const rangeHeader = req.headers.range;

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }

        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(safePath, { start, end }).pipe(res);
        return;
      }

      res.status(200);
      res.setHeader('Content-Length', String(fileSize));
      fs.createReadStream(safePath).pipe(res);
    } catch (err: any) {
      res.status(404).json({
        success: false,
        error: { code: 'STREAM_FAILED', message: safePublicErrorMessage(err, 'Audio stream unavailable.') },
      });
    }
  }

  static async transcribe(req: Request, res: Response<ApiResponse<Transcript>>): Promise<void> {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const forceMock = req.body?.forceMock === true || req.body?.forceMock === 'true';

      const transcript = await TranscriptionService.transcribeSession(recordingId, forceMock);
      res.json({ success: true, data: transcript });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'TRANSCRIBE_FAILED', message: safePublicErrorMessage(err, 'Transcription failed.') },
      });
    }
  }
}
