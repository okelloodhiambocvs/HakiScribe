import {
  AIReviewResult,
  ApiResponse,
  AuditEvent,
  CourtParticipant,
  ExportDocument,
  RecordingSession,
  ReviewFlag,
  SpeakerRole,
  SpeakerRoleMapping,
  Transcript,
  TranscriptCorrection,
  TranscriptSegment,
} from '../../shared/types';
import { AppStorage } from './storage';

const API_BASE = '/api/v1';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const json: ApiResponse<T> = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || `API request failed with status ${res.status}`);
  }

  return json.data as T;
}

export class ApiClient {
  static async loadDemo(reviewer: string): Promise<RecordingSession> {
    try {
      return await request<RecordingSession>('/sessions/demo', {
        method: 'POST',
        body: JSON.stringify({ reviewer }),
      });
    } catch (err) {
      console.warn('[ApiClient] Falling back to local storage for demo:', err);
      return AppStorage.loadDemoDataset(reviewer) as any;
    }
  }

  static async uploadAudio(
    file: File,
    reviewer: string,
    syntheticAttestation: boolean
  ): Promise<RecordingSession> {
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('reviewer', reviewer);
    formData.append('synthetic_attestation', String(syntheticAttestation));

    const res = await fetch(`${API_BASE}/audio/upload`, {
      method: 'POST',
      body: formData,
    });

    const json: ApiResponse<RecordingSession> = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error?.message || 'Audio upload failed');
    }

    return json.data!;
  }

  static async transcribe(recordingId: number, forceMock = false): Promise<Transcript> {
    try {
      return await request<Transcript>(`/audio/${recordingId}/transcribe`, {
        method: 'POST',
        body: JSON.stringify({ forceMock }),
      });
    } catch (err) {
      console.warn('[ApiClient] Falling back to local storage for transcription:', err);
      const segments = AppStorage.getSegments();
      return {
        recording_id: recordingId,
        segments: segments as any,
        speakers: Array.from(new Set(segments.map((s) => s.speaker))),
        total_segments: segments.length,
        source: 'mock',
      };
    }
  }

  static async getTranscript(recordingId: number): Promise<Transcript> {
    return await request<Transcript>(`/transcripts/${recordingId}`);
  }

  static async runReview(recordingId: number, forceMock = false): Promise<AIReviewResult> {
    try {
      return await request<AIReviewResult>(`/review/${recordingId}/run`, {
        method: 'POST',
        body: JSON.stringify({ forceMock }),
      });
    } catch (err) {
      console.warn('[ApiClient] Falling back to local review execution:', err);
      const flags = AppStorage.getFlags();
      return {
        recording_id: recordingId,
        model: 'muse-spark-mock',
        flags_created: flags.length,
        flags_dropped: 1,
        flags: flags as any,
        created_at: new Date().toISOString(),
      };
    }
  }

  static async getFlags(recordingId: number): Promise<ReviewFlag[]> {
    try {
      return await request<ReviewFlag[]>(`/review/${recordingId}/flags`);
    } catch {
      return AppStorage.getFlags() as any;
    }
  }

  static async editSegment(
    segmentId: number,
    text: string,
    reviewer: string,
    reason: string
  ): Promise<{ segment: TranscriptSegment; correction: TranscriptCorrection }> {
    return await request<{ segment: TranscriptSegment; correction: TranscriptCorrection }>(
      `/transcripts/segments/${segmentId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ text, reviewer, reason }),
      }
    );
  }

  static async decideFlag(
    flagId: number,
    decision: 'ACCEPT' | 'DISMISS' | 'RETAIN',
    reviewer: string,
    reason: string,
    replacementText?: string
  ): Promise<{ flag: ReviewFlag; segment?: TranscriptSegment; correction?: TranscriptCorrection }> {
    return await request(`/review/flags/${flagId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, reviewer, reason, replacementText }),
    });
  }

  static async assignSpeakerRole(
    recordingId: number,
    speakerLabel: string,
    role: SpeakerRole,
    reviewer: string,
    reason?: string,
    options?: { participantId?: number | null; confirmed?: boolean }
  ): Promise<SpeakerRoleMapping> {
    return await request<SpeakerRoleMapping>(`/review/${recordingId}/roles`, {
      method: 'POST',
      body: JSON.stringify({
        speakerLabel,
        role,
        reviewer,
        reason,
        participantId: options?.participantId ?? null,
        confirmed: options?.confirmed === true,
      }),
    });
  }

  static async getSpeakerRoles(recordingId: number): Promise<SpeakerRoleMapping[]> {
    try {
      return await request<SpeakerRoleMapping[]>(`/review/${recordingId}/roles`);
    } catch {
      return AppStorage.getSpeakerRoles() as any;
    }
  }

  static async clearSpeakerRole(
    recordingId: number,
    speakerLabel: string,
    reviewer: string,
    reason?: string
  ): Promise<void> {
    await request(`/review/${recordingId}/roles/clear`, {
      method: 'POST',
      body: JSON.stringify({ speakerLabel, reviewer, reason }),
    });
  }

  static async registerParticipant(
    recordingId: number,
    fullName: string,
    role: SpeakerRole,
    reviewer: string,
    witnessDesignation?: string | null,
    description?: string | null
  ): Promise<CourtParticipant> {
    return await request<CourtParticipant>(`/review/${recordingId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ fullName, role, reviewer, witnessDesignation, description }),
    });
  }

  static async getParticipants(recordingId: number): Promise<CourtParticipant[]> {
    try {
      return await request<CourtParticipant[]>(`/review/${recordingId}/participants`);
    } catch {
      return AppStorage.getParticipants() as any;
    }
  }

  static async verifyParticipant(
    recordingId: number,
    participantId: number,
    reviewer: string
  ): Promise<CourtParticipant> {
    return await request<CourtParticipant>(`/review/${recordingId}/participants/${participantId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async deleteParticipant(
    recordingId: number,
    participantId: number,
    reviewer: string
  ): Promise<void> {
    await request(`/review/${recordingId}/participants/${participantId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async generateDocx(recordingId: number, reviewer: string): Promise<ExportDocument> {
    return await request<ExportDocument>(`/export/${recordingId}/docx`, {
      method: 'POST',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async deleteSession(recordingId: number, reviewer: string, confirmation: string): Promise<void> {
    await request(`/sessions/${recordingId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reviewer, confirmation }),
    });
  }

  static async listSessions(): Promise<RecordingSession[]> {
    try {
      return await request<RecordingSession[]>('/sessions');
    } catch (err) {
      console.warn('[ApiClient] Failed to fetch sessions list:', err);
      const rec = AppStorage.getRecording();
      return rec ? [rec as any] : [];
    }
  }

  static async getSession(id: number): Promise<RecordingSession> {
    return await request<RecordingSession>(`/sessions/${id}`);
  }

  static async createSession(data: {
    filename: string;
    storedPath: string;
    sha256: string;
    sizeBytes: number;
    durationSec: number;
    uploadedBy: string;
    syntheticAttestation: boolean;
    captureSource?: 'upload' | 'live';
  }): Promise<RecordingSession> {
    return await request<RecordingSession>('/sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async getHistory(recordingId: number): Promise<TranscriptCorrection[]> {
    try {
      return await request<TranscriptCorrection[]>(`/transcripts/${recordingId}/history`);
    } catch {
      return AppStorage.getCorrections() as any;
    }
  }

  static async getAuditEvents(recordingId?: number, limit = 50): Promise<AuditEvent[]> {
    try {
      const url = recordingId ? `/audit/events?recordingId=${recordingId}&limit=${limit}` : `/audit/events?limit=${limit}`;
      return await request<AuditEvent[]>(url);
    } catch {
      return [];
    }
  }

  static getAudioStreamUrl(recording: { id: number; stored_path: string }): string {
    if (recording.stored_path && recording.stored_path.startsWith('/demo-data/') && recording.id > 1e12) {
      return recording.stored_path;
    }
    return `${API_BASE}/audio/${recording.id}/stream`;
  }

  static async saveLiveSession(payload: {
    reviewer: string;
    durationSec: number;
    turns: Array<{
      turn_idx: number;
      speaker: string;
      start_s: number;
      end_s: number;
      text: string;
    }>;
    audioBlob?: Blob | null;
    liveEngine: 'meta' | 'demo';
  }): Promise<{ session: RecordingSession; transcript: Transcript }> {
    const formData = new FormData();
    formData.append('reviewer', payload.reviewer);
    formData.append('durationSec', String(payload.durationSec));
    formData.append('liveEngine', payload.liveEngine);
    formData.append('turns', JSON.stringify(payload.turns));
    if (payload.audioBlob && payload.audioBlob.size > 0) {
      const ext = payload.audioBlob.type.includes('wav') ? 'wav' : 'webm';
      formData.append(
        'audio',
        payload.audioBlob,
        `live_court_session_${new Date().toISOString().slice(0, 10)}.${ext}`
      );
    }

    const res = await fetch(`${API_BASE}/sessions/live`, {
      method: 'POST',
      body: formData,
    });

    const json: ApiResponse<{ session: RecordingSession; transcript: Transcript }> = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error?.message || 'Failed to save live session');
    }
    return json.data!;
  }

  static async getBilingualSummary(recordingId: number): Promise<{
    summary_en: string;
    summary_sw: string;
    model: string;
  }> {
    return await request(`/export/${recordingId}/summary`, {
      method: 'POST',
    });
  }

  static async getLatestExport(recordingId: number): Promise<ExportDocument | null> {
    try {
      return await request<ExportDocument>(`/export/${recordingId}/latest`);
    } catch {
      return null;
    }
  }

  static async getHealth(): Promise<any> {
    try {
      return await request('/audit/health');
    } catch {
      return null;
    }
  }

  static async getLedger(): Promise<any[]> {
    try {
      return await request('/audit/ledger');
    } catch {
      return AppStorage.getLedger();
    }
  }
}
