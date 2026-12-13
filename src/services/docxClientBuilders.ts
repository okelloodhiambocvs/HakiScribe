import {
  BorderStyle,
  Paragraph,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { Correction, Flag, Segment } from '../types';
import { calculateMetrics } from './evaluation';

export const DOCX_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  left: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  right: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
};

export function buildClientTranscriptRows(
  segments: Segment[],
  resolveSpeaker?: (segment: Segment) => string
): TableRow[] {
  return [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: 1800, type: WidthType.DXA },
          borders: DOCX_BORDER,
          children: [new Paragraph({ children: [new TextRun({ text: 'Time', bold: true })] })],
        }),
        new TableCell({
          width: { size: 2400, type: WidthType.DXA },
          borders: DOCX_BORDER,
          children: [new Paragraph({ children: [new TextRun({ text: 'Speaker / Role', bold: true })] })],
        }),
        new TableCell({
          width: { size: 5400, type: WidthType.DXA },
          borders: DOCX_BORDER,
          children: [new Paragraph({ children: [new TextRun({ text: 'Verbatim Transcript Text', bold: true })] })],
        }),
      ],
    }),
    ...segments.map((s) => {
      const isEdited = s.text_current !== s.text_original;
      const speakerHeading = resolveSpeaker ? resolveSpeaker(s) : s.speaker;
      return new TableRow({
        children: [
          new TableCell({
            width: { size: 1800, type: WidthType.DXA },
            borders: DOCX_BORDER,
            children: [
              new Paragraph({
                children: [new TextRun({ text: `${s.start_sec.toFixed(1)}s - ${s.end_sec.toFixed(1)}s`, size: 18 })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 2400, type: WidthType.DXA },
            borders: DOCX_BORDER,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: speakerHeading, bold: true, color: '0B3D2C', size: 18 }),
                  s.speaker !== s.speaker_label
                    ? new TextRun({ text: ` (${s.speaker_label})`, color: '78716C', size: 16 })
                    : new TextRun({ text: '' }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 5400, type: WidthType.DXA },
            borders: DOCX_BORDER,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: s.text_current, size: 20 }),
                  isEdited
                    ? new TextRun({ text: ' [Reviewed/Edited]', italics: true, color: 'B45309', size: 16 })
                    : new TextRun({ text: '' }),
                ],
              }),
            ],
          }),
        ],
      });
    }),
  ];
}

export function buildClientCorrectionRows(
  segments: Segment[],
  corrections: Correction[]
): TableRow[] {
  return [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Timestamp', bold: true })] })] }),
        new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Reviewer', bold: true })] })] }),
        new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Segment', bold: true })] })] }),
        new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Initial Transcript', bold: true })] })] }),
        new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Corrected Text', bold: true })] })] }),
      ],
    }),
    ...(corrections.length > 0
      ? corrections.map((c) => {
          const seg = segments.find((s) => s.id === c.segment_id);
          return new TableRow({
            children: [
              new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: c.created_at.slice(0, 19).replace('T', ' '), size: 16 })] })] }),
              new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: c.reviewer_name, size: 16 })] })] }),
              new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: `Seg #${seg ? seg.idx : c.segment_id}`, size: 16 })] })] }),
              new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: c.before_text, size: 16, color: '7C2D12' })] })] }),
              new TableCell({ width: { size: 2300, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: `${c.after_text} (Reason: ${c.reason})`, size: 16, color: '0B3D2C' })] })] }),
            ],
          });
        })
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 5,
                borders: DOCX_BORDER,
                children: [new Paragraph({ children: [new TextRun({ text: 'No amendments recorded. All segments reflect the initial verbatim transcript.', italics: true })] })],
              }),
            ],
          }),
        ]),
  ];
}

export function buildClientUnresolvedRows(unresolvedFlags: Flag[]): TableRow[] {
  return [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Seg #', bold: true })] })] }),
        new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Type', bold: true })] })] }),
        new TableCell({ width: { size: 1400, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Severity', bold: true })] })] }),
        new TableCell({ width: { size: 5000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: 'Quote & Note', bold: true })] })] }),
      ],
    }),
    ...(unresolvedFlags.length > 0
      ? unresolvedFlags.map((f) => new TableRow({
          children: [
            new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: `Seg ${f.segment_idx}`, size: 16 })] })] }),
            new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: f.flag_type, size: 16, bold: true })] })] }),
            new TableCell({ width: { size: 1400, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: f.severity, size: 16, color: f.severity === 'HIGH' ? 'B91C1C' : 'B45309' })] })] }),
            new TableCell({ width: { size: 5000, type: WidthType.DXA }, borders: DOCX_BORDER, children: [new Paragraph({ children: [new TextRun({ text: `"${f.evidence}": ${f.message}`, size: 16 })] })] }),
          ],
        }))
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 4,
                borders: DOCX_BORDER,
                children: [new Paragraph({ children: [new TextRun({ text: 'All flagged items have been reviewed and resolved.', italics: true })] })],
              }),
            ],
          }),
        ]),
  ];
}

export function buildClientMetricLines(metrics: ReturnType<typeof calculateMetrics>): string[] {
  const lines = [
    `- Transcript Revisions: WER=${metrics.ai_vs_reviewed.values.wer ?? 0}, CER=${metrics.ai_vs_reviewed.values.cer ?? 0}, Changed=${metrics.ai_vs_reviewed.values.changed_pct ?? 0}% (n=${metrics.ai_vs_reviewed.sample_size})`,
  ];
  if (metrics.reference.values.wer !== undefined) {
    lines.push(
      `- Reference Accuracy: WER=${metrics.reference.values.wer}, CER=${metrics.reference.values.cer ?? 0} (n=${metrics.reference.sample_size})`
    );
  }
  const boundaryStr =
    metrics.speaker.values.boundary_error_ms !== undefined
      ? `, Boundary Error=${metrics.speaker.values.boundary_error_ms}ms`
      : '';
  lines.push(`- Speaker Attribution: Attribution=${metrics.speaker.values.attribution_pct ?? 0}%${boundaryStr}`);
  lines.push(`- Traceability Completeness: ${metrics.traceability.values.completeness_pct ?? 100}% of corrections fully audited`);
  lines.push(`- Active Review Time: ${metrics.review_time.values.elapsed_seconds ?? 0}s`);
  return lines;
}
