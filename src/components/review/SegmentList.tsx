import React, { useMemo, useState } from 'react';
import { Correction, CourtParticipant, Flag, Segment, SpeakerRoleMapping } from '../../types';
import { resolveSegmentSpeaker } from '../../../shared/participants';
import { computeReviewState } from '../../../shared/reviewState';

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
        return [seg.id, { resolved, state }] as const;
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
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
              className={`px-2.5 py-1 text-xs font-bold transition-colors ${
                isActive
                  ? 'bg-[#0B3D2C] text-white'
                  : 'bg-[#E8D9B8]/60 text-[#57534E] hover:bg-[#E8D9B8]'
              }`}
            >
              {opt.label} ({counts[opt.id]})
            </button>
          );
        })}
      </div>

      <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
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
          const reasons = entry?.state.reasons || [];

          return (
            <div
              key={seg.id}
              onClick={() => onSelectSegment(seg.idx)}
              className={`p-3 text-base cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#E8D9B8]/70'
                  : 'hover:bg-[#E8D9B8]/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="font-bold text-sm text-[#0B3D2C] truncate"
                    title={entry?.resolved.heading}
                  >
                    {entry?.resolved.heading || seg.speaker}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-xs text-gray-500 shrink-0">
                  {seg.start_sec.toFixed(1)}s - {seg.end_sec.toFixed(1)}s
                </span>
              </div>

              <p className="text-base text-[#1F2A24] line-clamp-2 leading-relaxed">
                {seg.text_current}
              </p>

              <div className="flex items-center justify-between mt-1.5 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  {needsReview ? (
                    <span className="text-[#B91C1C] font-bold">
                      NEEDS REVIEW
                    </span>
                  ) : (
                    <span className="text-emerald-800 font-bold">
                      {entry?.state.verifiedByHuman ? 'CLEARED - HUMAN VERIFIED' : 'CLEARED - NO ISSUES DETECTED'}
                    </span>
                  )}
                  {isEdited && (
                    <span className="text-[#7C2D12] font-bold">
                      / Edited
                    </span>
                  )}
                </div>
                <span className="text-gray-500 font-mono tabular-nums shrink-0">Seg #{seg.idx}</span>
              </div>

              {needsReview && reasons.length > 0 && (
                <p className="mt-1 text-xs text-[#B91C1C] font-medium leading-snug">
                  {reasons[0]}
                  {reasons.length > 1 ? ` (+${reasons.length - 1} more)` : ''}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

