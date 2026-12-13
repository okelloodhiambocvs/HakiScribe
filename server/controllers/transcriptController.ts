import { Request, Response } from 'express';
import { TranscriptionService } from '../services/transcriptionService';
import { ReviewService } from '../services/reviewService';
import { SegmentRepo } from '../db/repositories/segmentRepo';
import { CorrectionRepo } from '../db/repositories/correctionRepo';
import { ApiResponse, Transcript, TranscriptCorrection, TranscriptSegment } from '../../shared/types';
import { TranslationResult } from '../../shared/translator';
import { translateTranscriptPassageToOfficialEnglish } from '../integrations/meta/judicialTranslate';
import { parseIdParam } from '../utils/params';
import { resolveActorName } from '../middleware/security';
import { safePublicErrorMessage, sanitizeSingleLine, sanitizeText } from '../utils/sanitize';

export class TranscriptController {
  static getTranscript(req: Request, res: Response<ApiResponse<Transcript>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const transcript = TranscriptionService.getTranscript(recordingId);
      res.json({ success: true, data: transcript });
    } catch (err: any) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: safePublicErrorMessage(err, 'Transcript not found.') },
      });
    }
  }

  static getSegments(req: Request, res: Response<ApiResponse<TranscriptSegment[]>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const segments = SegmentRepo.getByRecordingId(recordingId);
    res.json({ success: true, data: segments });
  }

  static editSegment(req: Request, res: Response<ApiResponse<{ segment: TranscriptSegment; correction: TranscriptCorrection }>>): void {
    try {
      const segmentId = parseIdParam(req.params.segmentId);
      if (segmentId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid segment ID.' } });
        return;
      }
      const text = sanitizeText(req.body?.text, 10000);
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const reason = sanitizeText(req.body?.reason, 500);

      if (!text) {
        res.status(400).json({ success: false, error: { code: 'INVALID_TEXT', message: 'Updated transcript text cannot be empty.' } });
        return;
      }

      const result = ReviewService.editSegmentText(segmentId, text, reviewer, reason);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'EDIT_FAILED', message: safePublicErrorMessage(err, 'Failed to edit transcript segment.') },
      });
    }
  }

  static getHistory(req: Request, res: Response<ApiResponse<TranscriptCorrection[]>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const corrections = CorrectionRepo.getByRecordingId(recordingId);
    res.json({ success: true, data: corrections });
  }

  static async translatePassage(req: Request, res: Response<ApiResponse<TranslationResult>>): Promise<void> {
    try {
      const text = sanitizeText(req.body?.text, 5000);
      const language = sanitizeSingleLine(req.body?.language, 40);
      const forceMock = Boolean(req.body?.forceMock);

      if (!text) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_TEXT', message: 'Transcript text is required for translation.' },
        });
        return;
      }

      const result = await translateTranscriptPassageToOfficialEnglish(text, language || undefined, forceMock);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'TRANSLATE_FAILED', message: safePublicErrorMessage(err, 'Translation failed.') },
      });
    }
  }
}
