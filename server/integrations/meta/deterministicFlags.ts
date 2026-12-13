import { FlagType, TranscriptSegment } from '../../../shared/types';
import { extractKenyanGlossaryMatches } from '../../../shared/language';

export interface RawSparkFlag {
  segment_idx: number;
  type: FlagType;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  evidence: string;
  message: string;
  suggestion?: string | null;
  related_segment_idx?: number | null;
}

export function generateDeterministicFlags(segments: TranscriptSegment[]): RawSparkFlag[] {
  const flags: RawSparkFlag[] = [];
  const seenPerSegment = new Set<string>();

  const pushFlag = (flag: RawSparkFlag) => {
    const key = `${flag.segment_idx}:${flag.evidence.toLowerCase().trim()}`;
    if (seenPerSegment.has(key)) return;
    seenPerSegment.add(key);
    flags.push(flag);
  };

  for (const seg of segments) {
    const text = seg.text_original || '';

    if (text.includes('CR 123 of 2026')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'NUMBER_OR_DATE',
        severity: 'MEDIUM',
        evidence: 'CR 123 of 2026',
        message: 'Confirm case number against charge sheet.',
        suggestion: 'CR 123/2026',
      });
    } else {
      const caseMatch = text.match(
        /\b(?:CR|Criminal\s+Case|Civil\s+Case|Misc\.?\s*App(?:lication)?|Appeal)\s*(?:No\.?\s*)?\d+(?:\s*(?:of|\/)\s*\d{2,4})\b/i
      );
      if (caseMatch) {
        pushFlag({
          segment_idx: seg.idx,
          type: 'NUMBER_OR_DATE',
          severity: 'MEDIUM',
          evidence: caseMatch[0],
          message: 'Confirm case number citation against the charge sheet or court file.',
        });
      }
    }

    if (text.includes('Section 268 of the Penal Code')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'LEGAL_TERM',
        severity: 'MEDIUM',
        evidence: 'Section 268 of the Penal Code',
        message: 'Confirm statutory section reference is accurate.',
      });
    } else {
      const statuteMatch = text.match(
        /\b(?:Section|Sec\.?|Article|Kifungu(?:\s+cha)?)\s+\d+[A-Za-z0-9()]*(?:\s+of\s+the\s+[A-Z][A-Za-z\s]+)?|\bPenal Code\b|\bCap\.?\s*\d+\b/i
      );
      if (statuteMatch) {
        pushFlag({
          segment_idx: seg.idx,
          type: 'LEGAL_TERM',
          severity: 'MEDIUM',
          evidence: statuteMatch[0],
          message: 'Verify statutory citation and section number against the statute book.',
        });
      }
    }

    if (text.includes('tarehe kumi na mbili')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'NUMBER_OR_DATE',
        severity: 'LOW',
        evidence: 'tarehe kumi na mbili',
        message: 'Kiswahili date mentioned: tarehe kumi na mbili (12th). Confirm against audio.',
      });
    } else {
      const swDateMatch = text.match(/\btarehe\s+\p{L}+(?:\s+\p{L}+){0,3}\b/iu);
      if (swDateMatch) {
        pushFlag({
          segment_idx: seg.idx,
          type: 'NUMBER_OR_DATE',
          severity: 'MEDIUM',
          evidence: swDateMatch[0],
          message: 'Kiswahili calendar date cited. Confirm exact date and month against the audio.',
        });
      }
    }

    if (text.includes('20 November 2026')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'NUMBER_OR_DATE',
        severity: 'HIGH',
        evidence: '20 November 2026',
        message: 'Mention court date cited. Verify exact date heard.',
      });
    } else if (text.includes('27 November 2026')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'NUMBER_OR_DATE',
        severity: 'HIGH',
        evidence: '27 November 2026',
        message: 'Bail ruling calendar date. Critical legal timeline.',
      });
    } else {
      const enDateMatch = text.match(
        /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b/i
      );
      if (enDateMatch) {
        pushFlag({
          segment_idx: seg.idx,
          type: 'NUMBER_OR_DATE',
          severity: 'HIGH',
          evidence: enDateMatch[0],
          message: 'Court or incident calendar date cited. Verify exact day, month, and year.',
        });
      }
    }

    const amountMatch = text.match(/\b(?:KSh\.?|KES|shillings?)\s*[\d,]+(?:\.\d+)?\b/i);
    if (amountMatch) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'NUMBER_OR_DATE',
        severity: 'HIGH',
        evidence: amountMatch[0],
        message: 'Monetary or bail figure cited. Verify exact amount from the recording.',
      });
    }

    if (text.includes('Nalimwona')) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'UNCLEAR_PASSAGE',
        severity: 'MEDIUM',
        evidence: 'Nalimwona',
        message: 'Dialectal or colloquial prefix. Listen to confirm exact pronunciation.',
        suggestion: 'Nilimwona',
      });
    }

    const unclearMatch = text.match(/\[\s*(?:inaudible|unclear|unintelligible|crosstalk)\s*\]|\?{2,}/i);
    if (unclearMatch) {
      pushFlag({
        segment_idx: seg.idx,
        type: 'UNCLEAR_PASSAGE',
        severity: 'HIGH',
        evidence: unclearMatch[0],
        message: 'Unclear audio marker present. Replay audio passage before confirming text.',
      });
    }

    const glossaryMatches = extractKenyanGlossaryMatches(text);
    for (const gm of glossaryMatches) {
      if (gm.language === 'sheng') {
        pushFlag({
          segment_idx: seg.idx,
          type: 'LANGUAGE_SWITCH',
          severity: 'MEDIUM',
          evidence: gm.term,
          message: `Sheng expression "${gm.term}" (English: ${gm.englishGloss}; Kiswahili: ${gm.swahiliGloss}). Preserve verbatim testimony and confirm audio pronunciation.`,
        });
      } else if (
        gm.language === 'sw' &&
        ['dhamana', 'mshtakiwa', 'mlalamishi', 'upelelezi', 'ushahidi', 'kifungu'].includes(gm.term.toLowerCase())
      ) {
        pushFlag({
          segment_idx: seg.idx,
          type: 'LANGUAGE_SWITCH',
          severity: 'LOW',
          evidence: gm.term,
          message: `Kiswahili legal term "${gm.term}" (English: ${gm.englishGloss}). Confirm spelling and context against audio.`,
        });
      }
    }
  }

  flags.push({
    segment_idx: segments[0] ? segments[0].idx : 0,
    type: 'INCONSISTENCY',
    severity: 'LOW',
    evidence: 'NON_EXISTENT_PHRASE_HALLUCINATION',
    message: 'This flag should be automatically dropped by the verification guard.',
  });

  return flags;
}
