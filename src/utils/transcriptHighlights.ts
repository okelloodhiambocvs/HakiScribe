import { Flag, Segment } from '../types';
import { LOW_CONFIDENCE_THRESHOLD } from '../../shared/reviewState';
import { extractKenyanGlossaryMatches } from '../../shared/language';

export type HighlightKind = 'normal' | 'low_confidence' | 'sheng' | 'kiswahili';

export interface TranscriptTokenSpan {
  text: string;
  kind: HighlightKind;
  title?: string;
}

export interface SegmentWarningBadge {
  id:
    | 'low_confidence'
    | 'unclear_marker'
    | 'sheng_code_switch'
    | 'kiswahili_mix'
    | 'open_flags'
    | 'speaker_unverified';
  label: string;
  shortLabel: string;
  tone: 'danger' | 'warning' | 'info';
}

const UNCLEAR_PHRASE_PATTERNS: RegExp[] = [
  /\[(inaudible|unclear|unintelligible|crosstalk|overlap)\]/gi,
  /\?\?+/g,
  /\bnalimwona\b/gi,
];

const SHENG_PATTERNS: Array<{ regex: RegExp; gloss: string }> = [
  { regex: /\bkwa\s+ground\b/gi, gloss: 'Sheng: at the scene / in reality on site' },
  { regex: /\bmakarao\b/gi, gloss: 'Sheng: police officers' },
  { regex: /\bkarao\b/gi, gloss: 'Sheng: police officer' },
  { regex: /\bmboka\b/gi, gloss: 'Sheng: work / hustle' },
  { regex: /\bwera\b/gi, gloss: 'Sheng: work / job' },
  { regex: /\b(ganji|chapaa|doh)\b/gi, gloss: 'Sheng: money / cash' },
  { regex: /\bsoo\b/gi, gloss: 'Sheng: KES 100' },
  { regex: /\brwabe\b/gi, gloss: 'Sheng: KES 200' },
  { regex: /\bngiri\b/gi, gloss: 'Sheng: KES 1,000' },
  { regex: /\bmtaa\b/gi, gloss: 'Sheng: neighbourhood' },
  { regex: /\bkeja\b/gi, gloss: 'Sheng: house / room' },
  { regex: /\b(ndai|dinga)\b/gi, gloss: 'Sheng: motor vehicle / car' },
  { regex: /\bnduthi\b/gi, gloss: 'Sheng: motorcycle / boda-boda' },
  { regex: /\b(noma|ngori)\b/gi, gloss: 'Sheng: trouble / serious issue' },
  { regex: /\brada\b/gi, gloss: 'Sheng: alert / situational awareness' },
  { regex: /\bcheki\b/gi, gloss: 'Sheng: look / check' },
  { regex: /\bmbogi\b/gi, gloss: 'Sheng: group / crowd' },
  { regex: /\b(wasee|msee)\b/gi, gloss: 'Sheng: person / people' },
  { regex: /\bbeshte\b/gi, gloss: 'Sheng: friend / associate' },
  { regex: /\bbuda\b/gi, gloss: 'Sheng: older man / mate' },
  { regex: /\bbonga\b/gi, gloss: 'Sheng: speak / talk' },
  { regex: /\bhepa\b/gi, gloss: 'Sheng: flee / evade' },
  { regex: /\bskiza\b/gi, gloss: 'Sheng: listen' },
  { regex: /\b(maze|manze)\b/gi, gloss: 'Sheng: colloquial emphasis' },
  { regex: /\bmzinga\b/gi, gloss: 'Sheng: bottle' },
  { regex: /\bmathree\b/gi, gloss: 'Sheng: matatu minibus' },
  { regex: /\bkibandaski\b/gi, gloss: 'Sheng: roadside food kiosk' },
  { regex: /\balafu\b/gi, gloss: 'Colloquial Sheng/Swahili: then / afterwards' },
  { regex: /\bhivo\b/gi, gloss: 'Colloquial Sheng/Swahili: like that' },
  { regex: /\b(bana|yaani|kwani|toklezea|msoto|kasheshe)\b/gi, gloss: 'Sheng expression' },
];

const KISWAHILI_PATTERNS: Array<{ regex: RegExp; gloss: string }> = [
  { regex: /\bmheshimiwa\b/gi, gloss: 'Kiswahili honorific: Your Honour' },
  { regex: /\bmshtakiwa\b/gi, gloss: 'Kiswahili: the accused person' },
  { regex: /\bmlalamishi\b/gi, gloss: 'Kiswahili: complainant' },
  { regex: /\bdhamana\b/gi, gloss: 'Kiswahili: bail / bond' },
  { regex: /\bupelelezi\b/gi, gloss: 'Kiswahili: investigation' },
  { regex: /\bushahidi\b/gi, gloss: 'Kiswahili: evidence / testimony' },
  { regex: /\bshahidi\b/gi, gloss: 'Kiswahili: witness' },
  { regex: /\bkarani\b/gi, gloss: 'Kiswahili: court clerk' },
  { regex: /\bwakili\b/gi, gloss: 'Kiswahili: advocate / counsel' },
  { regex: /\bmahakama\b/gi, gloss: 'Kiswahili: court' },
  { regex: /\b(kortini|kotini)\b/gi, gloss: 'Kiswahili: in court' },
  { regex: /\bshtaka\b/gi, gloss: 'Kiswahili: charge' },
  { regex: /\bkifungu\b/gi, gloss: 'Kiswahili: statutory section' },
  { regex: /\btarehe\b/gi, gloss: 'Kiswahili: date' },
  { regex: /\bnaomba\b/gi, gloss: 'Kiswahili: I request / apply for' },
  { regex: /\bsi\s+kweli\b/gi, gloss: 'Kiswahili: it is not true' },
  { regex: /\bkelele\b/gi, gloss: 'Kiswahili: noise / shouting' },
  { regex: /\brufaa\b/gi, gloss: 'Kiswahili: appeal' },
];

interface SpanCandidate {
  start: number;
  end: number;
  kind: Exclude<HighlightKind, 'normal'>;
  priority: number;
  title: string;
}

function collectPatternMatches(
  text: string,
  regex: RegExp,
  kind: Exclude<HighlightKind, 'normal'>,
  priority: number,
  title: string,
  out: SpanCandidate[]
) {
  const clone = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = clone.exec(text)) !== null) {
    if (match[0].length === 0) {
      clone.lastIndex += 1;
      continue;
    }
    out.push({
      start: match.index,
      end: match.index + match[0].length,
      kind,
      priority,
      title,
    });
  }
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function tokenizeTranscriptHighlights(
  text: string,
  options?: {
    confidence?: number | null;
    unclearEvidences?: string[];
  }
): TranscriptTokenSpan[] {
  if (!text) return [];

  const candidates: SpanCandidate[] = [];

  for (const pattern of UNCLEAR_PHRASE_PATTERNS) {
    collectPatternMatches(
      text,
      pattern,
      'low_confidence',
      3,
      'Low-confidence or unclear audio passage - verify against recording',
      candidates
    );
  }

  for (const evidence of options?.unclearEvidences || []) {
    const trimmed = evidence.trim();
    if (trimmed.length >= 3) {
      collectPatternMatches(
        text,
        new RegExp(escapeRegExp(trimmed), 'gi'),
        'low_confidence',
        3,
        'Flagged uncertain quote - verify against audio',
        candidates
      );
    }
  }

  for (const entry of SHENG_PATTERNS) {
    collectPatternMatches(text, entry.regex, 'sheng', 2, entry.gloss, candidates);
  }

  for (const entry of KISWAHILI_PATTERNS) {
    collectPatternMatches(text, entry.regex, 'kiswahili', 1, entry.gloss, candidates);
  }

  if (candidates.length === 0) {
    return [
      {
        text,
        kind:
          options?.confidence !== null &&
          options?.confidence !== undefined &&
          options.confidence < LOW_CONFIDENCE_THRESHOLD
            ? 'low_confidence'
            : 'normal',
        title:
          options?.confidence !== null &&
          options?.confidence !== undefined &&
          options.confidence < LOW_CONFIDENCE_THRESHOLD
            ? `Low ASR confidence (${Math.round(options.confidence * 100)}%)`
            : undefined,
      },
    ];
  }

  // Resolve overlapping ranges by highest priority, then earliest start, then longest span
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - a.end;
  });

  const accepted: SpanCandidate[] = [];
  for (const cand of candidates) {
    const overlaps = accepted.some((acc) => cand.start < acc.end && cand.end > acc.start);
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  const tokens: TranscriptTokenSpan[] = [];
  let cursor = 0;

  for (const span of accepted) {
    if (span.start > cursor) {
      tokens.push({
        text: text.slice(cursor, span.start),
        kind: 'normal',
      });
    }
    tokens.push({
      text: text.slice(span.start, span.end),
      kind: span.kind,
      title: span.title,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    tokens.push({
      text: text.slice(cursor),
      kind: 'normal',
    });
  }

  return tokens;
}

export function getSegmentWarningBadges(input: {
  segment: Pick<Segment, 'id' | 'text_original' | 'text_current' | 'confidence' | 'language'>;
  flags: Pick<Flag, 'segment_id' | 'flag_type' | 'status'>[];
  speakerIdentified: boolean;
}): SegmentWarningBadge[] {
  const badges: SegmentWarningBadge[] = [];
  const { segment, flags, speakerIdentified } = input;
  const combinedText = `${segment.text_original} ${segment.text_current}`;
  const segFlags = flags.filter((f) => f.segment_id === segment.id);
  const openFlags = segFlags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');

  if (segment.confidence !== null && segment.confidence < LOW_CONFIDENCE_THRESHOLD) {
    badges.push({
      id: 'low_confidence',
      label: `LOW CONFIDENCE (${Math.round(segment.confidence * 100)}%)`,
      shortLabel: `LOW CONF ${Math.round(segment.confidence * 100)}%`,
      tone: 'danger',
    });
  }

  const hasUnclearMarker =
    /\[(inaudible|unclear|unintelligible|crosstalk|overlap)\]|\?\?+|\bnalimwona\b/i.test(
      combinedText
    ) || openFlags.some((f) => f.flag_type === 'UNCLEAR_PASSAGE');

  if (hasUnclearMarker) {
    badges.push({
      id: 'unclear_marker',
      label: 'UNCLEAR AUDIO',
      shortLabel: 'UNCLEAR',
      tone: 'danger',
    });
  }

  const glossaryMatches = extractKenyanGlossaryMatches(combinedText);
  const tokens = tokenizeTranscriptHighlights(combinedText);
  const hasSheng =
    glossaryMatches.some((g) => g.language === 'sheng') ||
    tokens.some((t) => t.kind === 'sheng') ||
    segment.language.toLowerCase().includes('sheng');

  if (hasSheng) {
    badges.push({
      id: 'sheng_code_switch',
      label: 'SHENG CODE-SWITCH',
      shortLabel: 'SHENG',
      tone: 'warning',
    });
  }

  const hasSwahili =
    glossaryMatches.some((g) => g.language === 'sw') ||
    tokens.some((t) => t.kind === 'kiswahili') ||
    segment.language.toLowerCase().includes('sw');

  if (hasSwahili) {
    badges.push({
      id: 'kiswahili_mix',
      label: 'KISWAHILI TERMS',
      shortLabel: 'KISWAHILI',
      tone: 'info',
    });
  }

  if (openFlags.length > 0) {
    badges.push({
      id: 'open_flags',
      label: `${openFlags.length} OPEN ${openFlags.length === 1 ? 'FLAG' : 'FLAGS'}`,
      shortLabel: `${openFlags.length} ${openFlags.length === 1 ? 'FLAG' : 'FLAGS'}`,
      tone: 'warning',
    });
  }

  if (!speakerIdentified) {
    badges.push({
      id: 'speaker_unverified',
      label: 'SPEAKER UNVERIFIED',
      shortLabel: 'UNIDENTIFIED',
      tone: 'warning',
    });
  }

  return badges;
}
