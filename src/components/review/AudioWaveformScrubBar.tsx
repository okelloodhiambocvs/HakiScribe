import React, { useRef, useState } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { Segment } from '../../types';
import {
  findSegmentAtTime,
  formatWaveformTime,
  ratioToSeekTime,
  timeToRatio,
} from '../../utils/waveform';

interface AudioWaveformScrubBarProps {
  peaks: number[];
  segments: Segment[];
  selectedSegment: Segment;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  autoFollow: boolean;
  onToggleAutoFollow: () => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onJumpToActiveSegment: () => void;
}

export const AudioWaveformScrubBar: React.FC<AudioWaveformScrubBarProps> = ({
  peaks,
  segments,
  selectedSegment,
  currentTime,
  duration,
  isPlaying,
  autoFollow,
  onToggleAutoFollow,
  onTogglePlay,
  onSeek,
  onJumpToActiveSegment,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  const playheadRatio = timeToRatio(currentTime, duration);
  const segStartRatio = timeToRatio(selectedSegment.start_sec, duration);
  const segEndRatio = Math.max(segStartRatio + 0.015, timeToRatio(selectedSegment.end_sec, duration));

  const getSeekTimeFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return currentTime;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return currentTime;
    const ratio = (clientX - rect.left) / rect.width;
    return ratioToSeekTime(ratio, duration);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture limitations
    }
    setIsDragging(true);
    onSeek(getSeekTimeFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = getSeekTimeFromClientX(e.clientX);
    setHoverTime(t);
    if (isDragging) {
      onSeek(t);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      onSeek(getSeekTimeFromClientX(e.clientX));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, currentTime - (e.shiftKey ? 5 : 1)));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(duration, currentTime + (e.shiftKey ? 5 : 1)));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(duration);
    } else if (e.key === ' ') {
      e.preventDefault();
      onTogglePlay();
    }
  };

  const previewSegment = hoverTime !== null ? findSegmentAtTime(segments, hoverTime) : null;

  return (
    <section
      aria-label="Synchronized audio waveform scrubber"
      data-testid="audio-waveform-scrub-bar"
      className="bg-white border border-[#C9A86A]/70 p-3 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause audio playback' : 'Play audio playback'}
            className="min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-xs font-bold transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onJumpToActiveSegment}
            aria-label={`Play segment ${selectedSegment.idx} from ${selectedSegment.start_sec.toFixed(1)}s`}
            className="min-h-[44px] px-3 flex items-center gap-1.5 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] text-xs font-bold transition-colors tabular-nums"
          >
            <SkipBack className="w-3.5 h-3.5" />
            <span>Play Seg #{selectedSegment.idx}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoFollow}
            aria-pressed={autoFollow}
            className={`min-h-[44px] px-3 text-xs font-semibold border transition-colors ${
              autoFollow
                ? 'border-[#0B3D2C] bg-[#0B3D2C]/5 text-[#0B3D2C]'
                : 'border-[#D6D3D1] text-[#57534E]'
            }`}
          >
            {autoFollow ? 'Sync Follow: On' : 'Sync Follow: Off'}
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#57534E]">
          <span>
            Active: <strong className="text-[#0B3D2C]">Seg #{selectedSegment.idx}</strong> ({selectedSegment.start_sec.toFixed(1)}s - {selectedSegment.end_sec.toFixed(1)}s)
          </span>
          <span className="font-bold text-[#0B3D2C]">
            {formatWaveformTime(currentTime)} / {formatWaveformTime(duration)}
          </span>
        </div>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Audio playback timeline waveform"
        aria-valuemin={0}
        aria-valuemax={Number(duration.toFixed(1))}
        aria-valuenow={Number(currentTime.toFixed(1))}
        aria-valuetext={`${formatWaveformTime(currentTime)} of ${formatWaveformTime(duration)}, Segment ${selectedSegment.idx}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setIsDragging(false)}
        onPointerLeave={() => {
          setHoverTime(null);
          setIsDragging(false);
        }}
        onKeyDown={handleKeyDown}
        className="relative h-16 sm:h-20 w-full bg-[#FAF7F0] border border-[#E8D9B8] px-1.5 py-2 cursor-pointer select-none touch-none focus:outline-none focus:ring-2 focus:ring-[#0B3D2C]"
      >
        {/* Active segment window band */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 bg-[#E8D9B8]/65 pointer-events-none transition-[left,width] duration-150"
          style={{
            left: `${(segStartRatio * 100).toFixed(2)}%`,
            width: `${Math.max(1.5, (segEndRatio - segStartRatio) * 100).toFixed(2)}%`,
          }}
        />

        {/* Segment start boundary ticks */}
        {segments.map((seg) => {
          const leftPct = timeToRatio(seg.start_sec, duration) * 100;
          const isSelected = seg.idx === selectedSegment.idx;
          return (
            <div
              key={seg.id}
              aria-hidden="true"
              className={`absolute top-0 bottom-0 w-px pointer-events-none ${
                isSelected ? 'bg-[#B45309]/80' : 'bg-[#0B3D2C]/15'
              }`}
              style={{ left: `${leftPct.toFixed(2)}%` }}
            />
          );
        })}

        {/* Waveform bars */}
        <div className="relative z-10 h-full w-full flex items-center gap-[2px]">
          {peaks.map((amp, i) => {
            const barRatio = (i + 0.5) / peaks.length;
            const isPlayed = barRatio <= playheadRatio;
            const inActiveSeg = barRatio >= segStartRatio && barRatio <= segEndRatio;
            return (
              <div
                key={i}
                className={`flex-1 min-w-[2px] transition-colors ${
                  isPlayed
                    ? 'bg-[#0B3D2C]'
                    : inActiveSeg
                    ? 'bg-[#C9A86A]'
                    : 'bg-[#D6CFC2]'
                }`}
                style={{ height: `${Math.round(amp * 100)}%` }}
              />
            );
          })}
        </div>

        {/* Playhead needle */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-0.5 bg-[#B91C1C] z-20 pointer-events-none"
          style={{ left: `${(playheadRatio * 100).toFixed(2)}%` }}
        />

        {hoverTime !== null && previewSegment && (
          <div
            aria-hidden="true"
            className="hidden sm:block absolute -top-7 px-2 py-0.5 bg-[#0B3D2C] text-[#FAF7F0] text-[11px] font-mono tabular-nums pointer-events-none -translate-x-1/2 whitespace-nowrap z-30"
            style={{ left: `${Math.min(92, Math.max(8, timeToRatio(hoverTime, duration) * 100)).toFixed(1)}%` }}
          >
            {formatWaveformTime(hoverTime)} · Seg #{previewSegment.idx}
          </div>
        )}
      </div>

      {/* Quick segment timestamp strip for touch/click jump */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#78716C]">
        <span>0:00.0</span>
        <span className="truncate text-center">
          Click or drag waveform to scrub audio and jump to matching transcript passage
        </span>
        <span>{formatWaveformTime(duration)}</span>
      </div>
    </section>
  );
};
