import fs from 'fs';
import path from 'path';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  Header,
  Footer,
} from 'docx';
import { ExportDocument } from '../../shared/types';
import { resolveSegmentSpeaker } from '../../shared/participants';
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

export class ExportService {
  private static exportDir = path.resolve(process.env.STORAGE_DIR || process.cwd(), process.env.STORAGE_DIR ? 'exports' : 'storage/exports');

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

    if (!reviewer || !reviewer.trim()) {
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

    // Generate plain-language summary for Appendix D
    const wonderSummary = await generateWonderSummary(segments);

    const now = new Date();
    const dateFormatted = now.toISOString().slice(0, 10);
    const timestampStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const filename = `HakiScribe_Draft_${session.filename.replace(/\.[^/.]+$/, '')}_${timestampStr}.docx`;
    const targetPath = path.join(this.exportDir, filename);

    const isDemoSession = session.filename === 'case-cr-123-2026.wav';

    const borderNone = {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
    };

    const metricLines = [
      `- Transcript Revisions: WER=${metrics.ai_vs_reviewed.values.wer ?? 0}, CER=${metrics.ai_vs_reviewed.values.cer ?? 0}, Changed=${metrics.ai_vs_reviewed.values.changed_pct ?? 0}% (n=${metrics.ai_vs_reviewed.sample_size})`,
    ];
    if (metrics.reference.values.wer !== undefined) {
      metricLines.push(
        `- Reference Accuracy: WER=${metrics.reference.values.wer}, CER=${metrics.reference.values.cer ?? 0} (n=${metrics.reference.sample_size})`
      );
    }
    const boundaryStr =
      metrics.speaker.values.boundary_error_ms !== undefined
        ? `, Boundary Error=${metrics.speaker.values.boundary_error_ms}ms`
        : '';
    metricLines.push(
      `- Speaker Attribution: Attribution=${metrics.speaker.values.attribution_pct ?? 0}%${boundaryStr}`
    );
    metricLines.push(
      `- Traceability Completeness: ${metrics.traceability.values.completeness_pct ?? 100}% of corrections fully audited`
    );
    metricLines.push(
      `- Active Review Time: ${metrics.review_time.values.elapsed_seconds ?? 0}s`
    );

    const correctionRows = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Timestamp', bold: true })] })] }),
          new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Reviewer', bold: true })] })] }),
          new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Segment', bold: true })] })] }),
          new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Initial Transcript', bold: true })] })] }),
          new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Corrected Text', bold: true })] })] }),
        ],
      }),
      ...(corrections.length > 0
        ? corrections.map((c) => {
            const seg = segments.find((s) => s.id === c.segment_id);
            return new TableRow({
              children: [
                new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: c.created_at.slice(0, 19).replace('T', ' '), size: 16 })] })] }),
                new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: c.reviewer_name, size: 16 })] })] }),
                new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `Seg #${seg ? seg.idx : c.segment_id}`, size: 16 })] })] }),
                new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: c.before_text, size: 16, color: '7C2D12' })] })] }),
                new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `${c.after_text} (Reason: ${c.reason})`, size: 16, color: '0B3D2C' })] })] }),
              ],
            });
          })
        : [
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: 5,
                  borders: borderNone,
                  children: [new Paragraph({ children: [new TextRun({ text: 'No amendments recorded. All segments reflect the initial verbatim transcript.', italics: true })] })],
                }),
              ],
            }),
          ]),
    ];

    const unresolvedRows = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Seg #', bold: true })] })] }),
          new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Type', bold: true })] })] }),
          new TableCell({ width: { size: 1400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Severity', bold: true })] })] }),
          new TableCell({ width: { size: 5000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Quote & Note', bold: true })] })] }),
        ],
      }),
      ...(unresolvedFlags.length > 0
        ? unresolvedFlags.map((f) => {
            const seg = segments.find((s) => s.id === f.segment_id);
            return new TableRow({
              children: [
                new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `Seg ${seg ? seg.idx : f.segment_id}`, size: 16 })] })] }),
                new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: f.flag_type, size: 16, bold: true })] })] }),
                new TableCell({ width: { size: 1400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: f.severity, size: 16, color: f.severity === 'HIGH' ? 'B91C1C' : 'B45309' })] })] }),
                new TableCell({ width: { size: 5000, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `"${f.evidence}": ${f.message}`, size: 16 })] })] }),
              ],
            });
          })
        : [
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: 4,
                  borders: borderNone,
                  children: [new Paragraph({ children: [new TextRun({ text: 'All flagged items have been reviewed and resolved.', italics: true })] })],
                }),
              ],
            }),
          ]),
    ];

    const doc = new Document({
      sections: [
        {
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: 'DRAFT - NOT A CERTIFIED RECORD',
                      bold: true,
                      color: 'B91C1C',
                      size: 20,
                    }),
                  ],
                }),
              ],
            }),
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: 'Draft proceeding transcript prepared for review by authorised court staff. Not a certified record.',
                      italics: true,
                      color: '57534E',
                      size: 16,
                    }),
                  ],
                }),
              ],
            }),
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'HAKISCRIBE PROCEEDING TRANSCRIPT (DRAFT)',
                  bold: true,
                  size: 30,
                  color: '0B3D2C',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'REPUBLIC OF KENYA - COURT PROCEEDING DRAFT RECORD',
                  size: 18,
                  color: 'C9A86A',
                  bold: true,
                }),
              ],
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: 'Recording File: ', bold: true }),
                new TextRun({ text: `${session.filename} ` }),
                new TextRun({ text: `(SHA256: ${session.sha256.slice(0, 16)}...)`, color: '78716C' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: 'Reviewer Name: ', bold: true }),
                new TextRun({ text: `${reviewer}    ` }),
                new TextRun({ text: 'Export Date: ', bold: true }),
                new TextRun({ text: dateFormatted }),
              ],
            }),
            new Paragraph({
              children: isDemoSession
                ? [
                    new TextRun({
                      text: 'Synthetic Demo Notice: Fictional demonstration proceedings for training and evaluation. Not an official court record.',
                      italics: true,
                      color: '7C2D12',
                      size: 18,
                    }),
                  ]
                : [
                    new TextRun({ text: 'Capture Source: ', bold: true }),
                    new TextRun({ text: `${session.capture_source === 'live' ? 'Live Microphone' : 'Uploaded Recording'}    ` }),
                    new TextRun({ text: 'Duration: ', bold: true }),
                    new TextRun({ text: `${session.duration_sec.toFixed(1)}s    ` }),
                    new TextRun({ text: 'Recording Date: ', bold: true }),
                    new TextRun({ text: session.created_at.slice(0, 10) }),
                  ],
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: '1. VERBATIM TRANSCRIPT', bold: true, size: 22, color: '0B3D2C' }),
              ],
            }),
            new Table({
              width: { size: 9600, type: WidthType.DXA },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Time', bold: true })] })] }),
                    new TableCell({ width: { size: 2400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Speaker / Role', bold: true })] })] }),
                    new TableCell({ width: { size: 5400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: 'Verbatim Transcript Text', bold: true })] })] }),
                  ],
                }),
                ...segments.map((s) => {
                  const isEdited = s.text_current !== s.text_original;
                  const speakerHeading = resolveSegmentSpeaker(s.speaker_label, roleMappings, participants).heading;
                  return new TableRow({
                    children: [
                      new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `${s.start_sec.toFixed(1)}s - ${s.end_sec.toFixed(1)}s`, size: 18 })] })] }),
                      new TableCell({ width: { size: 2400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: speakerHeading, bold: true, color: '0B3D2C', size: 18 })] })] }),
                      new TableCell({ width: { size: 5400, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: s.text_current, size: 18 }), isEdited ? new TextRun({ text: ' [Reviewed/Edited]', italics: true, color: 'B45309', size: 16 }) : new TextRun({ text: '' })] })] }),
                    ],
                  });
                }),
              ],
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: '2. HUMAN CORRECTIONS AUDIT LOG', bold: true, size: 22, color: '0B3D2C' }),
              ],
            }),
            new Table({
              width: { size: 9600, type: WidthType.DXA },
              rows: correctionRows,
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: '3. UNRESOLVED REVIEW ITEMS', bold: true, size: 22, color: '0B3D2C' }),
              ],
            }),
            new Table({
              width: { size: 9600, type: WidthType.DXA },
              rows: unresolvedRows,
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: 'APPENDIX D - PLAIN-LANGUAGE SUMMARY', bold: true, size: 22, color: '0B3D2C' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: 'English Orientation (Plain-language orientation summary only; not legal advice and not an official court record.):\n', bold: true }),
                new TextRun({ text: wonderSummary.summaryEn }),
              ],
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: 'Uelewa kwa Kiswahili (Muhtasari wa uelewa tu; hii si ushauri wa kisheria wala rekodi rasmi ya mahakama.):\n', bold: true }),
                new TextRun({ text: wonderSummary.summarySw }),
              ],
            }),
            new Paragraph({ text: '' }),
            new Paragraph({
              children: [
                new TextRun({ text: 'APPENDIX E - ACCURACY & AUDIT METRICS', bold: true, size: 22, color: '0B3D2C' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: metricLines.join('\n'),
                  size: 18,
                }),
              ],
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(targetPath, buffer);

    const exportDoc = ExportRepo.create({
      recording_id: recordingId,
      docx_filename: filename,
      generated_by: reviewer.trim(),
      summary_en: wonderSummary.summaryEn,
      summary_sw: wonderSummary.summarySw,
      metrics,
      created_at: new Date().toISOString(),
    });

    AuditRepo.logEvent({
      recording_id: recordingId,
      actor: reviewer.trim(),
      action: 'DRAFT_EXPORTED',
      details: `Generated watermarked draft document ${filename}`,
      timestamp: new Date().toISOString(),
    });

    return { exportDoc, filePath: targetPath };
  }

  public static getExportFilePath(filename: string): string {
    return path.join(this.exportDir, path.basename(filename));
  }
}
