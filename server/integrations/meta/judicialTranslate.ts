import { chatCompletionJson, getMetaRuntimeStatus, isMetaConfigured } from './metaClient';
import { AuditRepo } from '../../db/repositories/auditRepo';
import {
  needsOfficialEnglishTranslation,
  translateKenyanJudicialTextToEnglish,
  TranslationResult,
} from '../../../shared/translator';
import { detectSegmentLanguage } from '../../../shared/language';

const TRANSLATE_SCHEMA = {
  type: 'object',
  properties: {
    official_english: {
      type: 'string',
      description: 'Accurate, formal Official Judicial English translation preserving every fact, name, number, date, and legal term.',
    },
    notes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Short reference notes explaining translated Kiswahili or Kenyan Sheng terms.',
    },
  },
  required: ['official_english', 'notes'],
  additionalProperties: false,
};

const TRANSLATE_DEVELOPER_PROMPT = [
  'You are an official Kenyan judicial translator converting courtroom speech from Kiswahili and Kenyan Sheng (or code-switched English/Kiswahili/Sheng) into formal Official English.',
  'Preserve every proper name, case number, date, statutory section, and monetary amount faithfully.',
  'Convert Kenyan time expressions accurately (for example "saa mbili usiku" = 8:00 PM, "saa moja asubuhi" = 7:00 AM).',
  'Never invent facts, never omit testimony, and never summarize instead of translating.',
].join(' ');

export async function translateTranscriptPassageToOfficialEnglish(
  text: string,
  language?: string,
  forceMock = false
): Promise<TranslationResult> {
  const cleanText = (text || '').trim();
  const detectedLanguage =
    language && language !== 'und' ? language : detectSegmentLanguage(cleanText);

  if (!needsOfficialEnglishTranslation(cleanText, detectedLanguage)) {
    return translateKenyanJudicialTextToEnglish(cleanText, detectedLanguage);
  }

  const runtime = getMetaRuntimeStatus();
  const activeModel = runtime.models.wonder;
  const attemptedReal = !forceMock && isMetaConfigured() && runtime.configValid;

  if (attemptedReal) {
    const result = await chatCompletionJson<{ official_english: string; notes: string[] }>({
      model: activeModel,
      developer: TRANSLATE_DEVELOPER_PROMPT,
      user: `Translate this Kenyan courtroom passage (${detectedLanguage}) into formal Official English JSON:\n\n"${cleanText}"`,
      schemaName: 'OfficialJudicialEnglishTranslation',
      schema: TRANSLATE_SCHEMA,
      maxTokens: 500,
    });

    if (result.ok && result.data && result.data.official_english?.trim()) {
      AuditRepo.logApiCall({
        timestamp: new Date().toISOString(),
        service: activeModel,
        model: activeModel,
        endpoint: '/chat/completions',
        status: 'SUCCESS',
        duration_ms: result.latencyMs,
        note: 'Translated Kiswahili/Sheng courtroom passage to Official English',
      });

      return {
        originalText: cleanText,
        officialEnglish: result.data.official_english.trim(),
        detectedLanguage,
        needsTranslation: true,
        source: 'meta_llm',
        notes: Array.isArray(result.data.notes) ? result.data.notes.slice(0, 6) : [],
      };
    }

    AuditRepo.logApiCall({
      timestamp: new Date().toISOString(),
      service: activeModel,
      model: activeModel,
      endpoint: '/chat/completions',
      status: 'FAILED',
      duration_ms: result.latencyMs,
      note: 'Meta translation unavailable; served deterministic Kenyan judicial lexicon translation',
    });
  }

  return translateKenyanJudicialTextToEnglish(cleanText, detectedLanguage);
}
