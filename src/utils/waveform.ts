import { Segment } from '../types';

export function formatWaveformTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function clampSeekTime(timeSec: number, durationSec: number): number {
  if (!Number.isFinite(timeSec) || timeSec < 0) return 0;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.max(0, Math.min(durationSec, timeSec));
}

export function ratioToSeekTime(ratio: number, durationSec: number): number {
  const clampedRatio = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return clampSeekTime(clampedRatio * Math.max(0, durationSec), durationSec);
}

export function timeToRatio(timeSec: number, durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.max(0, Math.min(1, (Number.isFinite(timeSec) ? timeSec : 0) / durationSec));
}

export function findSegmentAtTime(segments: Segment[], timeSec: number): Segment | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  const t = Number.isFinite(timeSec) ? timeSec : 0;

  const exact = segments.find((s) => t >= s.start_sec && t <= s.end_sec);
  if (exact) return exact;

  // Closest segment within small inter-turn pause, or overall nearest segment
  let best = segments[0];
  let bestDist = Infinity;
  for (const s of segments) {
    const dist = t < s.start_sec ? s.start_sec - t : t > s.end_sec ? t - s.end_sec : 0;
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  }
  return best;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates deterministic speech-envelope waveform bars aligned to segment timestamps
 * so the scrub bar renders immediately even before Web Audio PCM decoding completes.
 */
export function generateSegmentAwareWaveform(
  seedKey: string,
  durationSec: number,
  segments: Segment[],
  barCount = 72
): number[] {
  const safeCount = Math.max(12, Math.min(200, Math.trunc(barCount)));
  const effectiveDuration = Math.max(
    1,
    durationSec || segments[segments.length - 1]?.end_sec || 1
  );
  let seed = hashSeed(seedKey || 'hakiscribe-audio');

  const nextRand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  const peaks: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    const barCenterSec = ((i + 0.5) / safeCount) * effectiveDuration;
    const activeSeg = segments.find((s) => barCenterSec >= s.start_sec && barCenterSec <= s.end_sec);
    const jitter = nextRand();

    if (activeSeg) {
      // Speech syllable cadence inside an active courtroom turn
      const span = Math.max(0.2, activeSeg.end_sec - activeSeg.start_sec);
      const localPhase = ((barCenterSec - activeSeg.start_sec) / span) * Math.PI;
      const envelope = 0.55 + 0.45 * Math.sin(localPhase);
      const amp = Math.min(0.98, Math.max(0.28, 0.32 + envelope * 0.44 + jitter * 0.22));
      peaks.push(Number(amp.toFixed(3)));
    } else {
      // Quiet ambient court noise floor between speaker turns
      const floorAmp = 0.12 + jitter * 0.12;
      peaks.push(Number(floorAmp.toFixed(3)));
    }
  }

  return peaks;
}

/**
 * Computes normalized bar amplitudes [0.1..1.0] from decoded PCM AudioBuffer channel data.
 */
export function extractPeaksFromChannelData(channelData: Float32Array, barCount = 72): number[] {
  const safeCount = Math.max(12, Math.min(200, Math.trunc(barCount)));
  if (!channelData || channelData.length === 0) {
    return Array.from({ length: safeCount }, () => 0.2);
  }

  const blockSize = Math.max(1, Math.floor(channelData.length / safeCount));
  const rawPeaks: number[] = [];
  let globalMax = 0.0001;

  for (let i = 0; i < safeCount; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let maxAmp = 0;
    const step = Math.max(1, Math.floor((end - start) / 64));
    for (let j = start; j < end; j += step) {
      const abs = Math.abs(channelData[j]);
      if (abs > maxAmp) maxAmp = abs;
    }
    rawPeaks.push(maxAmp);
    if (maxAmp > globalMax) globalMax = maxAmp;
  }

  return rawPeaks.map((p) => Number(Math.max(0.12, Math.min(1, p / globalMax)).toFixed(3)));
}
