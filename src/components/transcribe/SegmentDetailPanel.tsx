import React from 'react';
import { Languages } from 'lucide-react';
import { CourtParticipant, Segment, SpeakerRoleMapping } from '../../types';
import { formatLanguageLabel } from '../../../shared/language';
import { needsOfficialEnglishTranslation, TranslationResult } from '../../../shared/translator';
import { resolveKenyanCourtSpeakerDisplay } from '../../utils/kenyanCourtSpeakers';

interface SegmentDetailPanelProps {
  segment: Segment | undefined;
  allSegments: Segment[];
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  translation?: TranslationResult | null;
  isTranslating?: boolean;
  onTranslateSegment?: (segment: Segment) => void;
  onNavigateToReview: () => void;
}

export const SegmentDetailPanel: React.FC<SegmentDetailPanelProps> = ({
  segment,
  allSegments,
  speakerRoles,
  participants,
  translation,
  isTranslating = false,
  onTranslateSegment,
  onNavigateToReview,
}) => {
  const speakerDisplay = segment
    ? resolveKenyanCourtSpeakerDisplay(segment, allSegments, speakerRoles, participants)
    : null;

  const canTranslate = segment
    ? needsOfficialEnglishTranslation(segment.text_current, segment.language)
    : false;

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

      {segment && speakerDisplay ? (
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2">
              <span className="text-[#78716C] block">Courtroom Role &amp; Participant</span>
              <strong className="text-[#0B3D2C]">{speakerDisplay.detailHeading}</strong>
            </div>
            <div>
              <span className="text-[#78716C] block">Speaker Status</span>
              <strong
                className={`text-xs ${
                  speakerDisplay.isHumanVerified ? 'text-[#137333]' : 'text-[#8A6D2F]'
                }`}
              >
                {speakerDisplay.isHumanVerified
                  ? 'Verified in Review Desk'
                  : 'Suggested Role'}
              </strong>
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
              <span className="text-[#78716C] block">Audio Clarity</span>
              <strong className="text-[#0B3D2C] tabular-nums">
                {segment.confidence === null
                  ? 'Standard'
                  : segment.confidence >= 0.75
                  ? `Clear (${Math.round(segment.confidence * 100)}%)`
                  : `Check audio (${Math.round(segment.confidence * 100)}%)`}
              </strong>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#78716C] uppercase mb-1">
              Initial Transcript (Read-Only)
            </label>
            <div className="text-sm text-gray-700 italic leading-relaxed">
              "{segment.text_original}"
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B3D2C] uppercase mb-1">
              Current Verbatim Record
            </label>
            <div className="text-sm font-medium text-[#1F2A24] leading-relaxed">
              "{segment.text_current}"
            </div>
          </div>

          {canTranslate && (
            <div className="space-y-2 pt-1">
              {!translation && onTranslateSegment && (
                <button
                  type="button"
                  onClick={() => onTranslateSegment(segment)}
                  disabled={isTranslating}
                  className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#FAF7F0] border border-[#C9A86A] text-[#0B3D2C] hover:bg-[#E8D9B8]/60 font-bold text-xs transition-colors"
                >
                  <Languages className="w-4 h-4 shrink-0" />
                  <span>
                    {isTranslating
                      ? 'Translating to Official English...'
                      : 'Translate Swahili / Sheng to Official English'}
                  </span>
                </button>
              )}

              {translation && (
                <div className="p-3 bg-[#FAF7F0] border border-[#C9A86A] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0B3D2C]">
                      Official English Translation
                    </span>
                    <span className="text-[11px] text-[#78716C]">Verbatim preserved</span>
                  </div>
                  <p className="text-sm font-medium text-[#1F2A24] leading-relaxed">
                    "{translation.officialEnglish}"
                  </p>
                  {translation.notes.length > 0 && (
                    <p className="text-xs text-[#57534E] leading-snug">
                      {translation.notes[0]}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onNavigateToReview}
              className="w-full min-h-[34px] py-1.5 px-3 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] font-bold text-xs transition-colors"
            >
              Open in Review Desk to Edit
            </button>
            <p className="text-sm text-gray-500 text-center mt-1.5">
              Verify participant names and log mandatory edit reasons in the Review Desk.
            </p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-500">Select any segment to inspect details.</p>
      )}
    </div>
  );
};
