import { Request, Response } from 'express';
import fs from 'fs';
import { ExportService } from '../services/exportService';
import { ExportRepo } from '../db/repositories/exportRepo';
import { SegmentRepo } from '../db/repositories/segmentRepo';
import { generateWonderSummary } from '../integrations/meta/wonderSummary';
import { ApiResponse, ExportDocument } from '../../shared/types';
import { parseIdParam } from '../utils/params';
import { resolveActorName } from '../middleware/security';
import { sanitizeDocxFilename, safePublicErrorMessage } from '../utils/sanitize';

export class ExportController {
  static async generateSummary(
    req: Request,
    res: Response<ApiResponse<{ summary_en: string; summary_sw: string; model: string }>>
  ): Promise<void> {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const segments = SegmentRepo.getByRecordingId(recordingId);
      if (segments.length === 0) {
        res.status(400).json({
          success: false,
          error: { code: 'NO_SEGMENTS', message: 'Cannot summarise recording with no transcript segments.' },
        });
        return;
      }
      const forceMock = req.body?.forceMock === true || req.body?.forceMock === 'true';
      const summary = await generateWonderSummary(segments, forceMock);
      res.json({
        success: true,
        data: {
          summary_en: summary.summaryEn,
          summary_sw: summary.summarySw,
          model: summary.model,
        },
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'SUMMARY_FAILED', message: safePublicErrorMessage(err, 'Summary generation failed.') },
      });
    }
  }

  static async generateDocx(req: Request, res: Response<ApiResponse<ExportDocument>>): Promise<void> {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const reviewer = resolveActorName(req, req.body?.reviewer);

      const { exportDoc } = await ExportService.generateDraftDocx(recordingId, reviewer);
      res.json({ success: true, data: exportDoc });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'EXPORT_FAILED', message: safePublicErrorMessage(err, 'Document export failed.') },
      });
    }
  }

  static getLatest(req: Request, res: Response<ApiResponse<ExportDocument | null>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const latest = ExportRepo.getLatestByRecordingId(recordingId);
    res.json({ success: true, data: latest });
  }

  static downloadFile(req: Request, res: Response): void {
    try {
      const safeName = sanitizeDocxFilename(req.params.filename);
      if (!safeName) {
        res.status(400).json({ success: false, error: { code: 'INVALID_FILENAME', message: 'Invalid export filename.' } });
        return;
      }
      const filePath = ExportService.getExportFilePath(safeName);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Exported file not found.' } });
        return;
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Download-Options', 'noopen');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      fs.createReadStream(filePath).pipe(res);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'DOWNLOAD_FAILED', message: safePublicErrorMessage(err, 'Download could not be completed.') },
      });
    }
  }
}
