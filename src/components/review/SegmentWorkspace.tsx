import React, { useState, useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { CourtParticipant, Recording, Segment, SpeakerRoleMapping } from '../../types';
import { resolveSegmentSpeaker } from '../../../shared/participants';
import { extractKenyanGlossaryMatches, formatLanguageLabel, detectSegmentLanguage } from '../../../shared/language';
import { ApiClient } from '../../services/apiClient';

interface SegmentWorkspaceProps {
  segment: Segment;
  recording: Recording;
  hasReviewer: boolean;
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  onSaveEdit: (newText: string, reason: string) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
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
  onSaveEdit,
  onNotify,
}) => {
  const [editText, setEditText] = useState(segment.text_current);
  const [editReason, setEditReason] = useState('');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setEditText(segment.text_current);
    setEditReason('');
    setValidationError(null);
  }, [segment.id, segment.text_current]);

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleJumpToPassage = () => {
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

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-[#0B3D2C]">
              Segment #{segment.idx} - Audio Passage Review
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleJumpToPassage}
              aria-label={`Play from ${segment.start_sec.toFixed(1)}s`}
              title={`Jump to ${segment.start_sec.toFixed(1)}s`}
              className="p-1.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono tabular-nums text-[#78716C]">
              {segment.start_sec.toFixed(1)}s - {segment.end_sec.toFixed(1)}s
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`text-base font-bold ${
              resolved.identified ? 'text-emerald-900' : 'text-[#B91C1C]'
            }`}
          >
            {resolved.heading}
          </div>
          <span className="text-xs font-semibold text-[#57534E]">
            Detected Language: {formatLanguageLabel(detectedLang)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <audio
            ref={audioRef}
            controls
            className="w-full sm:flex-1 h-9"
            src={ApiClient.getAudioStreamUrl(recording)}
          />

          <div className="flex items-center gap-1 text-xs font-bold text-[#78716C]">
            <span className="px-1 text-[#0B3D2C]">Speed:</span>
            {[0.75, 1.0, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleRateChange(rate)}
                className={`px-2 py-1 transition-colors ${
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
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Dual-Pane Transcript Verification Desk
          </h3>
          {isModifiedFromOriginal && (
            <span className="text-xs font-bold uppercase tracking-wider text-[#0B3D2C]">
              [Human Corrected]
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-base">
          <div className="space-y-1.5">
            <label className="flex items-center justify-between font-bold text-[#78716C] uppercase text-xs">
              <span>Initial Transcript (Immutable)</span>
              <span className="text-xs font-mono text-[#78716C]">Read-only</span>
            </label>
            <div className="py-2 text-stone-700 italic min-h-[84px] text-base leading-relaxed select-text font-serif">
              "{segment.text_original}"
            </div>
            <p className="text-xs text-[#78716C]">
              Locked into the immutable audit ledger. Preserved for appeals and verification.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center justify-between font-bold text-[#0B3D2C] uppercase text-xs">
              <span>Current Verified Record (Editable)</span>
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
              className="w-full p-3 bg-white border border-[#C9A86A] text-[#1F2A24] text-base leading-relaxed focus:ring-1 focus:ring-[#0B3D2C] focus:outline-none resize-none font-sans"
              placeholder="Edit transcript text..."
              aria-label="Verified transcript text"
            />
            <p className="text-xs text-[#78716C]">
              Modifications are saved with full before/after diffs and mandatory reviewer attribution.
            </p>
          </div>
        </div>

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
          <div className="text-sm font-mono space-y-1">
            <span className="text-[#78716C] block font-bold text-xs uppercase tracking-wider">
              Audit Diff: Original vs Current Record
            </span>
            <div className="text-[#B91C1C] leading-normal">
              - {segment.text_original}
            </div>
            <div className="text-[#137333] leading-normal">
              + {editText}
            </div>
          </div>
        )}

        {validationError && (
          <div className="text-base font-medium text-[#B45309]">
            {validationError}
          </div>
        )}

        <div className="pt-1 space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-bold text-[#0B3D2C]">
              Mandatory Edit Reason <span className="text-[#B91C1C]">*</span>
            </label>
            <span className="text-xs text-[#78716C]">Required for judicial compliance</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={!hasReviewer}
                onClick={() => {
                  setEditReason(preset);
                  setValidationError(null);
                }}
                className={`text-xs px-2.5 py-1 transition-colors ${
                  editReason === preset
                    ? 'bg-[#0B3D2C] text-[#FAF7F0] font-semibold'
                    : 'bg-[#E8D9B8]/60 hover:bg-[#E8D9B8] text-[#1F2A24]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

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
              className="grow px-3 py-2 text-sm bg-white border border-[#C9A86A] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={!hasReviewer || !editReason.trim() || !isDirty}
              className={`px-5 py-2 font-bold text-sm transition-colors whitespace-nowrap ${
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
              Enter your reviewer name in the left panel to unlock transcript editing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

