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
    <div className="flex flex-wrap items-center gap-3 pt-1">
      {status === 'idle' && (
        <button
          type="button"
          disabled={!consent || !reviewer.trim() || isProcessing}
          onClick={onStart}
          aria-label={isProcessing ? 'Requesting Microphone Access' : 'Start Live Microphone Recording'}
          title={isProcessing ? 'Requesting Microphone Access...' : 'Start Live Microphone Recording'}
          className={`p-3 transition-colors ${
            consent && reviewer.trim() && !isProcessing
              ? 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#C9A86A]'
              : 'bg-stone-200 text-stone-400 cursor-not-allowed'
          }`}
        >
          <Mic className="w-5 h-5" />
        </button>
      )}

      {(status === 'recording' || status === 'transcribing') && (
        <>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Recording"
            title="Pause Recording"
            className="p-2.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] transition-colors"
          >
            <Pause className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop Recording"
            title="Stop Recording"
            className="p-2.5 bg-[#B91C1C] hover:bg-red-800 text-white transition-colors"
          >
            <Square className="w-4 h-4" />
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
            className="p-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#C9A86A] transition-colors"
          >
            <Play className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Conclude Session"
            title="Conclude Session"
            className="p-2.5 bg-[#B91C1C] hover:bg-red-800 text-white transition-colors"
          >
            <Square className="w-4 h-4" />
          </button>
        </>
      )}

      {status === 'completed' && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTransfer}
            className="px-5 py-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors"
          >
            Transfer {turnCount} Turns to Review Desk
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Start New Session"
            title="Start New Session"
            className="p-2.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#1F2A24] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      )}

      {status === 'failed' && (
        <button
          type="button"
          onClick={onReset}
          aria-label="Retry Microphone Setup"
          title="Retry Microphone Setup"
          className="p-2.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

