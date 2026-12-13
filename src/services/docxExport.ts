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
import { Correction, Flag, Recording, Segment } from '../types';
import { calculateMetrics } from './evaluation';

export async function generateDocxBlob({
  recording,
  segments,
  flags,
  corrections,
  reviewer,
  resolveSpeaker,
  summaryEn,
  summarySw,
}: {
  recording: Recording;
  segments: Segment[];
  flags: Flag[];
  corrections: Correction[];
  reviewer: string;
  resolveSpeaker?: (segment: Segment) => string;
  summaryEn?: string;
  summarySw?: string;
}): Promise<{ blob: Blob; filename: string }> {
  const unresolvedFlags = flags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');
  const metrics = calculateMetrics(segments, corrections, flags, 180, recording.filename);
  const now = new Date();
  const dateFormatted = now.toISOString().slice(0, 10);
  const timestampStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const filename = `HakiScribe_Draft_${recording.filename.replace(/\.[^/.]+$/, '')}_${timestampStr}.docx`;
  const isDemoSession = recording.filename === 'case-cr-123-2026.wav';

  const borderNone = {
    top: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
    left: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
    right: { style: BorderStyle.SINGLE, size: 1, color: 'D0D7DE' },
  };

  // Header & Footer
  const header = new Header({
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
  });

  const footer = new Footer({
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
  });

  // Transcript table rows
  const transcriptRows = [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: 1800, type: WidthType.DXA },
          borders: borderNone,
          children: [new Paragraph({ children: [new TextRun({ text: 'Time', bold: true })] })],
        }),
        new TableCell({
          width: { size: 2400, type: WidthType.DXA },
          borders: borderNone,
          children: [new Paragraph({ children: [new TextRun({ text: 'Speaker / Role', bold: true })] })],
        }),
        new TableCell({
          width: { size: 5400, type: WidthType.DXA },
          borders: borderNone,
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
            borders: borderNone,
            children: [
              new Paragraph({
                children: [new TextRun({ text: `${s.start_sec.toFixed(1)}s - ${s.end_sec.toFixed(1)}s`, size: 18 })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 2400, type: WidthType.DXA },
            borders: borderNone,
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
            borders: borderNone,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: s.text_current, size: 20 }),
                  isEdited ? new TextRun({ text: ' [Reviewed/Edited]', italics: true, color: 'B45309', size: 16 }) : new TextRun({ text: '' }),
                ],
              }),
            ],
          }),
        ],
      });
    }),
  ];

  // Corrections table rows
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

  // Unresolved Flags rows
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
          return new TableRow({
            children: [
              new TableCell({ width: { size: 1200, type: WidthType.DXA }, borders: borderNone, children: [new Paragraph({ children: [new TextRun({ text: `Seg ${f.segment_idx}`, size: 16 })] })] }),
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

  const doc = new Document({
    sections: [
      {
        headers: { default: header },
        footers: { default: footer },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'HAKISCRIBE PROCEEDING TRANSCRIPT (DRAFT)',
                bold: true,
                size: 32,
                color: '0B3D2C',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'REPUBLIC OF KENYA - COURT PROCEEDING DRAFT RECORD',
                size: 20,
                color: 'C9A86A',
                bold: true,
              }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Recording File: ', bold: true }),
              new TextRun({ text: `${recording.filename} ` }),
              new TextRun({ text: `(SHA256: ${recording.sha256.slice(0, 16)}...)`, color: '78716C' }),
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
                  new TextRun({ text: `${recording.capture_source === 'live' ? 'Live Microphone' : 'Uploaded Recording'}    ` }),
                  new TextRun({ text: 'Duration: ', bold: true }),
                  new TextRun({ text: `${recording.duration_sec.toFixed(1)}s    ` }),
                  new TextRun({ text: 'Recording Date: ', bold: true }),
                  new TextRun({ text: recording.created_at.slice(0, 10) }),
                ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: '1. VERBATIM TRANSCRIPT', bold: true, size: 24, color: '0B3D2C' }),
            ],
          }),
          new Table({
            width: { size: 9600, type: WidthType.DXA },
            rows: transcriptRows,
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: '2. HUMAN CORRECTIONS AUDIT LOG', bold: true, size: 24, color: '0B3D2C' }),
            ],
          }),
          new Table({
            width: { size: 9600, type: WidthType.DXA },
            rows: correctionRows,
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: '3. UNRESOLVED REVIEW ITEMS', bold: true, size: 24, color: '0B3D2C' }),
            ],
          }),
          new Table({
            width: { size: 9600, type: WidthType.DXA },
            rows: unresolvedRows,
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: 'APPENDIX D - PLAIN-LANGUAGE SUMMARY', bold: true, size: 24, color: '0B3D2C' }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'English Orientation (Plain-language orientation summary only; not legal advice and not an official court record.):',
                bold: true,
                size: 20,
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: summaryEn || `Draft transcript prepared for ${recording.filename} (${segments.length} turns recorded).`,
                size: 20,
              }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Uelewa kwa Kiswahili (Muhtasari wa uelewa tu; hii si ushauri wa kisheria wala rekodi rasmi ya mahakama.):',
                bold: true,
                size: 20,
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: summarySw || `Rasimu ya nakala imeandaliwa kwa faili ${recording.filename} (zamu ${segments.length} zimerekodiwa).`,
                size: 20,
              }),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [
              new TextRun({ text: 'APPENDIX E - ACCURACY & AUDIT METRICS', bold: true, size: 24, color: '0B3D2C' }),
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

  const blob = await Packer.toBlob(doc);
  return { blob, filename };
}
