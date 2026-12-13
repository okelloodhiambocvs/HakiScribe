import {
  detectSegmentLanguage,
  extractKenyanGlossaryMatches,
  formatLanguageLabel,
  GlossaryMatch,
} from '../../shared/language';
import { TranscriptSegment } from '../../shared/types';
import { getMetaRuntimeStatus } from '../integrations/meta/metaClient';
import { runSparkReview } from '../integrations/meta/sparkReview';
import { generateWonderSummary } from '../integrations/meta/wonderSummary';
import { EvaluationService } from './evaluationService';
import { sanitizeSingleLine, sanitizeText } from '../utils/sanitize';

export interface DiagnosticTurnInput {
  speaker: string;
  text: string;
  referenceText?: string;
  expectedLanguage?: string;
}

export interface DiagnosticScenarioDefinition {
  id: string;
  title: string;
  languageFocus: string;
  description: string;
  turns: DiagnosticTurnInput[];
}

export interface DiagnosticTurnReport {
  idx: number;
  speaker: string;
  text: string;
  detectedLanguage: string;
  detectedLanguageLabel: string;
  expectedLanguage?: string;
  languageMatched: boolean | null;
  glossaryMatches: GlossaryMatch[];
  wer: number | null;
  cer: number | null;
}

export interface DiagnosticScenarioReport {
  id: string;
  title: string;
  languageFocus: string;
  turns: DiagnosticTurnReport[];
  averageWer: number | null;
  averageCer: number | null;
  flagsCreated: number;
  flagsDropped: number;
  verifiedFlags: Array<{
    segmentIdx: number;
    flagType: string;
    severity: string;
    evidence: string;
    message: string;
  }>;
  summaryEn: string;
  summarySw: string;
  modelsUsed: {
    spark: string;
    wonder: string;
  };
}

export const DIAGNOSTIC_SCENARIOS: DiagnosticScenarioDefinition[] = [
  {
    id: 'english_plea',
    title: 'Standard English Plea & Statutory Charge',
    languageFocus: 'English',
    description: 'Verifies verbatim statutory references, dates, and case numbers in English.',
    turns: [
      {
        speaker: 'Magistrate',
        text: 'Court is now in session. Criminal Case CR 123 of 2026 is called for plea taking.',
        referenceText: 'Court is now in session. Criminal Case CR 123 of 2026 is called for plea taking.',
        expectedLanguage: 'en',
      },
      {
        speaker: 'Prosecutor',
        text: 'The accused is charged with theft contrary to Section 268 of the Penal Code.',
        referenceText: 'The accused is charged with theft contrary to Section 268 of the Penal Code.',
        expectedLanguage: 'en',
      },
    ],
  },
  {
    id: 'kiswahili_bail',
    title: 'Standard Kiswahili Bail & Mention Hearing',
    languageFocus: 'Kiswahili',
    description: 'Verifies Kiswahili honorifics, dates, and denial statements without translation.',
    turns: [
      {
        speaker: 'Advocate',
        text: 'Mheshimiwa, naomba dhamana kwa mteja wangu ambaye yupo kotini leo.',
        referenceText: 'Mheshimiwa, naomba dhamana kwa mteja wangu ambaye yupo kotini leo.',
        expectedLanguage: 'sw',
      },
      {
        speaker: 'Accused',
        text: 'Si kweli, mimi sikuwa hapo tarehe kumi na mbili mwezi uliopita.',
        referenceText: 'Si kweli, mimi sikuwa hapo tarehe kumi na mbili mwezi uliopita.',
        expectedLanguage: 'sw',
      },
    ],
  },
  {
    id: 'sheng_testimony',
    title: 'Kenyan Sheng Witness Testimony',
    languageFocus: 'Sheng',
    description: 'Verifies urban Kenyan Sheng terms preserved verbatim with bilingual glosses.',
    turns: [
      {
        speaker: 'Witness PW1',
        text: 'Makarao walifika mtaa karibu na kibandaski, halafu mbogi ikajaribu kuhepa na nduthi.',
        referenceText: 'Makarao walifika mtaa karibu na kibandaski, halafu mbogi ikajaribu kuhepa na nduthi.',
        expectedLanguage: 'sheng',
      },
      {
        speaker: 'Witness PW2',
        text: 'Msee alikuwa na rwabe kwa mfuko kabla ya kuingia keja.',
        referenceText: 'Msee alikuwa na rwabe kwa mfuko kabla ya kuingia keja.',
        expectedLanguage: 'sheng',
      },
    ],
  },
  {
    id: 'trilingual_codeswitch',
    title: 'Tri-Lingual English, Kiswahili & Sheng Hearing',
    languageFocus: 'English / Kiswahili / Sheng',
    description: 'Tests rapid mid-sentence code-switching across courtroom examination.',
    turns: [
      {
        speaker: 'Witness PW1',
        text: 'I saw the accused near the kibandaski katika mtaa, alafu makarao arrived and recovered KES 2,500.',
        referenceText: 'I saw the accused near the kibandaski katika mtaa, alafu makarao arrived and recovered KES 2,500.',
        expectedLanguage: 'en-sw-sheng',
      },
      {
        speaker: 'Prosecutor',
        text: 'Mheshimiwa, witness confirms alikuwa kwa ground before riding the mathree to town.',
        referenceText: 'Mheshimiwa, witness confirms alikuwa kwa ground before riding the mathree to town.',
        expectedLanguage: 'en-sw-sheng',
      },
    ],
  },
];

function languageMatches(detected: string, expected?: string): boolean | null {
  if (!expected) return null;
  const detectedParts = new Set(detected.split('-').filter((p) => p && p !== 'und'));
  const expectedParts = expected.split('-').filter(Boolean);
  return expectedParts.every((part) => detectedParts.has(part));
}

export class DiagnosticService {
  static listScenarios(): Array<Omit<DiagnosticScenarioDefinition, 'turns'> & { turnCount: number }> {
    return DIAGNOSTIC_SCENARIOS.map(({ id, title, languageFocus, description, turns }) => ({
      id,
      title,
      languageFocus,
      description,
      turnCount: turns.length,
    }));
  }

  static async evaluateScenario(
    scenario: DiagnosticScenarioDefinition,
    probeMetaApi = false
  ): Promise<DiagnosticScenarioReport> {
    const syntheticSegments: TranscriptSegment[] = scenario.turns.map((t, idx) => {
      const cleanText = sanitizeText(t.text, 2000);
      const cleanSpeaker = sanitizeSingleLine(t.speaker, 80) || `Speaker ${idx + 1}`;
      const detectedLanguage = detectSegmentLanguage(cleanText);
      return {
        id: idx + 1,
        recording_id: 0,
        idx,
        speaker: cleanSpeaker,
        speaker_label: cleanSpeaker,
        start_sec: Number((idx * 4.5).toFixed(1)),
        end_sec: Number(((idx + 1) * 4.5).toFixed(1)),
        text_original: cleanText,
        text_current: cleanText,
        confidence: null,
        language: detectedLanguage,
      };
    });

    const forceMock = !probeMetaApi;
    const [sparkResult, wonderResult] = await Promise.all([
      runSparkReview(0, syntheticSegments, forceMock),
      generateWonderSummary(syntheticSegments, forceMock),
    ]);

    const werList: number[] = [];
    const cerList: number[] = [];

    const turnReports: DiagnosticTurnReport[] = syntheticSegments.map((seg, idx) => {
      const srcTurn = scenario.turns[idx];
      const glossaryMatches = extractKenyanGlossaryMatches(seg.text_current);
      let wer: number | null = null;
      let cer: number | null = null;
      if (srcTurn.referenceText && srcTurn.referenceText.trim()) {
        const cleanRef = sanitizeText(srcTurn.referenceText, 2000);
        const metrics = EvaluationService.computeWerCer(cleanRef, seg.text_current);
        wer = metrics.wer;
        cer = metrics.cer;
        werList.push(metrics.wer);
        cerList.push(metrics.cer);
      }

      return {
        idx: seg.idx,
        speaker: seg.speaker,
        text: seg.text_current,
        detectedLanguage: seg.language,
        detectedLanguageLabel: formatLanguageLabel(seg.language),
        expectedLanguage: srcTurn.expectedLanguage,
        languageMatched: languageMatches(seg.language, srcTurn.expectedLanguage),
        glossaryMatches,
        wer,
        cer,
      };
    });

    const avg = (vals: number[]) =>
      vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4)) : null;

    return {
      id: scenario.id,
      title: scenario.title,
      languageFocus: scenario.languageFocus,
      turns: turnReports,
      averageWer: avg(werList),
      averageCer: avg(cerList),
      flagsCreated: sparkResult.flagsCreated,
      flagsDropped: sparkResult.flagsDropped,
      verifiedFlags: sparkResult.flags.map((f) => ({
        segmentIdx: f.segment_idx,
        flagType: f.flag_type,
        severity: f.severity,
        evidence: f.evidence,
        message: f.message,
      })),
      summaryEn: wonderResult.summaryEn,
      summarySw: wonderResult.summarySw,
      modelsUsed: {
        spark: sparkResult.model,
        wonder: wonderResult.model,
      },
    };
  }

  static async runSuite(options: {
    scenarioId?: string;
    customTurns?: DiagnosticTurnInput[];
    probeMetaApi?: boolean;
  }) {
    const metaRuntime = getMetaRuntimeStatus();
    const scenariosToRun: DiagnosticScenarioDefinition[] = [];

    if (Array.isArray(options.customTurns) && options.customTurns.length > 0) {
      const validTurns = options.customTurns
        .slice(0, 20)
        .map((t, idx) => ({
          speaker: sanitizeSingleLine(t.speaker || `Speaker ${idx + 1}`, 80) || `Speaker ${idx + 1}`,
          text: sanitizeText(t.text, 2000),
          referenceText: t.referenceText ? sanitizeText(t.referenceText, 2000) : undefined,
          expectedLanguage: t.expectedLanguage ? sanitizeSingleLine(t.expectedLanguage, 20) : undefined,
        }))
        .filter((t) => t.text.length > 0);

      if (validTurns.length === 0) {
        throw new Error('Custom diagnostic input must include at least one non-empty transcript segment.');
      }

      scenariosToRun.push({
        id: 'custom_simulation',
        title: 'Custom Multilingual Transcript Simulation',
        languageFocus: 'Custom EN / Kiswahili / Sheng',
        description: 'User-provided courtroom audio transcript evaluation.',
        turns: validTurns,
      });
    } else if (options.scenarioId && options.scenarioId !== 'ALL') {
      const cleanId = sanitizeSingleLine(options.scenarioId, 60);
      const found = DIAGNOSTIC_SCENARIOS.find((s) => s.id === cleanId);
      if (!found) {
        throw new Error(`Diagnostic scenario "${cleanId}" was not found.`);
      }
      scenariosToRun.push(found);
    } else {
      scenariosToRun.push(...DIAGNOSTIC_SCENARIOS);
    }

    const reports = [];
    for (const scenario of scenariosToRun) {
      reports.push(await this.evaluateScenario(scenario, options.probeMetaApi === true));
    }

    return {
      generatedAt: new Date().toISOString(),
      metaRuntime,
      scenarios: reports,
    };
  }
}
