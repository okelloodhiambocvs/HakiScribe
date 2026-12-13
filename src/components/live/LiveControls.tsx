import React from 'react';
import { Mic, Pause, Square, Play, RotateCcw } from 'lucide-react';

interface LiveControlsProps {
  status: string;
  consent: boolean;
  reviewer: string;
  isProcessing: boolean;
  turnCount: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onTransfer: () => void;
  onReset: () => void;
}

export const LiveControls: React.FC<LiveControlsProps> = ({
  status,
  consent,
  reviewer,
  isProcessing,
  turnCount,
  onStart,
  onPause,
  onResume,
  onStop,
  onTransfer,
  onReset,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {status === 'idle' && (
        <button
          type="button"
          disabled={!consent || !reviewer.trim() || isProcessing}
          onClick={onStart}
          aria-label={isProcessing ? 'Requesting Microphone Access' : 'Start Live Microphone Recording'}
          title={isProcessing ? 'Requesting Microphone Access...' : 'Start Live Microphone Recording'}
          className={`min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 font-bold text-xs transition-colors ${
            consent && reviewer.trim() && !isProcessing
              ? 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
              : 'bg-stone-200 text-stone-400 cursor-not-allowed'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>{isProcessing ? 'Requesting Access...' : 'Start Live Recording'}</span>
        </button>
      )}

      {(status === 'recording' || status === 'transcribing') && (
        <>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Recording"
            title="Pause Recording"
            className="min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] font-bold text-xs transition-colors"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop Recording"
            title="Stop Recording"
            className="min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-[#B91C1C] hover:bg-red-800 text-white font-bold text-xs transition-colors"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop Session</span>
          </button>
        </>
      )}

      {status === 'paused' && (
        <>
          <button
            type="button"
            onClick={onResume}
            aria-label="Resume Recording"
            title="Resume Recording"
            className="min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] font-bold text-xs transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Conclude Session"
            title="Conclude Session"
            className="min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-[#B91C1C] hover:bg-red-800 text-white font-bold text-xs transition-colors"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Conclude Session</span>
          </button>
        </>
      )}

      {status === 'completed' && (
        <>
          <button
            type="button"
            onClick={onTransfer}
            className="min-h-[34px] px-3.5 py-1.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-xs font-bold transition-colors"
          >
            Transfer {turnCount} Turns to Review Desk
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Start New Session"
            title="Start New Session"
            className="min-h-[34px] px-3 py-1.5 inline-flex items-center gap-1.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#1F2A24] font-semibold text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Session</span>
          </button>
        </>
      )}

      {status === 'failed' && (
        <button
          type="button"
          onClick={onReset}
          aria-label="Retry Microphone Setup"
          title="Retry Microphone Setup"
          className="min-h-[34px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] font-bold text-xs transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry Setup</span>
        </button>
      )}
    </div>
  );
};
