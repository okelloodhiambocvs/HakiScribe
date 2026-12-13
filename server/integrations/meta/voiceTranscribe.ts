import fs from 'fs';
import { TranscriptSegment } from '../../../shared/types';
import { detectSegmentLanguage } from '../../../shared/language';
import { getMetaRuntimeStatus, isMetaConfigured, postMetaApi } from './metaClient';
import { checkWavFormat, normalizeAudioForMetaAsr, WavFormatCheck } from './wavUtils';
import { AuditRepo } from '../../db/repositories/auditRepo';

export type { WavFormatCheck };
export { checkWavFormat, normalizeAudioForMetaAsr };

export interface TranscribeAudioOptions {
  multilingualProfile?: boolean;
  languageBias?: string[];
}

export interface MetaTurnResponse {
  turnId: string;
  startMs: number;
  endMs: number;
  transcript: string;
  speaker?: string;
}

export interface MetaTranscribeResponse {
  sessionId: string;
  transcript: string;
  audioDurationMs: number;
  turns: MetaTurnResponse[];
}

const COURT_KEYWORDS = [
  'Mheshimiwa',
  'Penal Code',
  'bail',
  'mention',
  'complainant',
  'prosecution',
  'magistrate',
  'adjourned',
  'surety',
  'plea',
];

const MULTILINGUAL_KEYWORDS = [
  ...COURT_KEYWORDS,
  'mshtakiwa',
  'dhamana',
  'mlalamishi',
  'ushahidi',
  'karani',
  'makarao',
  'kibandaski',
  'nduthi',
  'mathree',
  'kwa ground',
];

export const MULTILINGUAL_CODE_SWITCH_FALLBACK_TURNS: Omit<TranscriptSegment, 'id' | 'recording_id'>[] = [
  { idx: 0, speaker: 'Speaker A', speaker_label: 'Speaker A', start_sec: 0.4, end_sec: 4.4, text_original: 'Court is now in session. Mention of theft contrary to Section 268 of the Penal Code.', text_current: 'Court is now in session. Mention of theft contrary to Section 268 of the Penal Code.', confidence: null, language: 'en' },
  { idx: 1, speaker: 'Speaker B', speaker_label: 'Speaker B', start_sec: 4.7, end_sec: 9.2, text_original: 'Mheshimiwa, mshtakiwa anaomba dhamana nafuu tarehe kumi na mbili.', text_current: 'Mheshimiwa, mshtakiwa anaomba dhamana nafuu tarehe kumi na mbili.', confidence: null, language: 'sw' },
  { idx: 2, speaker: 'Speaker C', speaker_label: 'Speaker C', start_sec: 9.5, end_sec: 14.8, text_original: 'Makarao walifika mtaa karibu na kibandaski, alafu mbogi ikajaribu kuhepa na nduthi.', text_current: 'Makarao walifika mtaa karibu na kibandaski, alafu mbogi ikajaribu kuhepa na nduthi.', confidence: null, language: 'sw-sheng' },
  { idx: 3, speaker: 'Speaker D', speaker_label: 'Speaker D', start_sec: 15.1, end_sec: 20.6, text_original: 'Mheshimiwa, witness confirms alikuwa kwa ground before riding the mathree katika mtaa.', text_current: 'Mheshimiwa, witness confirms alikuwa kwa ground before riding the mathree katika mtaa.', confidence: null, language: 'en-sw-sheng' },
];

const SYNTHETIC_DEMO_TURNS: Omit<TranscriptSegment, 'id' | 'recording_id'>[] = [
  { idx: 0, speaker: 'Speaker A', speaker_label: 'Speaker A', start_sec: 0.4, end_sec: 4.2, text_original: 'Court is now in session. Case number CR 123 of 2026.', text_current: 'Court is now in session. Case number CR 123 of 2026.', confidence: null, language: 'en' },
  { idx: 1, speaker: 'Speaker B', speaker_label: 'Speaker B', start_sec: 4.5, end_sec: 8.1, text_original: 'Mheshimiwa, mshtakiwa yupo kotini leo.', text_current: 'Mheshimiwa, mshtakiwa yupo kotini leo.', confidence: null, language: 'sw' },
  { idx: 2, speaker: 'Speaker C', speaker_label: 'Speaker C', start_sec: 8.4, end_sec: 14.1, text_original: 'The accused is charged with theft contrary to Section 268 of the Penal Code.', text_current: 'The accused is charged with theft contrary to Section 268 of the Penal Code.', confidence: null, language: 'en' },
  { idx: 3, speaker: 'Speaker D', speaker_label: 'Speaker D', start_sec: 14.4, end_sec: 18.5, text_original: 'Si kweli, mimi sikuwa hapo tarehe kumi na mbili.', text_current: 'Si kweli, mimi sikuwa hapo tarehe kumi na mbili.', confidence: null, language: 'sw' },
  { idx: 4, speaker: 'Speaker A', speaker_label: 'Speaker A', start_sec: 18.8, end_sec: 23.2, text_original: 'Plea of not guilty entered. Mention on 20 November 2026.', text_current: 'Plea of not guilty entered. Mention on 20 November 2026.', confidence: null, language: 'en' },
  { idx: 5, speaker: 'Speaker E', speaker_label: 'Speaker E', start_sec: 23.5, end_sec: 27.8, text_original: 'Mheshimiwa, naomba dhamana kwa mteja wangu.', text_current: 'Mheshimiwa, naomba dhamana kwa mteja wangu.', confidence: null, language: 'sw' },
  { idx: 6, speaker: 'Speaker C', speaker_label: 'Speaker C', start_sec: 28.1, end_sec: 33.6, text_original: 'The prosecution opposes bail, Mheshimiwa. The complainant fears interference.', text_current: 'The prosecution opposes bail, Mheshimiwa. The complainant fears interference.', confidence: null, language: 'en-sw' },
  { idx: 7, speaker: 'Speaker E', speaker_label: 'Speaker E', start_sec: 34.0, end_sec: 39.5, text_original: 'My client has a fixed home and will attend every mention, Mheshimiwa.', text_current: 'My client has a fixed home and will attend every mention, Mheshimiwa.', confidence: null, language: 'en-sw' },
  { idx: 8, speaker: 'Speaker F', speaker_label: 'Speaker F', start_sec: 40.0, end_sec: 45.8, text_original: 'Nilikuwa nyumbani saa mbili usiku, and then I heard the gate open.', text_current: 'Nilikuwa nyumbani saa mbili usiku, and then I heard the gate open.', confidence: null, language: 'sw-en' },
  { idx: 9, speaker: 'Speaker G', speaker_label: 'Speaker G', start_sec: 46.2, end_sec: 50.4, text_original: 'Nalimwona, he was running towards the main road.', text_current: 'Nalimwona, he was running towards the main road.', confidence: null, language: 'sw-en' },
  { idx: 10, speaker: 'Speaker H', speaker_label: 'Speaker H', start_sec: 50.8, end_sec: 55.6, text_original: 'The witness says he saw the accused running, Mheshimiwa.', text_current: 'The witness says he saw the accused running, Mheshimiwa.', confidence: null, language: 'en-sw' },
  { idx: 11, speaker: 'Speaker I', speaker_label: 'Speaker I', start_sec: 56.0, end_sec: 62.0, text_original: 'We recovered a bag near the shop, and the complainant identified it.', text_current: 'We recovered a bag near the shop, and the complainant identified it.', confidence: null, language: 'en' },
  { idx: 12, speaker: 'Speaker J', speaker_label: 'Speaker J', start_sec: 62.5, end_sec: 67.8, text_original: 'I was at the kiosk across the road, nikasikia kelele kubwa.', text_current: 'I was at the kiosk across the road, nikasikia kelele kubwa.', confidence: null, language: 'en-sw' },
  { idx: 13, speaker: 'Speaker C', speaker_label: 'Speaker C', start_sec: 68.2, end_sec: 73.1, text_original: 'Mheshimiwa, tunahitaji wiki mbili kukamilisha upelelezi.', text_current: 'Mheshimiwa, tunahitaji wiki mbili kukamilisha upelelezi.', confidence: null, language: 'sw' },
  { idx: 14, speaker: 'Speaker B', speaker_label: 'Speaker B', start_sec: 73.5, end_sec: 78.4, text_original: 'Mheshimiwa, karani amerekodi ushahidi wote wa leo.', text_current: 'Mheshimiwa, karani amerekodi ushahidi wote wa leo.', confidence: null, language: 'sw' },
  { idx: 15, speaker: 'Speaker A', speaker_label: 'Speaker A', start_sec: 78.8, end_sec: 85.5, text_original: 'The record is complete. Ruling on bail on 27 November 2026. Court is adjourned.', text_current: 'The record is complete. Ruling on bail on 27 November 2026. Court is adjourned.', confidence: null, language: 'en' },
];

export async function transcribeAudio(
  filePath: string,
  recordingId: number,
  forceMock = false,
  options?: TranscribeAudioOptions
): Promise<{
  segments: Omit<TranscriptSegment, 'id'>[];
  source: 'real' | 'mock';
  model: string;
}> {
  const runtime = getMetaRuntimeStatus();
  const voiceModel = runtime.models.voice;
  const attemptedReal = !forceMock && isMetaConfigured() && runtime.configValid;

  if (attemptedReal) {
    const normalized = normalizeAudioForMetaAsr(filePath);
    try {
      const formatCheck = normalized.check;
      if (!formatCheck.valid) {
        const reason = formatCheck.reason || 'unsupported audio format';
        console.warn(`Real Meta Voice Transcribe skipped (${reason}); falling back to deterministic transcript.`);
        AuditRepo.logApiCall({
          timestamp: new Date().toISOString(),
          service: voiceModel,
          model: voiceModel,
          endpoint: '/asr/transcribe',
          status: 'FAILED',
          duration_ms: 0,
          note: `Pre-check failed (${reason}); API requires mono 16-bit PCM WAV at 16/24 kHz under 10 minutes. Served deterministic fallback.`,
        });
      } else {
        const formData = new FormData();
        const fileBuffer = fs.readFileSync(normalized.wavPath);
        const audioBlob = new Blob([fileBuffer], { type: 'audio/wav' });

        const requestPayload = {
          mode: 'DIARIZATION',
          model: voiceModel,
          audioEncoding: 'WAV',
          languageBias: options?.languageBias || (options?.multilingualProfile ? ['English', 'Swahili'] : ['English']),
          keywords: options?.multilingualProfile ? MULTILINGUAL_KEYWORDS : COURT_KEYWORDS,
        };

        const requestBlob = new Blob([JSON.stringify(requestPayload)], { type: 'application/json' });
        formData.append('request', requestBlob, 'request.json');
        formData.append('audio', audioBlob, 'court_proceeding.wav');

        const sessionId = `hakiscribe-${recordingId}-${Date.now()}`;
        const result = await postMetaApi<MetaTranscribeResponse>(
          `/asr/transcribe?sessionId=${encodeURIComponent(sessionId)}`,
          formData,
          true
        );

        const rawTurns: MetaTurnResponse[] =
          result.ok && result.data && Array.isArray(result.data.turns) && result.data.turns.length > 0
            ? result.data.turns
            : result.ok && result.data && typeof result.data.transcript === 'string' && result.data.transcript.trim().length > 0
            ? [
                {
                  turnId: 'turn-0',
                  startMs: 0,
                  endMs: Math.max(1000, Number(result.data.audioDurationMs) || 3000),
                  transcript: result.data.transcript.trim(),
                  speaker: 'Speaker A',
                },
              ]
            : [];

        if (result.ok && rawTurns.length > 0) {
          AuditRepo.logApiCall({
            timestamp: new Date().toISOString(),
            service: voiceModel,
            model: voiceModel,
            endpoint: '/asr/transcribe',
            status: 'SUCCESS',
            duration_ms: result.latencyMs,
            note: `Transcribed ${rawTurns.length} turns with DIARIZATION mode`,
          });

          const segments: Omit<TranscriptSegment, 'id'>[] = rawTurns.map((turn, i) => {
            const cleanText = String(turn.transcript || '').trim();
            const speaker = String(turn.speaker || `Speaker ${String.fromCharCode(65 + (i % 8))}`).trim();
            return {
              recording_id: recordingId,
              idx: i,
              speaker,
              speaker_label: speaker,
              start_sec: Number.isFinite(turn.startMs) ? turn.startMs / 1000 : i * 4,
              end_sec: Number.isFinite(turn.endMs) ? turn.endMs / 1000 : (i + 1) * 4,
              text_original: cleanText,
              text_current: cleanText,
              confidence: null,
              language: detectSegmentLanguage(cleanText),
            };
          });

          return { segments, source: 'real', model: voiceModel };
        }

        const realError = result.error || 'empty turns array in Meta response';
        console.warn('Real Meta Voice Transcribe call failed; falling back to deterministic turns:', realError);
        AuditRepo.logApiCall({
          timestamp: new Date().toISOString(),
          service: voiceModel,
          model: voiceModel,
          endpoint: '/asr/transcribe',
          status: 'FAILED',
          duration_ms: result.latencyMs,
          note: `Meta call failed (HTTP ${result.status}: ${realError.slice(0, 160)}); served deterministic fallback.`,
        });
      }
    } catch (err: any) {
      const realError = err?.message || 'Unknown Meta Voice Transcribe error';
      console.warn('Real Meta Voice Transcribe call failed; falling back to deterministic turns:', realError);
      AuditRepo.logApiCall({
        timestamp: new Date().toISOString(),
        service: voiceModel,
        model: voiceModel,
        endpoint: '/asr/transcribe',
        status: 'FAILED',
        duration_ms: 0,
        note: `Meta call threw (${realError.slice(0, 160)}); served deterministic fallback.`,
      });
    } finally {
      normalized.cleanup();
    }
  }

  const fallbackPool = options?.multilingualProfile
    ? MULTILINGUAL_CODE_SWITCH_FALLBACK_TURNS
    : SYNTHETIC_DEMO_TURNS;

  AuditRepo.logApiCall({
    timestamp: new Date().toISOString(),
    service: voiceModel,
    model: 'synthetic-diarization-mock',
    endpoint: '/asr/transcribe',
    status: 'MOCK',
    duration_ms: 120,
    note: options?.multilingualProfile
      ? 'Generated Kenyan multilingual EN/Kiswahili/Sheng fallback turns'
      : 'Generated synthetic diarized courtroom turns (CR 123/2026)',
  });

  const segments: Omit<TranscriptSegment, 'id'>[] = fallbackPool.map((t) => ({
    ...t,
    recording_id: recordingId,
  }));

  return { segments, source: 'mock', model: 'muse-voice-transcribe-mock' };
}
