import { useEffect, useMemo, useRef, useState } from 'react';
import { Recording, Segment } from '../types';
import { ApiClient } from '../services/apiClient';
import {
  clampSeekTime,
  extractPeaksFromChannelData,
  findSegmentAtTime,
  generateSegmentAwareWaveform,
} from '../utils/waveform';

interface UseWaveformAudioSyncOptions {
  recording: Recording | null;
  segments: Segment[];
  selectedSegment: Segment | null;
  isEditingDirty: boolean;
  onSyncSegmentIdx: (idx: number) => void;
}

export function useWaveformAudioSync({
  recording,
  segments,
  selectedSegment,
  isEditingDirty,
  onSyncSegmentIdx,
}: UseWaveformAudioSyncOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(recording?.duration_sec || 0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [autoFollow, setAutoFollow] = useState(true);
  const [decodedPeaks, setDecodedPeaks] = useState<number[] | null>(null);

  const effectiveDuration = useMemo(() => {
    const segMax = segments.reduce((max, s) => Math.max(max, s.end_sec), 0);
    return Math.max(duration || 0, recording?.duration_sec || 0, segMax, 1);
  }, [duration, recording?.duration_sec, segments]);

  const deterministicPeaks = useMemo(
    () =>
      generateSegmentAwareWaveform(
        `${recording?.id || 0}-${recording?.filename || 'audio'}`,
        effectiveDuration,
        segments,
        72
      ),
    [recording?.id, recording?.filename, effectiveDuration, segments]
  );

  const peaks = decodedPeaks && decodedPeaks.length > 0 ? decodedPeaks : deterministicPeaks;

  useEffect(() => {
    setDecodedPeaks(null);
    setCurrentTime(0);
    setIsPlaying(false);
    setDuration(recording?.duration_sec || 0);

    if (!recording || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const controller = new AbortController();
    const audioUrl = ApiClient.getAudioStreamUrl(recording);
    if (!audioUrl) return;

    let ctx: AudioContext | null = null;
    fetch(audioUrl, { signal: controller.signal })
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('Audio unavailable'))))
      .then((buf) => {
        if (controller.signal.aborted) return null;
        ctx = new AudioCtx();
        return ctx.decodeAudioData(buf);
      })
      .then((audioBuf) => {
        if (!audioBuf || controller.signal.aborted) return;
        setDecodedPeaks(extractPeaksFromChannelData(audioBuf.getChannelData(0), 72));
        if (Number.isFinite(audioBuf.duration) && audioBuf.duration > 0) {
          setDuration(audioBuf.duration);
        }
      })
      .catch(() => {
        // Fallback to deterministic segment-aware envelope silently
      })
      .finally(() => {
        if (ctx && ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      });

    return () => {
      controller.abort();
    };
  }, [recording?.id, recording?.stored_path]);

  const seekTo = (timeSec: number, syncSegment = true) => {
    const clamped = clampSeekTime(timeSec, effectiveDuration);
    setCurrentTime(clamped);
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = clamped;
      } catch {
        // Ignore if audio metadata not ready yet
      }
    }
    if (syncSegment) {
      const matched = findSegmentAtTime(segments, clamped);
      if (matched && (!selectedSegment || matched.idx !== selectedSegment.idx)) {
        onSyncSegmentIdx(matched.idx);
      }
    }
  };

  const jumpToSegment = (seg: Segment, autoPlay = false) => {
    onSyncSegmentIdx(seg.idx);
    const clamped = clampSeekTime(seg.start_sec, effectiveDuration);
    setCurrentTime(clamped);
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = clamped;
      } catch {
        // Ignore before loadedmetadata
      }
      if (autoPlay) {
        audioRef.current.play().catch(() => {});
      }
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const setRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const bindAudioHandlers = {
    onLoadedMetadata: () => {
      if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
        setDuration(audioRef.current.duration);
      }
    },
    onTimeUpdate: () => {
      if (!audioRef.current) return;
      const t = audioRef.current.currentTime || 0;
      setCurrentTime(t);
      if (autoFollow && !isEditingDirty) {
        const matched = findSegmentAtTime(segments, t);
        if (matched && (!selectedSegment || matched.idx !== selectedSegment.idx)) {
          onSyncSegmentIdx(matched.idx);
        }
      }
    },
    onPlay: () => setIsPlaying(true),
    onPause: () => setIsPlaying(false),
    onEnded: () => setIsPlaying(false),
    onRateChange: () => {
      if (audioRef.current) {
        setPlaybackRate(audioRef.current.playbackRate);
      }
    },
  };

  return {
    audioRef,
    currentTime,
    duration: effectiveDuration,
    isPlaying,
    playbackRate,
    autoFollow,
    setAutoFollow,
    peaks,
    seekTo,
    jumpToSegment,
    togglePlay,
    setRate,
    bindAudioHandlers,
  };
}
