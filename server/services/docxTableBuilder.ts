import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  CourtParticipant,
  EvaluationMetrics,
  RecordingSession,
  ReviewFlag,
  SpeakerRoleMapping,
  TranscriptCorrection,
  TranscriptSegment,
} from '../../shared/types';
import { resolveSegmentSpeaker } from '../../shared/participants';

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  left: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  right: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
};

function cell(text: string, width: number, opts?: { bold?: boolean; italics?: boolean; size?: number; color?: string; columnSpan?: number }) {
  return new TableCell({
    ...(opts?.columnSpan ? { columnSpan: opts.columnSpan } : { width: { size: width, type: WidthType.DXA } }),
    borders: TABLE_BORDERS,
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: opts?.bold,
            italics: opts?.italics,
            size: opts?.size,
            color: opts?.color,
          }),
        ],
      }),
    ],
  });
}

export function buildMetricLines(metrics: EvaluationMetrics): string[] {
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

export function buildServerExportDocument(params: {
  session: RecordingSession;
  segments: TranscriptSegment[];
  corrections: TranscriptCorrection[];
  unresolvedFlags: ReviewFlag[];
  roleMappings: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  metrics: EvaluationMetrics;
  reviewer: string;
  dateFormatted: string;
  summaryEn: string;
  summarySw: string;
}): Document {
  const {
    session,
    segments,
    corrections,
    unresolvedFlags,
    roleMappings,
    participants,
    metrics,
    reviewer,
    dateFormatted,
    summaryEn,
    summarySw,
  } = params;

  const isDemoSession = session.filename === 'case-cr-123-2026.wav';

  const transcriptRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('Time', 1800, { bold: true }),
        cell('Speaker / Role', 2400, { bold: true }),
        cell('Verbatim Transcript Text', 5400, { bold: true }),
      ],
    }),
    ...segments.map((s) => {
      const isEdited = s.text_current !== s.text_original;
      const speakerHeading = resolveSegmentSpeaker(s.speaker_label, roleMappings, participants).heading;
      return new TableRow({
        children: [
          cell(`${s.start_sec.toFixed(1)}s - ${s.end_sec.toFixed(1)}s`, 1800, { size: 18 }),
          cell(speakerHeading, 2400, { bold: true, color: '0B3D2C', size: 18 }),
          new TableCell({
            width: { size: 5400, type: WidthType.DXA },
            borders: TABLE_BORDERS,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: s.text_current, size: 18 }),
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

  const correctionRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('Timestamp', 2000, { bold: true }),
        cell('Reviewer', 1800, { bold: true }),
        cell('Segment', 1200, { bold: true }),
        cell('Initial Transcript', 2300, { bold: true }),
        cell('Corrected Text', 2300, { bold: true }),
      ],
    }),
    ...(corrections.length > 0
      ? corrections.map((c) => {
          const seg = segments.find((s) => s.id === c.segment_id);
          return new TableRow({
            children: [
              cell(c.created_at.slice(0, 19).replace('T', ' '), 2000, { size: 16 }),
              cell(c.reviewer_name, 1800, { size: 16 }),
              cell(`Seg #${seg ? seg.idx : c.segment_id}`, 1200, { size: 16 }),
              cell(c.before_text, 2300, { size: 16, color: '7C2D12' }),
              cell(`${c.after_text} (Reason: ${c.reason})`, 2300, { size: 16, color: '0B3D2C' }),
            ],
          });
        })
      : [
          new TableRow({
            children: [
              cell('No amendments recorded. All segments reflect the initial verbatim transcript.', 9600, {
                italics: true,
                columnSpan: 5,
              }),
            ],
          }),
        ]),
  ];

  const unresolvedRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('Seg #', 1200, { bold: true }),
        cell('Type', 2000, { bold: true }),
        cell('Severity', 1400, { bold: true }),
        cell('Quote & Note', 5000, { bold: true }),
      ],
    }),
    ...(unresolvedFlags.length > 0
      ? unresolvedFlags.map((f) => {
          const seg = segments.find((s) => s.id === f.segment_id);
          return new TableRow({
            children: [
              cell(`Seg ${seg ? seg.idx : f.segment_id}`, 1200, { size: 16 }),
              cell(f.flag_type, 2000, { size: 16, bold: true }),
              cell(f.severity, 1400, { size: 16, color: f.severity === 'HIGH' ? 'B91C1C' : 'B45309' }),
              cell(`"${f.evidence}": ${f.message}`, 5000, { size: 16 }),
            ],
          });
        })
      : [
          new TableRow({
            children: [
              cell('All flagged items have been reviewed and resolved.', 9600, { italics: true, columnSpan: 4 }),
            ],
          }),
        ]),
  ];

  const metricLines = buildMetricLines(metrics);

  return new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: 'DRAFT - NOT A CERTIFIED RECORD', bold: true, color: 'B91C1C', size: 20 })],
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
            children: [new TextRun({ text: 'HAKISCRIBE PROCEEDING TRANSCRIPT (DRAFT)', bold: true, size: 30, color: '0B3D2C' })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'REPUBLIC OF KENYA - COURT PROCEEDING DRAFT RECORD', size: 18, color: 'C9A86A', bold: true })],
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
          new Paragraph({ children: [new TextRun({ text: '1. VERBATIM TRANSCRIPT', bold: true, size: 22, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: transcriptRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: '2. HUMAN CORRECTIONS AUDIT LOG', bold: true, size: 22, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: correctionRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: '3. UNRESOLVED REVIEW ITEMS', bold: true, size: 22, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: unresolvedRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: 'APPENDIX D - PLAIN-LANGUAGE SUMMARY', bold: true, size: 22, color: '0B3D2C' })] }),
          new Paragraph({
            children: [
              new TextRun({ text: 'English Orientation (Plain-language orientation summary only; not legal advice and not an official court record.):\n', bold: true }),
              new TextRun({ text: summaryEn }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Uelewa kwa Kiswahili (Muhtasari wa uelewa tu; hii si ushauri wa kisheria wala rekodi rasmi ya mahakama.):\n', bold: true }),
              new TextRun({ text: summarySw }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: 'APPENDIX E - ACCURACY & AUDIT METRICS', bold: true, size: 22, color: '0B3D2C' })] }),
          new Paragraph({ children: [new TextRun({ text: metricLines.join('\n'), size: 18 })] }),
        ],
      },
    ],
  });
}
