import React from 'react';
import { Mic } from 'lucide-react';
import { LiveTurn } from '../../types';

interface LiveFeedProps {
  turns: LiveTurn[];
  partialText: string;
  formatElapsed: (sec: number) => string;
}

export const LiveFeed: React.FC<LiveFeedProps> = ({ turns, partialText, formatElapsed }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#0B3D2C]">
          Progressive Speech Recognition Feed
        </h3>
        <span className="text-xs text-[#78716C] font-mono tabular-nums">
          {turns.length} turns recorded
        </span>
      </div>

      <div className="min-h-[160px] max-h-[350px] overflow-y-auto space-y-4">
        {turns.length === 0 && !partialText ? (
          <div className="text-center py-10 text-base text-[#78716C] space-y-2">
            <Mic className="w-7 h-7 text-[#C9A86A] mx-auto" />
            <p>Transcription turns will appear progressively as courtroom speech is detected.</p>
          </div>
        ) : (
          <>
            {turns.map((turn, i) => (
              <div key={i} className="text-base space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0B3D2C] text-base">
                    {turn.speaker}
                  </span>
                  <span className="text-xs text-[#78716C] font-mono tabular-nums">
                    {formatElapsed(turn.start_s)} - {formatElapsed(turn.end_s)}
                  </span>
                </div>
                <p className="text-[#1F2A24] leading-relaxed">{turn.text}</p>
              </div>
            ))}

            {partialText && (
              <div className="text-base space-y-1">
                <div className="text-amber-800 text-xs font-bold uppercase tracking-wider">
                  Transcribing live speech...
                </div>
                <p className="text-[#1F2A24] italic">{partialText}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

