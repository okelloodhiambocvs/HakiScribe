import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Correction, CourtParticipant, Flag, Recording, Segment, SpeakerRoleMapping } from '../types';
import { SegmentList } from '../components/review/SegmentList';
import { SegmentWorkspace } from '../components/review/SegmentWorkspace';
import { FlagList } from '../components/review/FlagList';
import { ParticipantRegistry } from '../components/review/ParticipantRegistry';
import { SpeakerParticipantAssigner } from '../components/review/SpeakerParticipantAssigner';
import { CorrectionHistory } from '../components/review/CorrectionHistory';
import { AudioWaveformScrubBar } from '../components/review/AudioWaveformScrubBar';
import { useReviewActions } from '../hooks/useReviewActions';
import { useWaveformAudioSync } from '../hooks/useWaveformAudioSync';

interface ReviewViewProps {
  reviewer: string;
  recording: Recording | null;
  segments: Segment[];
  onSegmentsChange: (segments: Segment[]) => void;
  flags: Flag[];
  onFlagsChange: (flags: Flag[]) => void;
  corrections: Correction[];
  onCorrectionsChange: (corrections: Correction[]) => void;
  speakerRoles: SpeakerRoleMapping[];
  onSpeakerRolesChange: (roles: SpeakerRoleMapping[]) => void;
  participants: CourtParticipant[];
  onParticipantsChange: (participants: CourtParticipant[]) => void;
  onNavigateToUpload: () => void;
  onNavigateToTranscribe: () => void;
  onNavigateToExport?: () => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({
  reviewer,
  recording,
  segments,
  onSegmentsChange,
  flags,
  onFlagsChange,
  corrections,
  onCorrectionsChange,
  speakerRoles,
  onSpeakerRolesChange,
  participants,
  onParticipantsChange,
  onNavigateToUpload,
  onNavigateToTranscribe,
  onNavigateToExport,
  onNotify,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [mobilePane, setMobilePane] = useState<'segments' | 'desk'>('desk');
  const [deskTab, setDeskTab] = useState<'flags' | 'speakers' | 'history'>('flags');
  const [isEditingDirty, setIsEditingDirty] = useState(false);

  const selectedSegmentCandidate =
    segments.find((s) => s.idx === selectedIdx) || (segments.length > 0 ? segments[0] : null);

  const audioSync = useWaveformAudioSync({
    recording,
    segments,
    selectedSegment: selectedSegmentCandidate,
    isEditingDirty,
    onSyncSegmentIdx: setSelectedIdx,
  });

  const notify = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    if (onNotify) onNotify(msg, type);
  };

  const actions = useReviewActions({
    reviewer,
    recording,
    segments,
    flags,
    corrections,
    speakerRoles,
    participants,
    onSegmentsChange,
    onFlagsChange,
    onCorrectionsChange,
    onSpeakerRolesChange,
    onParticipantsChange,
    notify,
  });

  if (!recording) {
    return (
      <div className="text-center py-12 space-y-3">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No recording session loaded</h3>
        <p className="text-sm text-[#57534E]">Upload or record court hearing audio before review.</p>
        <button
          type="button"
          onClick={onNavigateToUpload}
          className="min-h-[44px] px-5 py-2.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
        >
          Go to Audio Ingestion
        </button>
      </div>
    );
  }

  if (segments.length === 0) {
    return (
      <div className="text-center py-12 space-y-3">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No transcript available</h3>
        <p className="text-sm text-[#57534E]">Run speech recognition and diarization to generate segments.</p>
        <button
          type="button"
          onClick={onNavigateToTranscribe}
          className="min-h-[44px] px-5 py-2.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
        >
          Go to Transcription
        </button>
      </div>
    );
  }

  const hasReviewer = Boolean(reviewer.trim());
  const selectedSegment = segments.find((s) => s.idx === selectedIdx) || segments[0];
  const currentPos = Math.max(0, segments.findIndex((s) => s.id === selectedSegment.id));
  const unresolvedFlags = flags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');
  const openCount = flags.filter((f) => f.status === 'OPEN').length;

  const unresolvedBySegment: Record<number, Flag[]> = {};
  unresolvedFlags.forEach((f) => {
    if (!unresolvedBySegment[f.segment_idx]) unresolvedBySegment[f.segment_idx] = [];
    unresolvedBySegment[f.segment_idx].push(f);
  });
  const unresolvedSegmentIndices = Object.keys(unresolvedBySegment).map(Number).sort((a, b) => a - b);

  const segmentFlags = flags.filter((f) => f.segment_id === selectedSegment.id);
  const segmentHistory = corrections.filter((c) => c.segment_id === selectedSegment.id);
  const currentRoleMapping = speakerRoles.find((r) => r.speaker_label === selectedSegment.speaker_label);

  const stepSegment = (delta: number) => {
    const nextPos = Math.max(0, Math.min(segments.length - 1, currentPos + delta));
    const nextSeg = segments[nextPos];
    if (nextSeg) {
      audioSync.jumpToSegment(nextSeg, false);
    }
  };

  const handleSelectSegmentIdx = (idx: number, openDeskOnMobile = false) => {
    const target = segments.find((s) => s.idx === idx);
    if (target) {
      audioSync.jumpToSegment(target, false);
    } else {
      setSelectedIdx(idx);
    }
    if (openDeskOnMobile) {
      setMobilePane('desk');
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-[#0B3D2C]">Transcript Review Desk</h2>
          <p className="text-sm text-[#57534E] mt-1 break-words tabular-nums">
            File: <strong>{recording.filename}</strong> · Reviewer:{' '}
            <strong>{reviewer || 'Unassigned'}</strong> · Duration:{' '}
            <strong>{recording.duration_sec.toFixed(1)}s</strong>
            {actions.isRunningAiReview && (
              <span className="ml-2 text-[#B45309] font-semibold">Checking transcript...</span>
            )}
          </p>
        </div>

        {onNavigateToExport && (
          <button
            type="button"
            onClick={onNavigateToExport}
            className="min-h-[34px] px-3.5 py-1.5 text-xs font-bold bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] transition-colors self-start md:self-auto whitespace-nowrap"
          >
            Proceed to Export Draft
          </button>
        )}
      </div>

      {actions.aiReviewSummary && (
        <div className="text-sm font-semibold text-emerald-900">
          Review check complete: <strong>{actions.aiReviewSummary.created}</strong> passage
          {actions.aiReviewSummary.created === 1 ? '' : 's'} flagged for verification.
        </div>
      )}

      {unresolvedSegmentIndices.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <label
            htmlFor="review-open-flags-jump"
            className="font-bold text-[#0B3D2C] text-sm shrink-0"
          >
            Open Flags ({openCount}):
          </label>
          <select
            id="review-open-flags-jump"
            aria-label="Jump to passage with open flags"
            value={unresolvedSegmentIndices.includes(selectedIdx) ? String(selectedIdx) : ''}
            onChange={(e) => {
              if (e.target.value !== '') {
                handleSelectSegmentIdx(Number(e.target.value), true);
              }
            }}
            className="w-full sm:w-80 min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
          >
            {!unresolvedSegmentIndices.includes(selectedIdx) && (
              <option value="">Jump to a flagged passage...</option>
            )}
            {unresolvedSegmentIndices.map((idx) => (
              <option key={idx} value={String(idx)}>
                Passage #{idx} ({unresolvedBySegment[idx].length} open flag{unresolvedBySegment[idx].length === 1 ? '' : 's'})
              </option>
            ))}
          </select>
        </div>
      )}

      <AudioWaveformScrubBar
        peaks={audioSync.peaks}
        segments={segments}
        selectedSegment={selectedSegment}
        currentTime={audioSync.currentTime}
        duration={audioSync.duration}
        isPlaying={audioSync.isPlaying}
        autoFollow={audioSync.autoFollow}
        onToggleAutoFollow={() => audioSync.setAutoFollow((prev) => !prev)}
        onTogglePlay={audioSync.togglePlay}
        onSeek={(timeSec) => audioSync.seekTo(timeSec, true)}
        onJumpToActiveSegment={() => audioSync.jumpToSegment(selectedSegment, true)}
      />

      {/* Mobile Pane Switcher & Segment Prev/Next Stepper */}
      <div className="lg:hidden sticky top-14 z-20 bg-[#FAF7F0]/95 backdrop-blur-sm border-y border-[#E8D9B8] py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMobilePane('segments')}
            className={`min-h-[44px] px-3 text-xs font-bold transition-colors ${
              mobilePane === 'segments' ? 'bg-[#0B3D2C] text-white' : 'bg-[#E8D9B8]/70 text-[#0B3D2C]'
            }`}
          >
            Segments ({segments.length})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('desk')}
            className={`min-h-[44px] px-3 text-xs font-bold transition-colors tabular-nums ${
              mobilePane === 'desk' ? 'bg-[#0B3D2C] text-white' : 'bg-[#E8D9B8]/70 text-[#0B3D2C]'
            }`}
          >
            Desk · Seg #{selectedSegment.idx}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepSegment(-1)}
            disabled={currentPos === 0}
            aria-label="Previous segment"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white border border-[#C9A86A] text-[#0B3D2C] disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono tabular-nums px-1.5 text-[#57534E]">
            {currentPos + 1}/{segments.length}
          </span>
          <button
            type="button"
            onClick={() => stepSegment(1)}
            disabled={currentPos >= segments.length - 1}
            aria-label="Next segment"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white border border-[#C9A86A] text-[#0B3D2C] disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0">
        <div className={`lg:col-span-5 min-w-0 ${mobilePane === 'segments' ? 'block' : 'hidden lg:block'}`}>
          <SegmentList
            segments={segments}
            selectedIdx={selectedIdx}
            onSelectSegment={(idx) => handleSelectSegmentIdx(idx, true)}
            flags={flags}
            corrections={corrections}
            speakerRoles={speakerRoles}
            participants={participants}
          />
        </div>

        <div className={`lg:col-span-7 space-y-5 min-w-0 ${mobilePane === 'desk' ? 'block' : 'hidden lg:block'}`}>
          <div className="bg-white border border-[#E8D9B8] p-4 sm:p-5">
            <SegmentWorkspace
              segment={selectedSegment}
              recording={recording}
              hasReviewer={hasReviewer}
              speakerRoles={speakerRoles}
              participants={participants}
              flags={segmentFlags}
              onSaveEdit={(newText, reason) => actions.handleSaveTextEdit(selectedSegment, newText, reason)}
              onNotify={onNotify}
              externalAudioRef={audioSync.audioRef}
              playbackRate={audioSync.playbackRate}
              onRateChange={audioSync.setRate}
              onJumpToPassage={() => audioSync.jumpToSegment(selectedSegment, true)}
              audioHandlers={audioSync.bindAudioHandlers}
              onDirtyChange={setIsEditingDirty}
            />
          </div>

          <section className="bg-white border border-[#E8D9B8]" aria-label="Verification sub-panels">
            <div
              role="tablist"
              aria-label="Review desk verification panels"
              className="flex flex-wrap border-b border-[#E8D9B8] bg-[#FAF7F0]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={deskTab === 'flags'}
                onClick={() => setDeskTab('flags')}
                className={`min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors border-b-2 whitespace-nowrap tabular-nums ${
                  deskTab === 'flags'
                    ? 'border-[#0B3D2C] bg-white text-[#0B3D2C]'
                    : 'border-transparent text-[#57534E] hover:text-[#0B3D2C]'
                }`}
              >
                Flags &amp; Guardrails ({segmentFlags.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deskTab === 'speakers'}
                onClick={() => setDeskTab('speakers')}
                className={`min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors border-b-2 whitespace-nowrap tabular-nums ${
                  deskTab === 'speakers'
                    ? 'border-[#0B3D2C] bg-white text-[#0B3D2C]'
                    : 'border-transparent text-[#57534E] hover:text-[#0B3D2C]'
                }`}
              >
                Speakers &amp; Participants ({participants.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deskTab === 'history'}
                onClick={() => setDeskTab('history')}
                className={`min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors border-b-2 whitespace-nowrap tabular-nums ${
                  deskTab === 'history'
                    ? 'border-[#0B3D2C] bg-white text-[#0B3D2C]'
                    : 'border-transparent text-[#57534E] hover:text-[#0B3D2C]'
                }`}
              >
                Audit History ({segmentHistory.length})
              </button>
            </div>

            <div className="p-4 sm:p-5">
              {deskTab === 'flags' && (
                <FlagList
                  flags={segmentFlags}
                  hasReviewer={hasReviewer}
                  onDecideFlag={actions.handleDecideFlag}
                  onNotify={onNotify}
                />
              )}

              {deskTab === 'speakers' && (
                <div className="space-y-6">
                  <SpeakerParticipantAssigner
                    key={selectedSegment.speaker_label}
                    segment={selectedSegment}
                    participants={participants}
                    speakerRoles={speakerRoles}
                    currentRoleMapping={currentRoleMapping}
                    hasReviewer={hasReviewer}
                    onAssign={actions.handleAssignSpeaker}
                    onNotify={onNotify}
                  />
                  <div className="border-t border-[#E8D9B8] pt-5">
                    <ParticipantRegistry
                      participants={participants}
                      hasReviewer={hasReviewer}
                      onRegister={actions.handleRegisterParticipant}
                      onVerify={actions.handleVerifyParticipant}
                      onDelete={actions.handleDeleteParticipant}
                      onNotify={onNotify}
                    />
                  </div>
                </div>
              )}

              {deskTab === 'history' && (
                <CorrectionHistory corrections={segmentHistory} />
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
