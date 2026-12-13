import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Languages, Play, ShieldAlert } from 'lucide-react';
import { CourtParticipant, Flag, Recording, Segment, SpeakerRoleMapping } from '../../types';
import { resolveSegmentSpeaker } from '../../../shared/participants';
import { extractKenyanGlossaryMatches, formatLanguageLabel, detectSegmentLanguage } from '../../../shared/language';
import { ApiClient } from '../../services/apiClient';
import {
  needsOfficialEnglishTranslation,
  translateKenyanJudicialTextToEnglish,
  TranslationResult,
} from '../../../shared/translator';
import {
  getSegmentWarningBadges,
  SegmentWarningBadge,
  tokenizeTranscriptHighlights,
} from '../../utils/transcriptHighlights';

interface SegmentAudioHandlers {
  onLoadedMetadata?: () => void;
  onTimeUpdate?: () => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onRateChange?: () => void;
}

interface SegmentWorkspaceProps {
  segment: Segment;
  recording: Recording;
  hasReviewer: boolean;
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  flags?: Flag[];
  onSaveEdit: (newText: string, reason: string) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  externalAudioRef?: React.RefObject<HTMLAudioElement | null>;
  playbackRate?: number;
  onRateChange?: (rate: number) => void;
  onJumpToPassage?: () => void;
  audioHandlers?: SegmentAudioHandlers;
  onDirtyChange?: (dirty: boolean) => void;
}

const PRESET_REASONS = [
  'Court honorific / title correction',
  'Statute section / case citation verify',
  'Code-switching Swahili or Sheng phrase verbatim',
  'Factual number, date, or bail term verify',
  'Speaker attribution correction',
];

export const SegmentWorkspace: React.FC<SegmentWorkspaceProps> = ({
  segment,
  recording,
  hasReviewer,
  speakerRoles,
  participants,
  flags = [],
  onSaveEdit,
  onNotify,
  externalAudioRef,
  playbackRate: controlledRate,
  onRateChange,
  onJumpToPassage,
  audioHandlers,
  onDirtyChange,
}) => {
  const [editText, setEditText] = useState(segment.text_current);
  const [editReason, setEditReason] = useState('');
  const [internalRate, setInternalRate] = useState<number>(1.0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [officialTranslation, setOfficialTranslation] = useState<TranslationResult | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const internalAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = externalAudioRef || internalAudioRef;
  const playbackRate = controlledRate ?? internalRate;

  useEffect(() => {
    setEditText(segment.text_current);
    setEditReason('');
    setValidationError(null);
    setOfficialTranslation(null);
  }, [segment.id, segment.text_current]);

  useEffect(() => {
    onDirtyChange?.(editText !== segment.text_current);
  }, [editText, segment.text_current, onDirtyChange]);

  const handleRateChange = (rate: number) => {
    if (onRateChange) {
      onRateChange(rate);
    } else {
      setInternalRate(rate);
      if (audioRef.current) {
        audioRef.current.playbackRate = rate;
      }
    }
  };

  const handleJumpToPassage = () => {
    if (onJumpToPassage) {
      onJumpToPassage();
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = segment.start_sec;
      audioRef.current.play().catch(() => {});
    }
  };

  const handleSave = () => {
    if (!hasReviewer) {
      const msg = 'Enter your reviewer name in the left panel before saving edits.';
      setValidationError(msg);
      if (onNotify) onNotify(msg, 'warning');
      return;
    }
    if (!editReason.trim()) {
      const msg = 'A mandatory reason is required for every judicial transcript edit.';
      setValidationError(msg);
      if (onNotify) onNotify(msg, 'warning');
      return;
    }
    if (editText === segment.text_current) {
      const msg = 'No textual changes detected in the segment.';
      setValidationError(msg);
      if (onNotify) onNotify(msg, 'info');
      return;
    }

    setValidationError(null);
    onSaveEdit(editText, editReason.trim());
    setEditReason('');
  };

  const isModifiedFromOriginal = editText !== segment.text_original;
  const isDirty = editText !== segment.text_current;
  const resolved = resolveSegmentSpeaker(segment.speaker_label, speakerRoles, participants);
  const detectedLang = segment.language && segment.language !== 'und'
    ? segment.language
    : detectSegmentLanguage(segment.text_current);
  const glossaryMatches = extractKenyanGlossaryMatches(segment.text_current);
  const supportsEnglishTranslation = needsOfficialEnglishTranslation(editText, detectedLang);

  const handleTranslateToOfficialEnglish = async () => {
    const instant = translateKenyanJudicialTextToEnglish(editText, detectedLang);
    setOfficialTranslation(instant);
    setIsTranslating(true);
    try {
      const result = await ApiClient.translateToOfficialEnglish(editText, detectedLang);
      setOfficialTranslation(result);
    } finally {
      setIsTranslating(false);
    }
  };

  const unclearEvidences = flags
    .filter((f) => f.segment_id === segment.id && f.flag_type === 'UNCLEAR_PASSAGE')
    .map((f) => f.evidence);

  const originalHighlightSpans = tokenizeTranscriptHighlights(segment.text_original, {
    confidence: segment.confidence,
    unclearEvidences,
  });

  const warningBadges = getSegmentWarningBadges({
    segment,
    flags,
    speakerIdentified: resolved.identified,
  });

  const badgeToneClasses: Record<SegmentWarningBadge['tone'], string> = {
    danger: 'bg-red-50 text-[#991B1B] border-red-300',
    warning: 'bg-amber-50 text-[#92400E] border-amber-300',
    info: 'bg-emerald-50 text-[#0B3D2C] border-emerald-300',
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-lg text-[#0B3D2C]">
              Passage #{segment.idx}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleJumpToPassage}
              aria-label={`Play from ${segment.start_sec.toFixed(1)}s`}
              title={`Jump to ${segment.start_sec.toFixed(1)}s`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] transition-colors"
            >
              <Play className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-[#78716C]">
              {segment.start_sec.toFixed(1)}s - {segment.end_sec.toFixed(1)}s
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`text-sm font-bold ${
              resolved.identified ? 'text-emerald-900' : 'text-[#B91C1C]'
            }`}
          >
            {resolved.heading}
          </div>
          <span className="text-xs font-semibold text-[#57534E]">
            Language: {formatLanguageLabel(detectedLang)}
          </span>
        </div>

        {warningBadges.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
            aria-label="Passage verification warning badges"
          >
            {warningBadges.map((badge) => (
              <span
                key={badge.id}
                className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] font-bold uppercase tracking-wider ${badgeToneClasses[badge.tone]}`}
              >
                {badge.tone === 'danger' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : badge.id === 'sheng_code_switch' || badge.id === 'kiswahili_mix' ? (
                  <Languages className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{badge.label}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <audio
            ref={audioRef}
            controls
            className="w-full sm:flex-1 h-11"
            src={ApiClient.getAudioStreamUrl(recording)}
            {...audioHandlers}
          />

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#78716C]">
            <span className="px-1 text-[#0B3D2C]">Speed:</span>
            {[0.75, 1.0, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleRateChange(rate)}
                className={`min-h-[44px] min-w-[44px] px-2.5 py-1 transition-colors tabular-nums ${
                  playbackRate === rate
                    ? 'bg-[#0B3D2C] text-white'
                    : 'bg-[#E8D9B8]/50 hover:bg-[#E8D9B8] text-[#1F2A24]'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Transcript Comparison &amp; Edit
          </h3>
          {isModifiedFromOriginal && (
            <span className="text-xs font-bold uppercase tracking-wider text-[#0B3D2C]">
              [Human Corrected]
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-1.5 min-w-0">
            <label className="flex items-center justify-between font-bold text-[#78716C] uppercase text-xs">
              <span>Original Transcript</span>
              <span className="text-xs text-[#78716C]">Read-only</span>
            </label>
            <div className="p-3 bg-[#FAF7F0] border border-[#E8D9B8] text-stone-800 min-h-[104px] text-sm leading-relaxed select-text font-serif break-words">
              "
              {originalHighlightSpans.map((span, idx) => {
                if (span.kind === 'low_confidence') {
                  return (
                    <mark
                      key={idx}
                      title={span.title}
                      className="bg-red-100 text-red-950 border-b-2 border-red-600 px-0.5 font-semibold"
                    >
                      {span.text}
                    </mark>
                  );
                }
                if (span.kind === 'sheng') {
                  return (
                    <mark
                      key={idx}
                      title={span.title}
                      className="bg-amber-100 text-amber-950 border-b-2 border-amber-600 px-0.5 font-semibold"
                    >
                      {span.text}
                    </mark>
                  );
                }
                if (span.kind === 'kiswahili') {
                  return (
                    <span
                      key={idx}
                      title={span.title}
                      className="bg-emerald-50 text-[#0B3D2C] border-b border-emerald-700/60 px-0.5 font-medium"
                    >
                      {span.text}
                    </span>
                  );
                }
                return <span key={idx}>{span.text}</span>;
              })}
              "
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#57534E] pt-0.5">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-red-200 border border-red-600 inline-block" />
                Low-confidence / unclear
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-amber-200 border border-amber-600 inline-block" />
                Sheng code-switch
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-emerald-100 border border-emerald-700 inline-block" />
                Kiswahili legal term
              </span>
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <label className="flex items-center justify-between font-bold text-[#0B3D2C] uppercase text-xs">
              <span>Verified Transcript (Editable)</span>
              {isDirty && (
                <span className="text-xs text-[#B45309] font-bold">Unsaved changes</span>
              )}
            </label>
            <textarea
              value={editText}
              onChange={(e) => {
                setEditText(e.target.value);
                setValidationError(null);
              }}
              disabled={!hasReviewer}
              rows={4}
              className="w-full p-3 bg-white border border-[#C9A86A] text-[#1F2A24] text-sm leading-relaxed focus:ring-1 focus:ring-[#0B3D2C] focus:outline-none resize-y font-sans"
              placeholder="Edit transcript text..."
              aria-label="Verified transcript text"
            />
            <p className="text-xs text-[#78716C]">
              Every change is saved with your name and reason for the court record.
            </p>
          </div>
        </div>

        {supportsEnglishTranslation && (
          <div className="space-y-2 py-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#0B3D2C]">
                Official English Translation (Swahili / Sheng)
              </span>
              <button
                type="button"
                onClick={handleTranslateToOfficialEnglish}
                disabled={isTranslating}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 bg-[#FAF7F0] border border-[#C9A86A] text-[#0B3D2C] hover:bg-[#E8D9B8]/60 text-xs font-bold transition-colors"
              >
                <Languages className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isTranslating
                    ? 'Translating...'
                    : officialTranslation
                    ? 'Refresh Official English'
                    : 'Translate to Official English'}
                </span>
              </button>
            </div>
            {officialTranslation && (
              <div className="p-3 bg-[#FAF7F0] border border-[#C9A86A] space-y-1">
                <p className="text-sm text-[#1F2A24] font-medium leading-relaxed">
                  "{officialTranslation.officialEnglish}"
                </p>
                <p className="text-xs text-[#78716C]">
                  Reference translation only - verbatim Kiswahili/Sheng record above remains intact.
                </p>
              </div>
            )}
          </div>
        )}

        {glossaryMatches.length > 0 && (
          <div className="py-2 text-sm space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[#0B3D2C]">
              Kiswahili &amp; Sheng Reference Notes (Verbatim Text Unchanged)
            </div>
            <ul className="space-y-0.5 text-[#1F2A24]">
              {glossaryMatches.map((gm, idx) => (
                <li key={`${gm.language}-${gm.term}-${idx}`}>
                  <strong className="text-[#0B3D2C]">"{gm.term}"</strong> ({gm.language === 'sheng' ? 'Sheng' : 'Kiswahili'}) - English: {gm.englishGloss}; Kiswahili: {gm.swahiliGloss}.
                </li>
              ))}
            </ul>
          </div>
        )}

        {isModifiedFromOriginal && (
          <div className="text-sm space-y-1 break-words bg-[#FAF7F0] border border-[#E8D9B8] p-3">
            <span className="text-[#78716C] block font-bold text-xs uppercase tracking-wider">
              Changes from Original Transcript
            </span>
            <div className="text-[#B91C1C] leading-normal">
              Original: {segment.text_original}
            </div>
            <div className="text-[#137333] leading-normal font-medium">
              Updated: {editText}
            </div>
          </div>
        )}

        {validationError && (
          <div className="text-sm font-medium text-[#B45309]">
            {validationError}
          </div>
        )}

        <div className="pt-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="edit-reason-preset" className="block text-sm font-bold text-[#0B3D2C]">
              Reason for Edit <span className="text-[#B91C1C]">*</span>
            </label>
            <span className="text-xs text-[#78716C]">Required for the official record</span>
          </div>

          <select
            id="edit-reason-preset"
            value={PRESET_REASONS.includes(editReason) ? editReason : ''}
            disabled={!hasReviewer}
            onChange={(e) => {
              if (e.target.value) {
                setEditReason(e.target.value);
                setValidationError(null);
              }
            }}
            className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C] disabled:opacity-60"
          >
            <option value="">Choose a common reason (or type your own below)...</option>
            {PRESET_REASONS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </select>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Or type custom reason (e.g. Verified plea from courtroom audio at 12.4s)..."
              value={editReason}
              onChange={(e) => {
                setEditReason(e.target.value);
                setValidationError(null);
              }}
              disabled={!hasReviewer}
              className="grow min-h-[44px] px-3 py-2 text-sm bg-white border border-[#C9A86A] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={!hasReviewer || !editReason.trim() || !isDirty}
              className={`min-h-[44px] w-full sm:w-auto px-5 py-2 font-bold text-sm transition-colors whitespace-nowrap ${
                hasReviewer && editReason.trim() && isDirty
                  ? 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
                  : 'bg-stone-200 text-stone-400 cursor-not-allowed'
              }`}
            >
              Save Correction
            </button>
          </div>

          {!hasReviewer && (
            <p className="text-sm text-[#B45309] font-medium">
              Enter your reviewer name in the menu or sidebar to unlock transcript editing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

