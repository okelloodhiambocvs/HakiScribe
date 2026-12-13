import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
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
  { id: 'UNIDENTIFIED', label: 'Unidentified speaker' },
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

  const activeSegment =
    visibleSegments.find((seg) => seg.idx === selectedIdx) ||
    visibleSegments[0] ||
    null;
  const activePos = activeSegment
    ? visibleSegments.findIndex((seg) => seg.id === activeSegment.id)
    : -1;

  const stepVisible = (delta: number) => {
    if (visibleSegments.length === 0) return;
    const base = activePos >= 0 ? activePos : 0;
    const nextPos = Math.max(0, Math.min(visibleSegments.length - 1, base + delta));
    const nextSeg = visibleSegments[nextPos];
    if (nextSeg) onSelectSegment(nextSeg.idx);
  };

  return (
    <div className="bg-white border border-[#E8D9B8] p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-[#0B3D2C]">
          Hearing Segments ({segments.length})
        </h3>
        <span className="text-xs text-[#78716C] tabular-nums">
          {visibleSegments.length} matching
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <label
            htmlFor="review-segment-status-filter"
            className="block text-xs font-bold text-[#78716C] uppercase tracking-wider mb-1"
          >
            Filter by Status
          </label>
          <select
            id="review-segment-status-filter"
            aria-label="Filter passages by review status"
            value={filter}
            onChange={(e) => {
              const nextFilter = e.target.value as ReviewFilter;
              setFilter(nextFilter);
              const firstMatch = segments.find((seg) => {
                const entry = states.get(seg.id);
                if (!entry) return true;
                if (nextFilter === 'NEEDS_REVIEW') return entry.state.status === 'NEEDS_REVIEW';
                if (nextFilter === 'CLEARED') return entry.state.status === 'CLEARED';
                if (nextFilter === 'UNIDENTIFIED') return !entry.resolved.identified;
                return true;
              });
              if (firstMatch) onSelectSegment(firstMatch.idx);
            }}
            className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({counts[opt.id]})
              </option>
            ))}
          </select>
        </div>

        {visibleSegments.length > 0 && (
          <div className="space-y-2">
            <label
              htmlFor="review-segment-selector"
              className="block text-xs font-bold text-[#78716C] uppercase tracking-wider"
            >
              Select Passage ({activePos + 1} of {visibleSegments.length})
            </label>
            <select
              id="review-segment-selector"
              aria-label="Select hearing passage"
              value={activeSegment ? String(activeSegment.idx) : ''}
              onChange={(e) => onSelectSegment(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            >
              {visibleSegments.map((seg) => {
                const entry = states.get(seg.id);
                const label = entry?.courtDisplay.badgeLabel || entry?.resolved.heading || seg.speaker;
                const statusText = entry?.state.status === 'NEEDS_REVIEW' ? 'Needs review' : 'Cleared';
                return (
                  <option key={seg.id} value={String(seg.idx)}>
                    Passage #{seg.idx} · {label} ({seg.start_sec.toFixed(1)}s) — {statusText}
                  </option>
                );
              })}
            </select>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepVisible(-1)}
                disabled={activePos <= 0}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-white border border-[#C9A86A] text-[#0B3D2C] text-xs font-bold hover:bg-[#FAF7F0] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => stepVisible(1)}
                disabled={activePos < 0 || activePos >= visibleSegments.length - 1}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-[#0B3D2C] text-[#FAF7F0] text-xs font-bold hover:bg-[#082E21] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2 lg:max-h-[700px] lg:overflow-y-auto pr-1">
        {visibleSegments.length === 0 ? (
          <p className="text-sm text-gray-500 italic py-4 text-center">
            No passages match this filter.
          </p>
        ) : (
          activeSegment && (() => {
            const entry = states.get(activeSegment.id);
            const isEdited = activeSegment.text_current !== activeSegment.text_original;
            const needsReview = entry?.state.status === 'NEEDS_REVIEW';
            const warningBadges = entry?.warningBadges || [];
            const previewSpans = entry?.previewSpans || [];

            return (
              <div className="p-3.5 text-sm border border-[#0B3D2C] border-l-4 border-l-[#C9A86A] bg-[#FAF7F0] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-bold text-sm text-[#0B3D2C] truncate"
                    title={entry?.resolved.heading}
                  >
                    {entry?.courtDisplay.badgeLabel || entry?.resolved.heading || activeSegment.speaker}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-[#78716C] shrink-0">
                    {activeSegment.start_sec.toFixed(1)}s - {activeSegment.end_sec.toFixed(1)}s
                  </span>
                </div>

                <p className="text-sm text-[#1F2A24] leading-relaxed">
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
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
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

                <div className="flex items-center justify-between pt-1 text-xs">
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
                  <span className="text-[#78716C] font-mono tabular-nums shrink-0">
                    Passage #{activeSegment.idx}
                  </span>
                </div>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
};

