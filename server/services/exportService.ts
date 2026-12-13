import fs from 'fs';
import path from 'path';
import { Packer } from 'docx';
import { ExportDocument } from '../../shared/types';
import { SessionRepo } from '../db/repositories/sessionRepo';
import { SegmentRepo } from '../db/repositories/segmentRepo';
import { FlagRepo } from '../db/repositories/flagRepo';
import { CorrectionRepo } from '../db/repositories/correctionRepo';
import { RoleRepo } from '../db/repositories/roleRepo';
import { ParticipantRepo } from '../db/repositories/participantRepo';
import { ExportRepo } from '../db/repositories/exportRepo';
import { AuditRepo } from '../db/repositories/auditRepo';
import { EvaluationService } from './evaluationService';
import { generateWonderSummary } from '../integrations/meta/wonderSummary';
import { sanitizeSingleLine } from '../utils/sanitize';
import { buildServerExportDocument } from './docxTableBuilder';

export class ExportService {
  private static exportDir = path.resolve(
    process.env.STORAGE_DIR || process.cwd(),
    process.env.STORAGE_DIR ? 'exports' : 'storage/exports'
  );

  public static ensureExportDir(): void {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  public static async generateDraftDocx(
    recordingId: number,
    reviewer: string
  ): Promise<{ exportDoc: ExportDocument; filePath: string }> {
    this.ensureExportDir();

    const cleanReviewer = sanitizeSingleLine(reviewer, 120);
    if (!cleanReviewer) {
      throw new Error('Reviewer name is required to generate a draft export.');
    }

    const session = SessionRepo.getById(recordingId);
    if (!session) {
      throw new Error(`Recording session #${recordingId} not found.`);
    }

    const segments = SegmentRepo.getByRecordingId(recordingId);
    if (segments.length === 0) {
      throw new Error(`Cannot export draft: Recording #${recordingId} has no transcript segments.`);
    }

    const flags = FlagRepo.getByRecordingId(recordingId);
    const corrections = CorrectionRepo.getByRecordingId(recordingId);
    const unresolvedFlags = flags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');
    const metrics = EvaluationService.evaluateSession(segments, corrections, 180, session.filename);
    const roleMappings = RoleRepo.getByRecordingId(recordingId);
    const participants = ParticipantRepo.getByRecordingId(recordingId);

    const wonderSummary = await generateWonderSummary(segments);

    const now = new Date();
    const dateFormatted = now.toISOString().slice(0, 10);
    const timestampStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const safeStem = session.filename
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80) || 'proceeding';
    const filename = `HakiScribe_Draft_${safeStem}_${timestampStr}.docx`;
    const targetPath = this.getExportFilePath(filename);

    const doc = buildServerExportDocument({
      session,
      segments,
      corrections,
      unresolvedFlags,
      roleMappings,
      participants,
      metrics,
      reviewer: cleanReviewer,
      dateFormatted,
      summaryEn: wonderSummary.summaryEn,
      summarySw: wonderSummary.summarySw,
    });

    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(targetPath, buffer);

    const exportDoc = ExportRepo.create({
      recording_id: recordingId,
      docx_filename: filename,
      generated_by: cleanReviewer,
      summary_en: wonderSummary.summaryEn,
      summary_sw: wonderSummary.summarySw,
      metrics,
      created_at: new Date().toISOString(),
    });

    AuditRepo.logEvent({
      recording_id: recordingId,
      actor: cleanReviewer,
      action: 'DRAFT_EXPORTED',
      details: `Generated watermarked draft document ${filename}`,
      timestamp: new Date().toISOString(),
    });

    return { exportDoc, filePath: targetPath };
  }

  public static getExportFilePath(filename: string): string {
    const safeName = path.basename(String(filename || '').replace(/[\x00-\x1F\x7F]/g, '')) || 'export.docx';
    const resolved = path.resolve(this.exportDir, safeName);
    if (resolved !== this.exportDir && !resolved.startsWith(this.exportDir + path.sep)) {
      throw new Error('Invalid export file path.');
    }
    return resolved;
  }
}
