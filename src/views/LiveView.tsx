import React from 'react';
import { ArrowLeft, Mic } from 'lucide-react';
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
    <div className="space-y-6">
      {/* Compact Dashboard-style Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#0B3D2C]">Live Courtroom Microphone</h2>
          <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
            Real-time streaming speech recognition with turn diarization and instant transcription.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`text-xs font-bold uppercase tracking-wider ${
              status === 'recording'
                ? 'text-[#B91C1C]'
                : status === 'transcribing'
                ? 'text-amber-800'
                : status === 'completed'
                ? 'text-emerald-800'
                : 'text-stone-600'
            }`}
          >
            Status: {status}
          </span>
          <button
            type="button"
            onClick={onBackToWorkflow}
            aria-label="Back to workflow"
            title="Back to workflow"
            className="min-h-[34px] px-3 py-1.5 inline-flex items-center gap-1.5 bg-white hover:bg-[#FAF7F0] border border-[#E8D9B8] text-[#0B3D2C] font-bold text-xs transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>
      </div>

      {/* 12-Column Audio Ingestion Layout */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {status === 'recording' || status === 'paused' || status === 'transcribing' ? (
            <div className="bg-white border border-[#E8D9B8] px-4 py-3">
              <LiveMeter
                elapsedSec={elapsedSec}
                audioLevel={audioLevel}
                turnCount={turns.length}
                formatElapsed={formatElapsed}
              />
            </div>
          ) : (
            <div
              className={`border-2 border-dashed px-4 py-3.5 text-center transition-colors ${
                status === 'completed'
                  ? 'border-[#137333] bg-emerald-50/20'
                  : status === 'failed'
                  ? 'border-[#B91C1C] bg-red-50/20'
                  : 'border-[#C9A86A] bg-white/60'
              }`}
            >
              <div className="flex flex-col items-center justify-center gap-1 min-h-[44px]">
                <span className="inline-flex items-center justify-center gap-1.5">
                  <Mic className="w-4 h-4 text-[#0B3D2C] shrink-0" />
                  <span className="font-bold text-sm text-[#0B3D2C]">
                    {status === 'completed'
                      ? `Capture complete (${turns.length} turns recorded)`
                      : status === 'connecting'
                      ? 'Connecting courtroom microphone...'
                      : 'Ready for live courtroom microphone capture'}
                  </span>
                </span>
                <span className="text-[11px] leading-tight text-[#78716C]">
                  ({connectionNote})
                </span>
              </div>
            </div>
          )}

          {status === 'idle' && (
            <div>
              <label className="flex items-start gap-2.5 cursor-pointer select-none min-h-[44px] py-1">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 shrink-0 text-[#0B3D2C] focus:ring-[#C9A86A] border-[#C9A86A]"
                />
                <span className="text-sm font-semibold text-[#0B3D2C] leading-snug">
                  I confirm that court participants have been notified and consented to recording.
                </span>
              </label>
            </div>
          )}

          {errorMessage && (
            <div className="text-sm text-[#B91C1C] font-semibold">
              {errorMessage}
            </div>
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

          <div className="bg-white border border-[#E8D9B8] p-5">
            <LiveFeed turns={turns} partialText={partialText} formatElapsed={formatElapsed} />
          </div>
        </div>

        <aside className="lg:col-span-5 bg-white border border-[#E8D9B8] p-5 space-y-4 text-sm text-[#57534E] leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#0B3D2C]">Statutory Consent &amp; Safeguards</h3>
            <p>
              Live transcription processes verbal audio in real time. In compliance with Kenyan judicial ethics, consent must be secured from all active participants before recording.
            </p>
          </div>

          <div className="pt-3 border-t border-[#E8D9B8]/70 space-y-1.5">
            <h3 className="text-sm font-bold text-[#0B3D2C]">Live Capture &amp; Verification</h3>
            <ul className="list-disc pl-4 space-y-1">
              <li>Audio streams in real time with automatic turn diarization and partial speech preview.</li>
              <li>Captured audio and transcript turns transfer directly to the Review Desk for verification.</li>
              <li>Connection state: {connectionNote}</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
