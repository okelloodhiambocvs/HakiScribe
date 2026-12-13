import { Request, Response } from 'express';
import { TranscriptionService } from '../services/transcriptionService';
import { ReviewService } from '../services/reviewService';
import { SegmentRepo } from '../db/repositories/segmentRepo';
import { CorrectionRepo } from '../db/repositories/correctionRepo';
import { ApiResponse, Transcript, TranscriptCorrection, TranscriptSegment } from '../../shared/types';
import { parseIdParam } from '../utils/params';
import { sanitizeSingleLine, sanitizeText } from '../utils/sanitize';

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
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: err.message } });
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
      const reviewer = sanitizeSingleLine(req.body?.reviewer, 120);
      const reason = sanitizeText(req.body?.reason, 500);

      if (!text) {
        res.status(400).json({ success: false, error: { code: 'INVALID_TEXT', message: 'Updated transcript text cannot be empty.' } });
        return;
      }

      const result = ReviewService.editSegmentText(segmentId, text, reviewer, reason);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: { code: 'EDIT_FAILED', message: err.message } });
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
}
