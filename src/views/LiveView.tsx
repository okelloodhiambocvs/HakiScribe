import React from 'react';
import { Mic, ArrowLeft } from 'lucide-react';
import { Recording, Segment } from '../types';
import { LiveMeter } from '../components/live/LiveMeter';
import { LiveFeed } from '../components/live/LiveFeed';
import { LiveControls } from '../components/live/LiveControls';
import { useLiveAudioCapture } from '../hooks/useLiveAudioCapture';

interface LiveViewProps {
  reviewer: string;
  onBackToWorkflow: () => void;
  onLoadLiveRecording: (recording: Recording, segments: Segment[]) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const LiveView: React.FC<LiveViewProps> = ({
  reviewer,
  onBackToWorkflow,
  onLoadLiveRecording,
  onNotify,
}) => {
  const {
    consent,
    setConsent,
    status,
    elapsedSec,
    turns,
    partialText,
    connectionNote,
    errorMessage,
    isProcessing,
    audioLevel,
    handleStart,
    handlePause,
    handleResume,
    handleStop,
    handleTransferToReview,
    handleReset,
  } = useLiveAudioCapture({ reviewer, onLoadLiveRecording, onNotify });

  const formatElapsed = (sec: number) => {
    const total = Math.max(0, Math.floor(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackToWorkflow}
            aria-label="Back to workflow"
            title="Back to workflow"
            className="min-h-[44px] inline-flex items-center gap-2 px-2 -ml-2 text-[#0B3D2C] hover:text-[#C9A86A] transition-colors mb-1 font-bold text-sm"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
          <h2 className="text-2xl font-bold text-[#0B3D2C] flex items-center gap-2">
            <Mic className="w-5 h-5 text-[#C9A86A] shrink-0" />
            <span>Live Courtroom Microphone Capture</span>
          </h2>
          <p className="text-base text-[#57534E] mt-1 leading-relaxed">
            Real-time streaming speech recognition with turn diarization and instant transcription.
          </p>
        </div>

        <div className="flex items-center">
          <div
            className={`text-sm font-bold uppercase tracking-wider ${
              status === 'recording'
                ? 'text-[#B91C1C]'
                : status === 'transcribing'
                ? 'text-amber-800'
                : status === 'completed'
                ? 'text-emerald-800'
                : 'text-stone-700'
            }`}
          >
            Status: {status}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="text-base text-[#B91C1C] font-semibold">Error: {errorMessage}</div>
      )}

      <div className="space-y-5">
        {status === 'idle' && (
          <div className="text-base space-y-3">
            <div className="font-bold text-[#0B3D2C] text-base">
              Statutory Consent and Privacy Notice
            </div>
            <p className="text-[#1F2A24] leading-relaxed max-w-3xl">
              Live transcription processes verbal audio in real time. In compliance with Kenyan judicial ethics, consent must be secured from all active participants before recording.
            </p>
            <label className="flex items-center gap-3 font-bold text-[#0B3D2C] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="w-5 h-5 text-[#0B3D2C] focus:ring-[#C9A86A] shrink-0"
              />
              <span>I confirm that court participants have been notified and consented to recording</span>
            </label>
          </div>
        )}

        {(status === 'recording' || status === 'paused' || status === 'transcribing') && (
          <LiveMeter
            elapsedSec={elapsedSec}
            audioLevel={audioLevel}
            turnCount={turns.length}
            formatElapsed={formatElapsed}
          />
        )}

        <LiveControls
          status={status}
          consent={consent}
          reviewer={reviewer}
          isProcessing={isProcessing}
          turnCount={turns.length}
          onStart={handleStart}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          onTransfer={handleTransferToReview}
          onReset={handleReset}
        />

        <div className="text-base text-[#78716C]">{connectionNote}</div>
      </div>

      <LiveFeed turns={turns} partialText={partialText} formatElapsed={formatElapsed} />
    </div>
  );
};
