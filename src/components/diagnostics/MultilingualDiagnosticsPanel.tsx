import React, { useEffect, useState } from 'react';
import { ApiClient } from '../../services/apiClient';

interface DiagnosticReport {
  generatedAt: string;
  metaRuntime: {
    configured: boolean;
    keySource: string | null;
    baseUrl: string;
    realtimeWsUrl: string;
    models: { voice: string; spark: string; wonder: string };
    multilingualProfile: { languages: string[]; asrBiasMode: string };
  };
  scenarios: Array<{
    id: string;
    title: string;
    languageFocus: string;
    averageWer: number | null;
    averageCer: number | null;
    flagsCreated: number;
    flagsDropped: number;
    summaryEn: string;
    summarySw: string;
    turns: Array<{
      idx: number;
      speaker: string;
      text: string;
      detectedLanguageLabel: string;
      languageMatched: boolean | null;
      wer: number | null;
      cer: number | null;
      glossaryMatches: Array<{ term: string; language: 'sw' | 'sheng'; englishGloss: string; swahiliGloss: string }>;
    }>;
    verifiedFlags: Array<{
      segmentIdx: number;
      flagType: string;
      severity: string;
      evidence: string;
      message: string;
    }>;
  }>;
}

const SCENARIO_TABS = [
  { id: 'ALL', label: 'All Presets' },
  { id: 'english_plea', label: 'English' },
  { id: 'kiswahili_bail', label: 'Kiswahili' },
  { id: 'sheng_testimony', label: 'Sheng' },
  { id: 'trilingual_codeswitch', label: 'EN / SW / Sheng' },
  { id: 'CUSTOM', label: 'Custom Simulation' },
];

export const MultilingualDiagnosticsPanel: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState<string>('ALL');
  const [customSpeaker, setCustomSpeaker] = useState('Witness PW1');
  const [customText, setCustomText] = useState(
    'Mheshimiwa, nilimwona msee akipanda mathree karibu na kibandaski na rwabe, then makarao arrived.'
  );
  const [customReference, setCustomReference] = useState(
    'Mheshimiwa, nilimwona msee akipanda mathree karibu na kibandaski na rwabe, then makarao arrived.'
  );
  const [probeMetaApi, setProbeMetaApi] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [metaMetaInfo, setMetaMetaInfo] = useState<DiagnosticReport['metaRuntime'] | null>(null);
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    ApiClient.getDiagnosticScenarios()
      .then((res) => {
        if (res?.metaRuntime) setMetaMetaInfo(res.metaRuntime);
      })
      .catch(() => {});
  }, []);

  const handleRunSimulation = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res =
        selectedTab === 'CUSTOM'
          ? await ApiClient.runDiagnostics({
              customTurns: [{ speaker: customSpeaker, text: customText, referenceText: customReference }],
              probeMetaApi,
            })
          : await ApiClient.runDiagnostics({
              scenarioId: selectedTab,
              probeMetaApi,
            });
      setReport(res);
      if (res?.metaRuntime) setMetaMetaInfo(res.metaRuntime);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to run multilingual verification.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="bg-white border border-[#E8D9B8] p-5 sm:p-6 space-y-5" aria-label="Multilingual Verification Desk">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8D9B8] pb-4">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Multilingual Verification &amp; Simulation
          </h3>
          <p className="text-sm text-[#57534E]">
            Verify English, Kiswahili, and Kenyan Sheng code-switching transcription, glossary interpretation, and Meta API readiness.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunSimulation}
          disabled={isLoading || (selectedTab === 'CUSTOM' && !customText.trim())}
          className="min-h-[44px] px-5 py-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
        >
          {isLoading ? 'Running Check...' : 'Run Multilingual Check'}
        </button>
      </div>

      {metaMetaInfo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm bg-[#FAF7F0] border border-[#E8D9B8] p-4">
          <div>
            <div className="text-xs font-bold uppercase text-[#57534E]">Meta Credentials</div>
            <div className="font-bold text-[#0B3D2C] mt-0.5">
              {metaMetaInfo.configured ? `Configured (${metaMetaInfo.keySource})` : 'Deterministic Fallback Active'}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase text-[#57534E]">REST Endpoint</div>
            <div className="font-mono text-xs text-[#1F2A24] truncate mt-1" title={metaMetaInfo.baseUrl}>
              {metaMetaInfo.baseUrl}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase text-[#57534E]">Realtime WebSocket</div>
            <div className="font-mono text-xs text-[#1F2A24] truncate mt-1" title={metaMetaInfo.realtimeWsUrl}>
              {metaMetaInfo.realtimeWsUrl}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase text-[#57534E]">Configured Models</div>
            <div className="font-mono text-xs text-[#1F2A24] truncate mt-1">
              {metaMetaInfo.models.voice} / {metaMetaInfo.models.spark}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Simulation scenario selector">
        {SCENARIO_TABS.map((tab) => {
          const active = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTab(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0B3D2C] text-[#FAF7F0]'
                  : 'bg-[#FAF7F0] border border-[#E8D9B8] text-[#1F2A24] hover:bg-[#E8D9B8]/60'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {selectedTab === 'CUSTOM' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF7F0] border border-[#E8D9B8] p-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#0B3D2C] mb-1">
              Speaker Label
            </label>
            <input
              type="text"
              value={customSpeaker}
              onChange={(e) => setCustomSpeaker(e.target.value)}
              maxLength={60}
              className="w-full sm:w-64 min-h-[44px] px-3 py-2 text-sm bg-white border border-[#C9A86A] text-[#1F2A24]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#0B3D2C] mb-1">
              Simulated Verbatim Transcript (EN / Kiswahili / Sheng)
            </label>
            <textarea
              rows={3}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              className="w-full p-3 text-sm bg-white border border-[#C9A86A] text-[#1F2A24]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#0B3D2C] mb-1">
              Reference Ground Truth (Optional for WER / CER)
            </label>
            <textarea
              rows={3}
              value={customReference}
              onChange={(e) => setCustomReference(e.target.value)}
              className="w-full p-3 text-sm bg-white border border-[#E8D9B8] text-[#1F2A24]"
            />
          </div>
        </div>
      )}

      {metaMetaInfo?.configured && (
        <label className="inline-flex items-center gap-2 text-sm text-[#1F2A24] cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            checked={probeMetaApi}
            onChange={(e) => setProbeMetaApi(e.target.checked)}
            className="w-4 h-4 text-[#0B3D2C]"
          />
          <span>Send live Meta Spark and Wonder API probe when key is configured</span>
        </label>
      )}

      {errorMsg && <p className="text-sm font-semibold text-[#B91C1C]">{errorMsg}</p>}

      {report && (
        <div className="space-y-6 pt-2">
          {report.scenarios.map((sc) => (
            <div key={sc.id} className="border-t border-[#E8D9B8] pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-[#0B3D2C]">{sc.title}</h4>
                  <div className="text-xs text-[#57534E] tabular-nums">
                    {sc.languageFocus} · {sc.turns.length} turns · {sc.flagsCreated} verified flags
                    {sc.averageWer !== null ? ` · Avg WER ${sc.averageWer}` : ''}
                    {sc.averageCer !== null ? ` · Avg CER ${sc.averageCer}` : ''}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {sc.turns.map((turn) => (
                  <div key={turn.idx} className="bg-[#FAF7F0] p-3.5 space-y-1.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0B3D2C]">{turn.speaker}</span>
                      <span className="text-xs font-mono tabular-nums text-[#57534E]">
                        {turn.detectedLanguageLabel}
                        {turn.wer !== null ? ` · WER ${turn.wer} · CER ${turn.cer}` : ''}
                      </span>
                    </div>
                    <p className="text-[#1F2A24] leading-relaxed">{turn.text}</p>
                    {turn.glossaryMatches.length > 0 && (
                      <div className="text-xs text-[#57534E] pt-1">
                        {turn.glossaryMatches
                          .map((gm) => `"${gm.term}" (${gm.language === 'sheng' ? 'Sheng' : 'Kiswahili'}): ${gm.englishGloss}`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm bg-[#FAF7F0]/60 p-3.5">
                <div>
                  <div className="text-xs font-bold uppercase text-[#0B3D2C] mb-1">English Summary</div>
                  <p className="text-[#1F2A24] leading-relaxed">{sc.summaryEn}</p>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase text-[#0B3D2C] mb-1">Muhtasari wa Kiswahili</div>
                  <p className="text-[#1F2A24] leading-relaxed">{sc.summarySw}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
