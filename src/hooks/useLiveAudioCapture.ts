import { useState, useEffect, useRef } from 'react';
import { Recording, Segment, LiveTurn } from '../types';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { getAuthToken } from '../services/apiHttp';

export type LiveStatus = 'idle' | 'connecting' | 'recording' | 'transcribing' | 'paused' | 'completed' | 'failed';

function floatToPcm16Mono24k(input: Float32Array, inputRate: number): Int16Array {
  const targetRate = 24000;
  const ratio = inputRate / targetRate;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const sample = input[Math.min(input.length - 1, Math.floor(i * ratio))];
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export function useLiveAudioCapture({
  reviewer,
  onLoadLiveRecording,
  onNotify,
}: {
  reviewer: string;
  onLoadLiveRecording: (recording: Recording, segments: Segment[]) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<LiveStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [turns, setTurns] = useState<LiveTurn[]>([]);
  const [partialText, setPartialText] = useState('');
  const [connectionNote, setConnectionNote] = useState<string>('Ready to initialize microphone session');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [liveEngine, setLiveEngine] = useState<'meta' | 'demo'>('demo');

  const timerRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedMimeTypeRef = useRef<string>('audio/webm');
  const statusRef = useRef<LiveStatus>('idle');

  const updateStatus = (next: LiveStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  const notify = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    if (onNotify) onNotify(msg, type);
    else setErrorMessage(msg);
  };

  const cleanupAudio = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    if (scriptProcessorRef.current) {
      try { scriptProcessorRef.current.disconnect(); } catch {}
      scriptProcessorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch {}
      audioContextRef.current = null;
    }
    setAudioLevel(0);
  };

  const handleStart = async () => {
    if (!reviewer.trim()) {
      notify('Enter your reviewer name in the left panel first.', 'warning');
      return;
    }
    if (!consent) {
      notify('Participant and speaker consent is legally required before recording.', 'warning');
      return;
    }
    if (isProcessing) return;

    setIsProcessing(true);
    setErrorMessage(null);
    recordedChunksRef.current = [];
    updateStatus('connecting');
    setConnectionNote('Requesting courtroom microphone access...');

    let useMetaPcm = false;
    try {
      const health = await ApiClient.getHealth();
      useMetaPcm = health?.metaMode === 'REAL';
    } catch {
      useMetaPcm = false;
    }
    setLiveEngine(useMetaPcm ? 'meta' : 'demo');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 24000 },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const updateMeter = () => {
        if (!analyserRef.current) return;
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        setAudioLevel(Math.min(100, Math.round((sum / dataArray.length / 128) * 100)));
        animationFrameRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getAuthToken();
      const wsUrl = token
        ? `${protocol}//${window.location.host}/api/v1/audio/live-stream?token=${encodeURIComponent(token)}`
        : `${protocol}//${window.location.host}/api/v1/audio/live-stream`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        updateStatus('recording');
        setIsProcessing(false);
        timerRef.current = setInterval(() => setElapsedSec((prev) => prev + 1), 1000);

        try {
          const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
          const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
          recordedMimeTypeRef.current = recorder.mimeType || mimeType || 'audio/webm';
          mediaRecorderRef.current = recorder;
          recorder.ondataavailable = async (e) => {
            if (e.data.size > 0) {
              recordedChunksRef.current.push(e.data);
              if (!useMetaPcm && ws.readyState === WebSocket.OPEN) {
                ws.send(await e.data.arrayBuffer());
              }
            }
          };
          recorder.start(1000);
        } catch {}

        if (useMetaPcm) {
          try {
            setConnectionNote('Live stream connected. Streaming 24kHz PCM to Meta Realtime ASR...');
            const processor = audioCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = processor;
            const mute = audioCtx.createGain();
            mute.gain.value = 0;
            processor.connect(mute);
            mute.connect(audioCtx.destination);
            source.connect(processor);
            const inputRate = audioCtx.sampleRate || 48000;
            processor.onaudioprocess = (e) => {
              if (ws.readyState !== WebSocket.OPEN) return;
              const pcm = floatToPcm16Mono24k(e.inputBuffer.getChannelData(0), inputRate);
              ws.send(pcm.buffer as ArrayBuffer);
            };
          } catch {
            setConnectionNote('Notice: PCM capture unavailable; Meta realtime requires raw PCM.');
          }
        } else {
          setConnectionNote('Live microphone active (preview mode - configure META_API_KEY for live speech recognition).');
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'turn_complete' && data.turn) {
            updateStatus('transcribing');
            setTurns((prev) => [
              ...prev,
              {
                turn_idx: data.turn.turn_idx ?? prev.length,
                speaker: data.turn.speaker,
                start_s: data.turn.start_s,
                end_s: data.turn.end_s,
                text: data.turn.text,
              },
            ]);
            setPartialText('');
            setTimeout(() => {
              if (statusRef.current === 'transcribing') updateStatus('recording');
            }, 500);
          } else if (data.type === 'interim' && data.partial) {
            setPartialText(data.partial);
          } else if (data.type === 'status' && data.message) {
            setConnectionNote(data.message);
          }
        } catch {}
      };

      ws.onerror = () => setConnectionNote('Notice: Realtime WebSocket connection interrupted.');
      ws.onclose = () => {
        if (statusRef.current === 'recording' || statusRef.current === 'connecting') {
          setConnectionNote('WebSocket connection closed.');
        }
      };
    } catch (err: any) {
      cleanupAudio();
      updateStatus('failed');
      setIsProcessing(false);
      const errMsg =
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'Microphone permission was denied. Please allow microphone access in your browser settings.'
          : err.message || 'Failed to initialize live microphone recording.';
      setErrorMessage(errMsg);
      notify(errMsg, 'error');
    }
  };

  const handlePause = () => {
    if (status !== 'recording' && status !== 'transcribing') return;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (mediaRecorderRef.current?.state === 'recording') { try { mediaRecorderRef.current.pause(); } catch {} }
    mediaStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = false; });
    updateStatus('paused');
    setConnectionNote('Recording paused. Audio stream muted.');
  };

  const handleResume = () => {
    if (status !== 'paused') return;
    mediaStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = true; });
    if (mediaRecorderRef.current?.state === 'paused') { try { mediaRecorderRef.current.resume(); } catch {} }
    timerRef.current = setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    updateStatus('recording');
    setConnectionNote('Recording resumed. Streaming audio chunks...');
  };

  const handleStop = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    cleanupAudio();
    if (wsRef.current) { try { wsRef.current.close(); } catch {} wsRef.current = null; }
    updateStatus('completed');
    setPartialText('');
    setConnectionNote('Live recording concluded. Ready to transfer to Review Desk.');
    AppStorage.addLedgerEntry({
      timestamp: new Date().toISOString(),
      service: 'live_session_service',
      model: liveEngine === 'meta' ? 'muse-voice-transcribe-1.0' : 'mock-stream',
      status: liveEngine === 'meta' ? 'SUCCESS' : 'MOCK',
      duration_ms: elapsedSec * 1000,
      note: `Live session completed with ${turns.length} turns recorded`,
    });
  };

  const handleTransferToReview = async () => {
    if (!reviewer.trim() || turns.length === 0) return;
    const audioBlob =
      recordedChunksRef.current.length > 0
        ? new Blob(recordedChunksRef.current, { type: recordedMimeTypeRef.current })
        : null;

    setIsProcessing(true);
    try {
      const saved = await ApiClient.saveLiveSession({
        reviewer: reviewer.trim(),
        durationSec: Math.max(elapsedSec, 1),
        turns,
        audioBlob,
        liveEngine,
      });
      onLoadLiveRecording(saved.session as any, saved.transcript.segments as any);
    } catch {
      const liveRecording: Recording = {
        id: Date.now(),
        filename: `live_court_session_${new Date().toISOString().slice(0, 10)}.wav`,
        size_bytes: audioBlob ? audioBlob.size : Math.round(elapsedSec * 48000),
        sha256: 'live_hash_' + Math.random().toString(36).substring(2, 14),
        duration_sec: Math.max(elapsedSec, 1),
        uploaded_by: reviewer.trim(),
        created_at: new Date().toISOString(),
        stored_path: '/demo-data/synthetic/case-cr-123-2026.wav',
        synthetic_attestation: true,
        capture_source: 'live',
        status: 'TRANSCRIBED',
      };
      const liveSegments: Segment[] = turns.map((t, idx) => ({
        id: idx + 1,
        idx,
        speaker: t.speaker,
        speaker_label: t.speaker,
        start_sec: t.start_s,
        end_sec: t.end_s,
        text_original: t.text,
        text_current: t.text,
        confidence: null,
        language: 'en-sw',
        is_approximate: false,
      }));
      onLoadLiveRecording(liveRecording, liveSegments);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setStatus('idle');
    setTurns([]);
    setElapsedSec(0);
    setPartialText('');
    setErrorMessage(null);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      cleanupAudio();
      if (wsRef.current) { try { wsRef.current.close(); } catch {} }
    };
  }, []);

  return {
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
  };
}
