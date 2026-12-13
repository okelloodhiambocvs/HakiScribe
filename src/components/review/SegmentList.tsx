import React, { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Correction, CourtParticipant, Flag, Segment, SpeakerRoleMapping } from '../../types';
import { resolveSegmentSpeaker } from '../../../shared/participants';
import { computeReviewState } from '../../../shared/reviewState';
import {
  getSegmentWarningBadges,
  SegmentWarningBadge,
  tokenizeTranscriptHighlights,
} from '../../utils/transcriptHighlights';
import { resolveKenyanCourtSpeakerDisplay } from '../../utils/kenyanCourtSpeakers';

interface SegmentListProps {
  segments: Segment[];
  selectedIdx: number;
  onSelectSegment: (idx: number) => void;
  flags: Flag[];
  corrections: Correction[];
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
}

type ReviewFilter = 'ALL' | 'NEEDS_REVIEW' | 'CLEARED' | 'UNIDENTIFIED';

const FILTER_OPTIONS: { id: ReviewFilter; label: string }[] = [
  { id: 'ALL', label: 'All passages' },
  { id: 'NEEDS_REVIEW', label: 'Needs review' },
  { id: 'CLEARED', label: 'Cleared' },
  { id: 'UNIDENTIFIED', label: 'Unidentified' },
];

const BADGE_TONE_CLASSES: Record<SegmentWarningBadge['tone'], string> = {
  danger: 'bg-red-50 text-[#991B1B] border-red-300',
  warning: 'bg-amber-50 text-[#92400E] border-amber-300',
  info: 'bg-emerald-50 text-[#0B3D2C] border-emerald-300',
};

export const SegmentList: React.FC<SegmentListProps> = ({
  segments,
  selectedIdx,
  onSelectSegment,
  flags,
  corrections,
  speakerRoles,
  participants,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>('ALL');

  const states = useMemo(() => {
    return new Map(
      segments.map((seg) => {
        const resolved = resolveSegmentSpeaker(seg.speaker_label, speakerRoles, participants);
        const state = computeReviewState({
          segmentId: seg.id,
          segmentIdx: seg.idx,
          textCurrent: seg.text_current,
          confidence: seg.confidence,
          flags,
          corrections: corrections.filter((c) => c.segment_id === seg.id),
          speakerIdentified: resolved.identified,
          speakerIdentityReason: resolved.identified ? null : 'Speaker identity not verified.',
        });
        const warningBadges = getSegmentWarningBadges({
          segment: seg,
          flags,
          speakerIdentified: resolved.identified,
        });
        const previewSpans = tokenizeTranscriptHighlights(seg.text_current, {
          confidence: seg.confidence,
        });
        const courtDisplay = resolveKenyanCourtSpeakerDisplay(
          seg,
          segments,
          speakerRoles,
          participants
        );
        return [seg.id, { resolved, state, warningBadges, previewSpans, courtDisplay }] as const;
      })
    );
  }, [segments, flags, corrections, speakerRoles, participants]);

  const counts = useMemo(() => {
    let needs = 0;
    let cleared = 0;
    let unidentified = 0;
    states.forEach(({ resolved, state }) => {
      if (state.status === 'NEEDS_REVIEW') needs += 1;
      else cleared += 1;
      if (!resolved.identified) unidentified += 1;
    });
    return { ALL: segments.length, NEEDS_REVIEW: needs, CLEARED: cleared, UNIDENTIFIED: unidentified };
  }, [states, segments.length]);

  const visibleSegments = segments.filter((seg) => {
    const entry = states.get(seg.id);
    if (!entry) return true;
    if (filter === 'NEEDS_REVIEW') return entry.state.status === 'NEEDS_REVIEW';
    if (filter === 'CLEARED') return entry.state.status === 'CLEARED';
    if (filter === 'UNIDENTIFIED') return !entry.resolved.identified;
    return true;
  });

  return (
    <div className="bg-white border border-[#E8D9B8] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-[#0B3D2C]">
          Hearing Segments ({segments.length})
        </h3>
        <span className="text-xs text-[#78716C]">Select to review</span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter segments by review state">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              aria-pressed={isActive}
              className={`min-h-[44px] px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                isActive
                  ? 'bg-[#0B3D2C] text-white'
                  : 'bg-[#FAF7F0] border border-[#E8D9B8] text-[#57534E] hover:bg-[#E8D9B8]/60'
              }`}
            >
              {opt.label} ({counts[opt.id]})
            </button>
          );
        })}
      </div>

      <div className="space-y-2 lg:max-h-[700px] lg:overflow-y-auto pr-1">
        {visibleSegments.length === 0 && (
          <p className="text-base text-gray-500 italic py-4 text-center">
            No passages match this filter.
          </p>
        )}
        {visibleSegments.map((seg) => {
          const entry = states.get(seg.id);
          const isSelected = seg.idx === selectedIdx;
          const isEdited = seg.text_current !== seg.text_original;
          const needsReview = entry?.state.status === 'NEEDS_REVIEW';
          const warningBadges = entry?.warningBadges || [];
          const previewSpans = entry?.previewSpans || [];

          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => onSelectSegment(seg.idx)}
              className={`w-full text-left min-h-[44px] p-3 text-base cursor-pointer transition-colors border ${
                isSelected
                  ? 'bg-[#FAF7F0] border-[#0B3D2C] border-l-4 border-l-[#C9A86A]'
                  : 'bg-white border-[#E8D9B8]/70 hover:bg-[#FAF7F0]/70'
              }`}
            >
              <div className="flex items-center justify-between mb-1 gap-2">
                <span
                  className="font-bold text-sm text-[#0B3D2C] truncate"
                  title={entry?.resolved.heading}
                >
                  {entry?.courtDisplay.badgeLabel || entry?.resolved.heading || seg.speaker}
                </span>
                <span className="font-mono tabular-nums text-xs text-[#78716C] shrink-0">
                  {seg.start_sec.toFixed(1)}s - {seg.end_sec.toFixed(1)}s
                </span>
              </div>

              <p className="text-sm sm:text-base text-[#1F2A24] line-clamp-2 leading-relaxed">
                {previewSpans.map((span, idx) => {
                  if (span.kind === 'low_confidence') {
                    return (
                      <mark
                        key={idx}
                        className="bg-red-100 text-red-950 border-b border-red-600 px-0.5 font-semibold"
                      >
                        {span.text}
                      </mark>
                    );
                  }
                  if (span.kind === 'sheng') {
                    return (
                      <mark
                        key={idx}
                        className="bg-amber-100 text-amber-950 border-b border-amber-600 px-0.5 font-semibold"
                      >
                        {span.text}
                      </mark>
                    );
                  }
                  return <span key={idx}>{span.text}</span>;
                })}
              </p>

              {warningBadges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {warningBadges.map((badge) => (
                    <span
                      key={badge.id}
                      className={`inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${BADGE_TONE_CLASSES[badge.tone]}`}
                    >
                      {badge.tone === 'danger' && <AlertTriangle className="w-3 h-3 shrink-0" />}
                      {badge.shortLabel}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between mt-2 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  {needsReview ? (
                    <span className="text-[#B91C1C] font-bold">NEEDS REVIEW</span>
                  ) : (
                    <span className="text-emerald-800 font-bold">
                      {entry?.state.verifiedByHuman ? 'CLEARED - HUMAN VERIFIED' : 'CLEARED'}
                    </span>
                  )}
                  {isEdited && <span className="text-[#7C2D12] font-bold">/ Edited</span>}
                </div>
                <span className="text-[#78716C] font-mono tabular-nums shrink-0">Seg #{seg.idx}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

