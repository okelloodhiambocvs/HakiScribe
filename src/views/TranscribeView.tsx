import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Languages, Trash2 } from 'lucide-react';
import { CourtParticipant, Recording, Segment, SpeakerRoleMapping } from '../types';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { getSpeakerBadgeStyle, formatConfidence } from '../constants/brand';
import {
  needsOfficialEnglishTranslation,
  translateKenyanJudicialTextToEnglish,
  TranslationResult,
} from '../../shared/translator';
import {
  buildCourtSpeakerDirectory,
  resolveKenyanCourtSpeakerDisplay,
} from '../utils/kenyanCourtSpeakers';
import { SegmentDetailPanel } from '../components/transcribe/SegmentDetailPanel';

interface TranscribeViewProps {
  reviewer: string;
  recording: Recording | null;
  segments: Segment[];
  onSegmentsChange: (segments: Segment[]) => void;
  mockMode: boolean;
  onMockModeChange: (val: boolean) => void;
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  onNavigateToUpload: () => void;
  onNavigateToReview: () => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const TranscribeView: React.FC<TranscribeViewProps> = ({
  reviewer,
  recording,
  segments,
  onSegmentsChange,
  mockMode,
  speakerRoles,
  participants,
  onNavigateToUpload,
  onNavigateToReview,
  onNotify,
}) => {
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(segments.length > 0 ? 0 : null);
  const [speakerFilter, setSpeakerFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [lowConfidenceOnly, setLowConfidenceOnly] = useState(false);
  const [showOfficialEnglishAll, setShowOfficialEnglishAll] = useState(false);
  const [translationsBySegmentId, setTranslationsBySegmentId] = useState<Record<number, TranslationResult>>({});
  const [translatingSegmentId, setTranslatingSegmentId] = useState<number | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showDeleteExpander, setShowDeleteExpander] = useState(false);
  const [audioError, setAudioError] = useState(false);

  React.useEffect(() => {
    setAudioError(false);
    setTranslationsBySegmentId({});
  }, [recording?.id]);

  const speakerDirectory = useMemo(
    () => buildCourtSpeakerDirectory(segments, speakerRoles, participants),
    [segments, speakerRoles, participants]
  );

  const nonEnglishSegmentsCount = useMemo(
    () =>
      segments.filter((seg) =>
        needsOfficialEnglishTranslation(seg.text_current, seg.language)
      ).length,
    [segments]
  );

  if (!recording) {
    return (
      <div className="text-center py-10 space-y-4">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No recording yet</h3>
        <p className="text-sm text-[#57534E] max-w-md mx-auto">
          Please upload and validate an audio recording first, or load the built-in demo case.
        </p>
        <button
          type="button"
          onClick={onNavigateToUpload}
          className="min-h-[44px] px-5 py-2.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  const notify = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    if (onNotify) onNotify(msg, type);
  };

  const handleTranscribe = async () => {
    setIsTranscribing(true);
    try {
      const transcript = await ApiClient.transcribe(recording.id, mockMode);
      onSegmentsChange(transcript.segments as any);
      AppStorage.setSegments(transcript.segments as any);
      setTranslationsBySegmentId({});
      setSpeakerFilter('ALL');
      setSelectedIdx(0);
      notify(`Transcribed ${transcript.segments.length} passages with Kenyan courtroom role labels.`, 'success');
    } catch (err: any) {
      notify('Transcription failed: ' + err.message, 'error');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleTranslateSegment = async (segment: Segment) => {
    const instant = translateKenyanJudicialTextToEnglish(segment.text_current, segment.language);
    setTranslationsBySegmentId((prev) => ({ ...prev, [segment.id]: instant }));
    setTranslatingSegmentId(segment.id);
    try {
      const remote = await ApiClient.translateToOfficialEnglish(segment.text_current, segment.language);
      setTranslationsBySegmentId((prev) => ({ ...prev, [segment.id]: remote }));
    } finally {
      setTranslatingSegmentId(null);
    }
  };

  const handleToggleAllTranslations = async () => {
    const next = !showOfficialEnglishAll;
    setShowOfficialEnglishAll(next);
    if (!next) return;

    const nextMap: Record<number, TranslationResult> = { ...translationsBySegmentId };
    const targets = segments.filter((seg) =>
      needsOfficialEnglishTranslation(seg.text_current, seg.language)
    );
    for (const seg of targets) {
      if (!nextMap[seg.id]) {
        nextMap[seg.id] = translateKenyanJudicialTextToEnglish(seg.text_current, seg.language);
      }
    }
    setTranslationsBySegmentId(nextMap);
  };

  const handleDeleteRecording = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      notify('Please type DELETE to confirm permanent deletion.', 'warning');
      return;
    }
    if (!reviewer.trim()) {
      notify('Enter your reviewer name in the left panel first.', 'warning');
      return;
    }
    try {
      await ApiClient.deleteSession(recording.id, reviewer.trim(), 'DELETE');
      notify('Recording session permanently deleted.', 'success');
    } catch {}
    AppStorage.clearAll();
    onNavigateToUpload();
  };

  const filteredSegments = segments.filter((s) => {
    if (speakerFilter !== 'ALL' && s.speaker_label !== speakerFilter) return false;
    if (lowConfidenceOnly && s.confidence !== null && s.confidence >= 0.75) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const speakerInfo = resolveKenyanCourtSpeakerDisplay(s, segments, speakerRoles, participants);
      const translationText = translationsBySegmentId[s.id]?.officialEnglish?.toLowerCase() || '';
      if (
        !s.text_current.toLowerCase().includes(q) &&
        !speakerInfo.badgeLabel.toLowerCase().includes(q) &&
        !translationText.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const activeSegment =
    filteredSegments.find((s) => s.idx === selectedIdx) ||
    filteredSegments[0] ||
    undefined;
  const activePos = activeSegment
    ? filteredSegments.findIndex((s) => s.id === activeSegment.id)
    : -1;

  const selectedSegment = activeSegment || segments.find((s) => s.idx === selectedIdx);
  const selectedTranslation = selectedSegment
    ? translationsBySegmentId[selectedSegment.id] ||
      (showOfficialEnglishAll && needsOfficialEnglishTranslation(selectedSegment.text_current, selectedSegment.language)
        ? translateKenyanJudicialTextToEnglish(selectedSegment.text_current, selectedSegment.language)
        : null)
    : null;

  const formatTimestamp = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1);
    return `${m.toString().padStart(2, '0')}:${parseFloat(s) < 10 ? '0' : ''}${s}`;
  };

  const stepFilteredPassage = (delta: number) => {
    if (filteredSegments.length === 0) return;
    const base = activePos >= 0 ? activePos : 0;
    const nextPos = Math.max(0, Math.min(filteredSegments.length - 1, base + delta));
    const nextSeg = filteredSegments[nextPos];
    if (nextSeg) setSelectedIdx(nextSeg.idx);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E8D9B8] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-bold text-[#78716C] uppercase tracking-wider">Recording</span>
            <h3 className="text-lg font-bold text-[#0B3D2C] truncate">{recording.filename}</h3>
          </div>
          <div className="text-sm text-[#57534E] tabular-nums">
            Duration: <strong>{recording.duration_sec.toFixed(1)}s</strong>
          </div>
        </div>

        <div>
          <div className="mb-2 text-sm font-bold text-[#0B3D2C]">Master Audio Recording ({recording.filename})</div>
          <audio
            controls
            className="w-full h-11"
            src={ApiClient.getAudioStreamUrl(recording)}
            onLoadedData={() => setAudioError(false)}
            onError={() => setAudioError(true)}
          />
          {audioError && (
            <p className="text-sm text-[#B45309] mt-1">
              Audio preview stream is unavailable or pending local audio playback.
            </p>
          )}
        </div>

        <div className="pt-1 border-t border-[#E8D9B8]/60 flex items-center justify-between gap-2">
          <span className="text-xs text-[#78716C]">Audio stream and session management</span>
          <button
            type="button"
            onClick={() => setShowDeleteExpander(!showDeleteExpander)}
            aria-label={showDeleteExpander ? 'Hide deletion controls' : 'Delete recording and files'}
            title={showDeleteExpander ? 'Hide deletion controls' : 'Delete recording and files'}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center p-2 text-[#B91C1C] hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {showDeleteExpander && (
          <div className="pt-2 space-y-2 text-sm">
            <p className="text-red-900 font-medium">
              Permanently removes this recording, its transcript, notes, and exported files.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                placeholder="Type DELETE to confirm"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="min-h-[44px] px-3 py-1.5 bg-white border border-red-300 text-sm w-full sm:w-60 focus:ring-1 focus:ring-red-600"
              />
              <button
                type="button"
                onClick={handleDeleteRecording}
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                className={`min-h-[44px] px-4 py-1.5 text-sm font-bold transition-colors ${
                  deleteConfirmText.trim().toUpperCase() === 'DELETE'
                    ? 'bg-[#B91C1C] text-white hover:bg-red-800'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                Delete permanently
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E8D9B8] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-[#0B3D2C]">Transcribe</h3>
            <p className="text-sm text-[#57534E]">
              Organize proceedings into Kenyan courtroom roles (Magistrate, Prosecutor, Complainant, Accused, Witnesses) and translate Kiswahili or Sheng into Official English.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTranscribe}
            disabled={isTranscribing}
            className={`min-h-[34px] px-3.5 py-1.5 font-bold text-xs transition-colors whitespace-nowrap shrink-0 ${
              isTranscribing ? 'bg-gray-300 text-gray-600 cursor-wait' : 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
            }`}
          >
            {isTranscribing ? 'Transcribing Audio...' : segments.length > 0 ? 'Retranscribe Recording' : 'Transcribe Recording'}
          </button>
        </div>

        {segments.length > 0 && (
          <div className="text-sm font-semibold text-[#137333]">
            Transcription complete - courtroom roles, timestamps, and bilingual text ready for verification.
          </div>
        )}
      </div>

      {segments.length > 0 ? (
        <div className="space-y-6">
          <div className="text-sm text-[#0B3D2C]">
            <strong>Safeguard:</strong> Verbatim Kiswahili, Sheng, and English testimony is preserved unaltered. Official English translations appear separately for clarity.
          </div>

          <div className="bg-white border border-[#E8D9B8] p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="courtroom-participant-filter"
                  className="text-xs font-bold text-[#78716C] uppercase tracking-wider block mb-1.5"
                >
                  Courtroom Participant Filter
                </label>
                <select
                  id="courtroom-participant-filter"
                  value={speakerFilter}
                  onChange={(e) => {
                    const nextFilter = e.target.value;
                    setSpeakerFilter(nextFilter);
                    const firstMatch = segments.find((s) => nextFilter === 'ALL' || s.speaker_label === nextFilter);
                    if (firstMatch) setSelectedIdx(firstMatch.idx);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
                >
                  <option value="ALL">All Courtroom Roles ({segments.length})</option>
                  {speakerDirectory.map((spk) => (
                    <option key={spk.speakerKey} value={spk.speakerKey}>
                      {spk.filterLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="transcribe-search-input"
                  className="text-xs font-bold text-[#78716C] uppercase tracking-wider block mb-1.5"
                >
                  Search Transcript
                </label>
                <input
                  id="transcribe-search-input"
                  type="text"
                  placeholder="Search verbatim transcript, role, or English..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-1.5 bg-white border border-[#C9A86A] text-sm focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1 flex-wrap">
              {nonEnglishSegmentsCount > 0 && (
                <button
                  type="button"
                  onClick={handleToggleAllTranslations}
                  aria-pressed={showOfficialEnglishAll}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-bold border transition-colors ${
                    showOfficialEnglishAll
                      ? 'bg-[#0B3D2C] text-[#FAF7F0] border-[#0B3D2C]'
                      : 'bg-white text-[#0B3D2C] border-[#C9A86A] hover:bg-[#E8D9B8]/50'
                  }`}
                >
                  <Languages className="w-4 h-4 shrink-0" />
                  <span>
                    {showOfficialEnglishAll
                      ? 'Hide Official English'
                      : `Translate Swahili / Sheng (${nonEnglishSegmentsCount})`}
                  </span>
                </button>
              )}
              <label className="flex items-center gap-2 text-sm font-medium text-[#1F2A24] cursor-pointer sm:ml-auto min-h-[44px]">
                <input
                  type="checkbox"
                  checked={lowConfidenceOnly}
                  onChange={(e) => setLowConfidenceOnly(e.target.checked)}
                  className="w-4 h-4 text-[#0B3D2C]"
                />
                <span>Needs clarity check only</span>
              </label>
              <span className="text-xs text-[#78716C] font-mono tabular-nums">
                {filteredSegments.length} of {segments.length} passages
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {filteredSegments.length === 0 ? (
                <div className="bg-white border border-[#E8D9B8] p-6 text-center text-sm text-[#57534E]">
                  No transcript passages match the selected courtroom role or search filter.
                </div>
              ) : (
                <>
                  <div className="bg-white border border-[#E8D9B8] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <label
                          htmlFor="transcribe-passage-select"
                          className="text-xs font-bold text-[#78716C] uppercase tracking-wider block mb-1.5"
                        >
                          Select Passage ({activePos + 1} of {filteredSegments.length})
                        </label>
                        <select
                          id="transcribe-passage-select"
                          value={activeSegment ? String(activeSegment.idx) : ''}
                          onChange={(e) => setSelectedIdx(Number(e.target.value))}
                          className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
                        >
                          {filteredSegments.map((seg) => {
                            const spk = resolveKenyanCourtSpeakerDisplay(
                              seg,
                              segments,
                              speakerRoles,
                              participants
                            );
                            const snippet =
                              seg.text_current.length > 48
                                ? `${seg.text_current.slice(0, 48)}...`
                                : seg.text_current;
                            return (
                              <option key={seg.id} value={String(seg.idx)}>
                                #{seg.idx} · {spk.badgeLabel} ({formatTimestamp(seg.start_sec)}) — {snippet}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => stepFilteredPassage(-1)}
                          disabled={activePos <= 0}
                          aria-label="Previous passage"
                          className="min-h-[44px] px-3 inline-flex items-center gap-1 bg-white border border-[#C9A86A] text-[#0B3D2C] text-xs font-bold hover:bg-[#FAF7F0] disabled:opacity-40"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Previous</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => stepFilteredPassage(1)}
                          disabled={activePos < 0 || activePos >= filteredSegments.length - 1}
                          aria-label="Next passage"
                          className="min-h-[44px] px-3.5 inline-flex items-center gap-1 bg-[#0B3D2C] text-[#FAF7F0] text-xs font-bold hover:bg-[#082E21] disabled:opacity-40"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {activeSegment && (() => {
                    const speakerDisplay = resolveKenyanCourtSpeakerDisplay(
                      activeSegment,
                      segments,
                      speakerRoles,
                      participants
                    );
                    const badgeStyle = getSpeakerBadgeStyle(speakerDisplay.roleKey);
                    const confStyle = formatConfidence(activeSegment.confidence);
                    const isNonEnglish = needsOfficialEnglishTranslation(
                      activeSegment.text_current,
                      activeSegment.language
                    );
                    const translation =
                      translationsBySegmentId[activeSegment.id] ||
                      (showOfficialEnglishAll && isNonEnglish
                        ? translateKenyanJudicialTextToEnglish(
                            activeSegment.text_current,
                            activeSegment.language
                          )
                        : null);

                    return (
                      <div className="bg-white border border-[#0B3D2C] border-l-4 border-l-[#C9A86A] p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="px-2.5 py-1 text-xs font-bold truncate"
                              style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.text }}
                              title={speakerDisplay.detailHeading}
                            >
                              {speakerDisplay.badgeLabel}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-[#57534E] shrink-0">
                              [{formatTimestamp(activeSegment.start_sec)} - {formatTimestamp(activeSegment.end_sec)}]
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isNonEnglish && (
                              <button
                                type="button"
                                onClick={() => handleTranslateSegment(activeSegment)}
                                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-[#FAF7F0] border border-[#C9A86A] text-[#0B3D2C] hover:bg-[#E8D9B8]/70"
                              >
                                <Languages className="w-3.5 h-3.5 shrink-0" />
                                <span>Official English</span>
                              </button>
                            )}
                            <span
                              className="text-xs font-semibold px-2 py-0.5"
                              style={{ color: confStyle.color, backgroundColor: `${confStyle.color}15` }}
                            >
                              {confStyle.label}
                            </span>
                          </div>
                        </div>

                        <p className="text-sm text-[#1F2A24] leading-relaxed">
                          {activeSegment.text_current}
                        </p>

                        {translation && (
                          <div className="mt-2 pl-3 border-l-2 border-[#C9A86A] text-sm text-[#0B3D2C] leading-relaxed">
                            <span className="font-bold uppercase text-[11px] tracking-wider text-[#8A6D2F] mr-1.5">
                              Official English:
                            </span>
                            <span>{translation.officialEnglish}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            <SegmentDetailPanel
              segment={selectedSegment}
              allSegments={segments}
              speakerRoles={speakerRoles}
              participants={participants}
              translation={selectedTranslation}
              isTranslating={
                selectedSegment !== undefined && translatingSegmentId === selectedSegment.id
              }
              onTranslateSegment={handleTranslateSegment}
              onNavigateToReview={onNavigateToReview}
            />
          </div>
        </div>
      ) : (
        <div className="text-center py-10 space-y-3">
          <h4 className="text-lg font-bold text-[#0B3D2C]">No transcript yet</h4>
          <p className="text-sm text-[#57534E] max-w-sm mx-auto">
            Press "Transcribe Recording" above to generate speaker turns and timestamps.
          </p>
        </div>
      )}
    </div>
  );
};
