import React from 'react';
import { Mic } from 'lucide-react';

interface LiveMeterProps {
  elapsedSec: number;
  audioLevel: number;
  turnCount: number;
  formatElapsed: (sec: number) => string;
}

export const LiveMeter: React.FC<LiveMeterProps> = ({
  elapsedSec,
  audioLevel,
  turnCount,
  formatElapsed,
}) => {
  return (
    <div className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Mic className="w-5 h-5 text-[#0B3D2C]" />
        <div>
          <div className="text-[10px] text-[#78716C] font-bold uppercase tracking-wider">
            Session Duration
          </div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#0B3D2C]">
            {formatElapsed(elapsedSec)}
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-xs space-y-1">
        <div className="flex items-center justify-between text-[10px] text-[#57534E]">
          <span>Microphone Input Signal</span>
          <span className="font-mono tabular-nums">{audioLevel}%</span>
        </div>
        <div className="w-full bg-[#E8D9B8] h-2">
          <div
            className="bg-[#0B3D2C] h-full transition-all duration-75"
            style={{ width: `${audioLevel}%` }}
          />
        </div>
      </div>

      <div className="text-right">
        <div className="text-[10px] text-[#78716C] font-bold uppercase tracking-wider">
          Logged Turns
        </div>
        <div className="text-xl font-bold font-mono tabular-nums text-[#0B3D2C]">{turnCount}</div>
      </div>
    </div>
  );
};

