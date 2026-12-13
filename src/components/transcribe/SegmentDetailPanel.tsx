import React from 'react';
import { CourtParticipant, Segment, SpeakerRoleMapping } from '../../types';
import { resolveSegmentSpeaker } from '../../../shared/participants';
import { formatLanguageLabel } from '../../../shared/language';

interface SegmentDetailPanelProps {
  segment: Segment | undefined;
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  onNavigateToReview: () => void;
}

export const SegmentDetailPanel: React.FC<SegmentDetailPanelProps> = ({
  segment,
  speakerRoles,
  participants,
  onNavigateToReview,
}) => {
  const heading = segment
    ? resolveSegmentSpeaker(segment.speaker_label, speakerRoles, participants).heading
    : null;

  return (
    <div className="self-start lg:sticky lg:top-4 space-y-4 bg-white border border-[#E8D9B8] p-4 sm:p-5">
      <h4 className="text-lg font-bold text-[#0B3D2C] flex items-center justify-between gap-2">
        <span>Selected Segment Detail</span>
        {segment && (
          <span className="text-xs text-[#78716C] font-mono tabular-nums">
            Segment #{segment.idx}
          </span>
        )}
      </h4>

      {segment ? (
        <div className="space-y-3 text-base">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2">
              <span className="text-[#78716C] block">Speaker</span>
              <strong className="text-[#0B3D2C]">{heading}</strong>
            </div>
            <div>
              <span className="text-[#78716C] block">Diarization Label</span>
              <strong className="text-[#0B3D2C] font-mono text-xs">{segment.speaker_label}</strong>
            </div>
            <div>
              <span className="text-[#78716C] block">Language</span>
              <strong className="text-[#0B3D2C]">{formatLanguageLabel(segment.language)}</strong>
            </div>
            <div>
              <span className="text-[#78716C] block">Timestamps</span>
              <strong className="text-[#0B3D2C] tabular-nums">
                {segment.start_sec.toFixed(1)}s - {segment.end_sec.toFixed(1)}s
              </strong>
            </div>
            <div>
              <span className="text-[#78716C] block">Confidence</span>
              <strong className="text-[#0B3D2C] tabular-nums">
                {segment.confidence === null ? 'NULL (Voice API standard)' : segment.confidence}
              </strong>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#78716C] uppercase mb-1">
              Initial Transcript (Immutable)
            </label>
            <div className="text-base text-gray-700 italic leading-relaxed">
              "{segment.text_original}"
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B3D2C] uppercase mb-1">
              Current Text (Read-only in transcribe view)
            </label>
            <div className="text-base font-medium text-[#1F2A24] leading-relaxed">
              "{segment.text_current}"
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onNavigateToReview}
              className="w-full min-h-[44px] py-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] font-bold text-sm transition-colors"
            >
              Open in Review Desk to Edit
            </button>
            <p className="text-sm text-gray-500 text-center mt-1.5">
              Every edit requires a reason and is saved to the audit log.
            </p>
          </div>
        </div>
      ) : (
        <p className="text-base text-gray-500">Select any segment to inspect details.</p>
      )}
    </div>
  );
};
