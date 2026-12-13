import {
  AlignmentType,
  Document,
  Footer,
  Header,
  Packer,
  Paragraph,
  Table,
  TextRun,
  WidthType,
} from 'docx';
import { Correction, Flag, Recording, Segment } from '../types';
import { calculateMetrics } from './evaluation';
import {
  buildClientCorrectionRows,
  buildClientMetricLines,
  buildClientTranscriptRows,
  buildClientUnresolvedRows,
} from './docxClientBuilders';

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

  const header = new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: 'DRAFT - NOT A CERTIFIED RECORD', bold: true, color: 'B91C1C', size: 20 }),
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

  const transcriptRows = buildClientTranscriptRows(segments, resolveSpeaker);
  const correctionRows = buildClientCorrectionRows(segments, corrections);
  const unresolvedRows = buildClientUnresolvedRows(unresolvedFlags);
  const metricLines = buildClientMetricLines(metrics);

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
          new Paragraph({ children: [new TextRun({ text: '1. VERBATIM TRANSCRIPT', bold: true, size: 24, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: transcriptRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: '2. HUMAN CORRECTIONS AUDIT LOG', bold: true, size: 24, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: correctionRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: '3. UNRESOLVED REVIEW ITEMS', bold: true, size: 24, color: '0B3D2C' })] }),
          new Table({ width: { size: 9600, type: WidthType.DXA }, rows: unresolvedRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: 'APPENDIX D - PLAIN-LANGUAGE SUMMARY', bold: true, size: 24, color: '0B3D2C' })] }),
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
          new Paragraph({ children: [new TextRun({ text: 'APPENDIX E - ACCURACY & AUDIT METRICS', bold: true, size: 24, color: '0B3D2C' })] }),
          new Paragraph({ children: [new TextRun({ text: metricLines.join('\n'), size: 18 })] }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return { blob, filename };
}
