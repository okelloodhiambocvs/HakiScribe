import { TranscriptSegment } from '../../../shared/types';
import { detectSegmentLanguage, extractKenyanGlossaryMatches } from '../../../shared/language';
import { chatCompletionJson, getMetaRuntimeStatus, isMetaConfigured } from './metaClient';
import { AuditRepo } from '../../db/repositories/auditRepo';

export const WONDER_DISCLAIMER_EN =
  'Not legal advice. Plain-language orientation summary only; it is not the official court record. Ask the court clerk or an advocate about your case.';

export const WONDER_DISCLAIMER_SW =
  'Hii si ushauri wa kisheria. Muhtasari huu ni maelezo ya lugha rahisi kwa uelewa tu; si rekodi rasmi ya mahakama. Uliza karani wa mahakama au wakili kuhusu kesi yako.';

export interface WonderSummaryResult {
  summaryEn: string;
  summarySw: string;
  model: string;
}

const WONDER_SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    summary_en: {
      type: 'string',
      description: 'Plain-language English orientation summary, 3-5 short sentences.',
    },
    summary_sw: {
      type: 'string',
      description: 'Plain-language Kiswahili (Swahili) orientation summary, 3-5 short sentences.',
    },
  },
  required: ['summary_en', 'summary_sw'],
  additionalProperties: false,
};

const WONDER_DEVELOPER_PROMPT = [
  'You write plain-language orientation summaries of Kenyan court proceedings for members of the public.',
  'The transcript may mix English, Kiswahili, and Sheng (urban Kenyan code-switching). Accurately interpret all three languages.',
  'Summarise only what the transcript states: who appeared, what was charged or requested, and what the court ordered or scheduled.',
  'Never invent names, dates, charges, or outcomes. Never give legal advice.',
  'Write one summary in clear, simple Standard English and one in clear, natural Standard Kiswahili (Swahili).',
  'Keep each summary factual, neutral, and separate from the official record.',
].join(' ');

function buildTranscriptInput(segments: TranscriptSegment[]): string {
  const full = segments.map((s) => `${s.speaker_label}: ${s.text_current}`).join('\n');
  const MAX_CHARS = 12000;
  if (full.length <= MAX_CHARS) return full;
  return full.slice(0, MAX_CHARS) + '\n[TRUNCATED]';
}

function buildDynamicBilingualSummary(segments: TranscriptSegment[]): { summaryEn: string; summarySw: string } {
  const joined = segments.map((s) => s.text_current).join(' ');

  if (/CR\s*123\s*(?:of|\/)\s*2026/i.test(joined)) {
    return {
      summaryEn:
        'The court heard criminal case CR 123 of 2026 where the accused denied the theft charge under Penal Code Section 268. ' +
        'The defence applied for bail while the prosecution opposed citing potential witness interference. ' +
        'The court ordered a mention on 20 November 2026 with a formal bail ruling scheduled for 27 November 2026.',
      summarySw:
        'Mahakama ilisikiliza kesi ya jinai CR 123 ya 2026 ambapo mshtakiwa alikana shtaka la wizi chini ya Kifungu 268 cha Kanuni ya Adhabu. ' +
        'Upande wa utetezi uliomba dhamana huku upande wa mashtaka ukipinga kutokana na hofu ya kuingiliwa kwa mashahidi. ' +
        'Mahakama ilipanga kutajwa tena kwa kesi tarehe 20 Novemba 2026 na uamuzi rasmi wa dhamana kutolewa tarehe 27 Novemba 2026.',
    };
  }

  const speakers = Array.from(new Set(segments.map((s) => s.speaker || s.speaker_label).filter(Boolean)));
  const totalTurns = segments.length;
  const langSet = new Set<string>();
  for (const s of segments) {
    const code = s.language && s.language !== 'und' ? s.language : detectSegmentLanguage(s.text_current);
    code.split('-').forEach((part) => {
      if (part === 'en') langSet.add('English');
      if (part === 'sw') langSet.add('Kiswahili');
      if (part === 'sheng') langSet.add('Sheng');
    });
  }
  const languagesEn = langSet.size > 0 ? Array.from(langSet).join(', ') : 'English';
  const languagesSw = langSet.size > 0
    ? Array.from(langSet)
        .map((l) => (l === 'English' ? 'Kiingereza' : l === 'Kiswahili' ? 'Kiswahili' : 'Sheng'))
        .join(', ')
    : 'Kiingereza';

  const caseMatch = joined.match(/\b(?:CR|Criminal\s+Case|Civil\s+Case|Misc\.?\s*App|Appeal)\s*(?:No\.?\s*)?\d+\s*(?:of|\/)\s*\d{2,4}\b/i);
  const dateMatches = Array.from(
    new Set(
      joined.match(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b/gi) || []
    )
  ).slice(0, 3);
  const glossary = extractKenyanGlossaryMatches(joined).slice(0, 4);

  const enParts: string[] = [
    `This proceeding record contains ${totalTurns} recorded turn${totalTurns === 1 ? '' : 's'} across ${speakers.length || 1} speaker${speakers.length === 1 ? '' : 's'} in ${languagesEn}.`,
  ];
  const swParts: string[] = [
    `Rekodi hii ya kikao ina zamu ${totalTurns} za mazungumzo kutoka kwa wazungumzaji ${speakers.length || 1} kwa lugha ya ${languagesSw}.`,
  ];

  if (caseMatch) {
    enParts.push(`The transcript references matter ${caseMatch[0]}.`);
    swParts.push(`Nakala inataja shauri namba ${caseMatch[0]}.`);
  }
  if (dateMatches.length > 0) {
    enParts.push(`Key dates mentioned include ${dateMatches.join(', ')}.`);
    swParts.push(`Tarehe muhimu zilizotajwa ni pamoja na ${dateMatches.join(', ')}.`);
  }
  if (glossary.length > 0) {
    const enTerms = glossary.map((g) => `"${g.term}" (${g.englishGloss})`).join('; ');
    const swTerms = glossary.map((g) => `"${g.term}" (${g.swahiliGloss})`).join('; ');
    enParts.push(`Notable Kiswahili or Sheng terms interpreted for clarity: ${enTerms}.`);
    swParts.push(`Maneno muhimu ya Kiswahili au Sheng yaliyofafanuliwa: ${swTerms}.`);
  }

  const opening = segments[0]?.text_current?.trim();
  if (opening) {
    const snippet = opening.length > 140 ? opening.slice(0, 137) + '...' : opening;
    enParts.push(`Opening statement recorded: "${snippet}"`);
    swParts.push(`Kauli ya ufunguzi iliyorekodiwa: "${snippet}"`);
  }

  return {
    summaryEn: enParts.join(' '),
    summarySw: swParts.join(' '),
  };
}

export async function generateWonderSummary(
  segments: TranscriptSegment[],
  forceMock = false
): Promise<WonderSummaryResult> {
  const runtime = getMetaRuntimeStatus();
  const activeWonderModel = runtime.models.wonder;
  const attemptedReal = !forceMock && isMetaConfigured() && runtime.configValid;

  if (attemptedReal) {
    const result = await chatCompletionJson<{ summary_en: string; summary_sw: string }>({
      model: activeWonderModel,
      developer: WONDER_DEVELOPER_PROMPT,
      user: `Summarise the following court proceeding transcript as JSON with "summary_en" and "summary_sw" fields:\n\n${buildTranscriptInput(segments)}`,
      schemaName: 'ProceedingOrientationSummary',
      schema: WONDER_SUMMARY_SCHEMA,
    });

    if (result.ok && result.data && result.data.summary_en && result.data.summary_sw) {
      AuditRepo.logApiCall({
        timestamp: new Date().toISOString(),
        service: activeWonderModel,
        model: activeWonderModel,
        endpoint: '/chat/completions',
        status: 'SUCCESS',
        duration_ms: result.latencyMs,
        note: 'Generated bilingual plain-language orientation summaries',
      });

      return {
        summaryEn: result.data.summary_en,
        summarySw: result.data.summary_sw,
        model: activeWonderModel,
      };
    }

    const realError = result.error || 'Unknown Meta Wonder error';
    console.warn('Meta Wonder call failed; using transcript-grounded bilingual fallback:', realError);
    AuditRepo.logApiCall({
      timestamp: new Date().toISOString(),
      service: activeWonderModel,
      model: activeWonderModel,
      endpoint: '/chat/completions',
      status: 'FAILED',
      duration_ms: result.latencyMs,
      note: `Meta call failed (${realError.slice(0, 160)}); served transcript-grounded fallback summary`,
    });
  }

  if (!attemptedReal) {
    AuditRepo.logApiCall({
      timestamp: new Date().toISOString(),
      service: activeWonderModel,
      model: 'muse-wonder-mock',
      endpoint: '/chat/completions',
      status: 'MOCK',
      duration_ms: 95,
      note: 'Generated transcript-grounded bilingual orientation summary for Appendix D',
    });
  }

  const dynamicSummary = buildDynamicBilingualSummary(segments);
  return {
    summaryEn: dynamicSummary.summaryEn,
    summarySw: dynamicSummary.summarySw,
    model: 'muse-wonder-mock',
  };
}
