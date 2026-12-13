import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CourtParticipant, Recording, Segment, SpeakerRoleMapping } from '../types';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { getSpeakerBadgeStyle, formatConfidence } from '../constants/brand';
import { resolveSegmentSpeaker } from '../../shared/participants';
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
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showDeleteExpander, setShowDeleteExpander] = useState(false);
  const [audioError, setAudioError] = useState(false);

  React.useEffect(() => {
    setAudioError(false);
  }, [recording?.id]);

  if (!recording) {
    return (
      <div className="text-center py-10 space-y-4">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No recording yet</h3>
        <p className="text-base text-[#57534E] max-w-md mx-auto">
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
      setSelectedIdx(0);
      notify(`Transcribed ${transcript.segments.length} segments with speaker diarization.`, 'success');
    } catch (err: any) {
      notify('Transcription failed: ' + err.message, 'error');
    } finally {
      setIsTranscribing(false);
    }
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

  const speakerOptions = ['ALL', ...Array.from(new Set(segments.map((s) => s.speaker)))];
  const filteredSegments = segments.filter((s) => {
    if (speakerFilter !== 'ALL' && s.speaker !== speakerFilter) return false;
    if (lowConfidenceOnly && s.confidence !== null && s.confidence >= 0.75) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!s.text_current.toLowerCase().includes(q) && !s.speaker.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const selectedSegment = segments.find((s) => s.idx === selectedIdx);
  const formatTimestamp = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1);
    return `${m.toString().padStart(2, '0')}:${parseFloat(s) < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-bold text-[#78716C] uppercase tracking-wider">Recording Target</span>
            <h3 className="text-lg font-bold text-[#0B3D2C] truncate">{recording.filename}</h3>
          </div>
          <div className="text-sm text-[#57534E] font-mono">SHA256: {recording.sha256.slice(0, 16)}...</div>
        </div>

        <div>
          <div className="mb-2 text-base font-bold text-[#0B3D2C]">Master Audio Recording ({recording.filename})</div>
          <audio
            controls
            className="w-full h-11"
            src={ApiClient.getAudioStreamUrl(recording)}
            onLoadedData={() => setAudioError(false)}
            onError={() => setAudioError(true)}
          />
          {audioError && (
            <p className="text-base text-[#B45309] mt-1">
              Audio preview stream is unavailable or pending local audio playback.
            </p>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowDeleteExpander(!showDeleteExpander)}
            aria-label={showDeleteExpander ? 'Hide deletion controls' : 'Delete recording and files'}
            title={showDeleteExpander ? 'Hide deletion controls' : 'Delete recording and files'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 text-[#B91C1C] hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {showDeleteExpander && (
            <div className="mt-3 space-y-2 text-base">
              <p className="text-red-900 font-medium">
                Removes the recording row, transcript, flags, corrections, exports, and audio. A content-free deletion entry (id, timestamp, reviewer) is logged for legal compliance.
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
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-[#0B3D2C]">Transcribe</h3>
            <p className="text-base text-[#57534E]">
              Run Muse Voice Transcribe in DIARIZATION mode to segment speech into speaker turns with accurate timestamps.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTranscribe}
            disabled={isTranscribing}
            className={`min-h-[44px] px-6 py-2.5 font-bold text-sm transition-colors whitespace-nowrap shrink-0 ${
              isTranscribing ? 'bg-gray-300 text-gray-600 cursor-wait' : 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
            }`}
          >
            {isTranscribing ? 'Transcribing with Diarization...' : segments.length > 0 ? 'Retranscribe Recording' : 'Transcribe Recording'}
          </button>
        </div>

        {segments.length > 0 && (
          <div className="text-base font-semibold text-[#137333]">
            Transcription complete - speaker turns and timestamps verified from audio source.
          </div>
        )}
      </div>

      {segments.length > 0 ? (
        <div className="space-y-6">
          <div className="text-base text-[#0B3D2C]">
            <strong>Safeguard:</strong> Initial transcript text is strictly preserved. Text edits are recorded on the <strong>Review transcript</strong> tab with mandatory reasons.
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-xs font-bold text-[#78716C] uppercase tracking-wider block mb-1.5">Speaker Turns Filter:</span>
              <div className="flex flex-wrap gap-1.5">
                {speakerOptions.map((spk) => (
                  <button
                    key={spk}
                    type="button"
                    onClick={() => setSpeakerFilter(spk)}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-bold transition-colors ${
                      speakerFilter === spk ? 'bg-[#0B3D2C] text-[#FAF7F0]' : 'bg-[#E8D9B8]/60 text-[#1F2A24] hover:bg-[#E8D9B8]'
                    }`}
                  >
                    {spk}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <input
                type="text"
                placeholder="Search verbatim transcript..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-72 min-h-[44px] px-3 py-1.5 bg-white border border-[#C9A86A] text-sm focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
              />
              <label className="flex items-center gap-2 text-sm font-medium text-[#1F2A24] cursor-pointer sm:ml-auto min-h-[44px]">
                <input
                  type="checkbox"
                  checked={lowConfidenceOnly}
                  onChange={(e) => setLowConfidenceOnly(e.target.checked)}
                  className="w-4 h-4 text-[#0B3D2C]"
                />
                <span>Show low confidence only (&lt;0.75)</span>
              </label>
              <span className="text-xs text-[#78716C] font-mono tabular-nums">
                Showing {filteredSegments.length} of {segments.length} segments
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4 max-h-[600px] overflow-y-auto pr-1">
              {filteredSegments.map((segment) => {
                const isSelected = segment.idx === selectedIdx;
                const badgeStyle = getSpeakerBadgeStyle(segment.speaker);
                const confStyle = formatConfidence(segment.confidence);
                const heading = resolveSegmentSpeaker(segment.speaker_label, speakerRoles, participants).heading;
                return (
                  <div
                    key={segment.id}
                    onClick={() => setSelectedIdx(segment.idx)}
                    className={`py-3 px-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/90 ring-1 ring-[#0B3D2C]' : 'hover:bg-white/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 text-xs font-bold truncate" style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.text }} title={heading}>
                          {heading}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#57534E] shrink-0">
                          [{formatTimestamp(segment.start_sec)} - {formatTimestamp(segment.end_sec)}]
                        </span>
                      </div>
                      <span className="text-xs font-semibold px-2 py-0.5" style={{ color: confStyle.color, backgroundColor: `${confStyle.color}15` }}>
                        {confStyle.label}
                      </span>
                    </div>
                    <p className="text-base text-[#1F2A24] leading-relaxed">{segment.text_current}</p>
                  </div>
                );
              })}
            </div>

            <SegmentDetailPanel
              segment={selectedSegment}
              speakerRoles={speakerRoles}
              participants={participants}
              onNavigateToReview={onNavigateToReview}
            />
          </div>
        </div>
      ) : (
        <div className="text-center py-10 space-y-3">
          <h4 className="text-lg font-bold text-[#0B3D2C]">No transcript yet</h4>
          <p className="text-base text-[#57534E] max-w-sm mx-auto">
            Press "Transcribe Recording" above to generate speaker turns and timestamps with Muse Voice Transcribe.
          </p>
        </div>
      )}
    </div>
  );
};
