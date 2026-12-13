import { ReviewFlag, TranscriptSegment } from '../../../shared/types';
import { chatCompletionJson, getMetaRuntimeStatus, isMetaConfigured } from './metaClient';
import { generateDeterministicFlags, RawSparkFlag } from './deterministicFlags';
import { AuditRepo } from '../../db/repositories/auditRepo';

export type { RawSparkFlag };

export interface SparkReviewResult {
  flags: Omit<ReviewFlag, 'id'>[];
  flagsCreated: number;
  flagsDropped: number;
  model: string;
}

const FLAG_TYPE_ENUM = [
  'NAME_CANDIDATE',
  'LEGAL_TERM',
  'NUMBER_OR_DATE',
  'LANGUAGE_SWITCH',
  'SPEAKER_ATTRIBUTION',
  'REPETITION_OR_DISFLUENCY',
  'UNCLEAR_PASSAGE',
  'INCONSISTENCY',
];

const SPARK_FLAGS_SCHEMA = {
  type: 'object',
  properties: {
    flags: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          segment_idx: { type: 'integer', description: 'Index of the transcript segment, as numbered in the input.' },
          type: { type: 'string', enum: FLAG_TYPE_ENUM },
          severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
          evidence: {
            type: 'string',
            description: 'Exact verbatim quote copied character-for-character from the segment text.',
          },
          message: {
            type: 'string',
            description: 'Short reviewer-facing explanation, including plain English and Standard Kiswahili meaning for any Kiswahili or Sheng phrase.',
          },
          suggestion: { type: ['string', 'null'], description: 'Optional corrected spelling when ASR misheard a word; null when preserving vernacular verbatim.' },
        },
        required: ['segment_idx', 'type', 'severity', 'evidence', 'message'],
        additionalProperties: false,
      },
    },
  },
  required: ['flags'],
  additionalProperties: false,
};

const SPARK_DEVELOPER_PROMPT = [
  'You are a meticulous court transcript reviewer for Kenyan proceedings.',
  'Transcripts frequently mix English, Kiswahili, and Sheng (urban Kenyan code-switching).',
  'Read the numbered transcript segments and flag items a human clerk must verify:',
  'case numbers, calendar dates, monetary/bail amounts, statutory references (e.g. Penal Code sections),',
  'names, Kiswahili or Sheng phrases (flag as LANGUAGE_SWITCH and give the plain English and Standard Kiswahili meaning in message without erasing the verbatim wording),',
  'unclear/garbled ASR passages, and internal inconsistencies.',
  'Every flag MUST quote its evidence VERBATIM from the segment text provided.',
  'Never invent speakers, dates, references, or quotes. Return flags only.',
].join(' ');

function buildTranscriptInput(segments: TranscriptSegment[]): string {
  const lines = segments.map((s) => `[${s.idx}] ${s.speaker_label}: ${s.text_original}`);
  const full = lines.join('\n');
  const MAX_CHARS = 12000;
  if (full.length <= MAX_CHARS) return full;
  return full.slice(0, MAX_CHARS) + '\n[TRUNCATED: transcript exceeds review input budget]';
}

export async function runSparkReview(
  recordingId: number,
  segments: TranscriptSegment[],
  forceMock = false
): Promise<SparkReviewResult> {
  const segmentByIdx = new Map<number, TranscriptSegment>();
  segments.forEach((s) => segmentByIdx.set(s.idx, s));

  let candidateFlags: RawSparkFlag[] = [];
  let modelName = 'muse-spark-mock';
  let usedRealModel = false;
  let realError: string | null = null;
  let realLatencyMs = 0;

  const runtime = getMetaRuntimeStatus();
  const activeSparkModel = runtime.models.spark;

  if (!forceMock && isMetaConfigured() && runtime.configValid) {
    const result = await chatCompletionJson<{ flags: RawSparkFlag[] }>({
      model: activeSparkModel,
      developer: SPARK_DEVELOPER_PROMPT,
      user: `Review the following court hearing transcript segments and return review flags as JSON:\n\n${buildTranscriptInput(segments)}`,
      schemaName: 'TranscriptReviewFlags',
      schema: SPARK_FLAGS_SCHEMA,
    });

    realLatencyMs = result.latencyMs;
    if (result.ok && result.data && Array.isArray(result.data.flags)) {
      candidateFlags = result.data.flags;
      modelName = activeSparkModel;
      usedRealModel = true;
    } else {
      realError = result.error || 'Unknown Meta Spark error';
      console.warn('Meta Spark review call failed; using deterministic review rules:', realError);
    }
  }

  if (candidateFlags.length === 0) {
    candidateFlags = generateDeterministicFlags(segments);
  }

  const verifiedFlags: Omit<ReviewFlag, 'id'>[] = [];
  let droppedCount = 0;
  const now = new Date().toISOString();

  for (const c of candidateFlags) {
    if (!c || typeof c.segment_idx !== 'number' || !FLAG_TYPE_ENUM.includes(c.type)) {
      droppedCount++;
      continue;
    }
    const seg = segmentByIdx.get(c.segment_idx);
    if (!seg) {
      droppedCount++;
      continue;
    }
    if (!c.evidence || !seg.text_original.toLowerCase().includes(c.evidence.toLowerCase().trim())) {
      droppedCount++;
      continue;
    }

    verifiedFlags.push({
      recording_id: recordingId,
      segment_id: seg.id,
      segment_idx: seg.idx,
      flag_type: c.type,
      severity: c.severity,
      message: c.message,
      evidence: c.evidence,
      suggestion: c.suggestion || null,
      status: 'OPEN',
      resolved_by: null,
      resolved_at: null,
      reason: null,
      related_segment_id: null,
      prompt_version: 'v3',
      evidence_verified: 1,
      created_at: now,
    });
  }

  const attemptedReal = !forceMock && isMetaConfigured() && runtime.configValid;
  const ledgerStatus = usedRealModel ? 'SUCCESS' : attemptedReal ? 'FAILED' : 'MOCK';
  AuditRepo.logApiCall({
    timestamp: now,
    service: activeSparkModel,
    model: modelName,
    endpoint: '/chat/completions',
    status: ledgerStatus,
    duration_ms: usedRealModel ? realLatencyMs : 180,
    note:
      ledgerStatus === 'FAILED'
        ? `Meta call failed (${(realError || 'unknown error').slice(0, 160)}); served deterministic review rules: ${verifiedFlags.length} flags, dropped ${droppedCount} unquoted candidates`
        : `Generated ${verifiedFlags.length} flags; dropped ${droppedCount} unquoted candidates`,
  });

  return {
    flags: verifiedFlags,
    flagsCreated: verifiedFlags.length,
    flagsDropped: droppedCount,
    model: modelName,
  };
}
