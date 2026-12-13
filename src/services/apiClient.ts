import {
  AIReviewResult,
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
  User,
} from '../../shared/types';
import { AppStorage } from './storage';
import { API_BASE, apiPostForm, apiRequest, getAuthToken, setAuthToken } from './apiHttp';
import { translateKenyanJudicialTextToEnglish, TranslationResult } from '../../shared/translator';

export interface AuthStatusData {
  passcodeRequired: boolean;
  passcodeConfiguredViaEnv: boolean;
  bootstrapClaimed: boolean;
  prototypeAccessEnabled?: boolean;
  authenticated: boolean;
  user: User | null;
}

export interface AuthSessionData {
  user: User;
  token: string;
  expiresInSec: number;
}

export class ApiClient {
  static async getAuthStatus(): Promise<AuthStatusData> {
    return await apiRequest<AuthStatusData>('/auth/status');
  }

  static async ensurePrototypeSession(): Promise<AuthSessionData> {
    const data = await apiRequest<AuthSessionData>('/auth/prototype', {
      method: 'POST',
    });
    setAuthToken(data.token);
    return data;
  }

  static async claimPasscode(payload: {
    email: string;
    name: string;
    passcode: string;
  }): Promise<AuthSessionData> {
    const data = await apiRequest<AuthSessionData>('/auth/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    return data;
  }

  static async login(payload: {
    email: string;
    name?: string;
    passcode?: string;
  }): Promise<AuthSessionData> {
    const data = await apiRequest<AuthSessionData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    return data;
  }

  static async getMe(): Promise<User> {
    return await apiRequest<User>('/auth/me');
  }

  static async logout(): Promise<void> {
    try {
      if (getAuthToken()) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } finally {
      setAuthToken(null);
    }
  }
  static async loadDemo(reviewer: string): Promise<RecordingSession> {
    try {
      return await apiRequest<RecordingSession>('/sessions/demo', {
        method: 'POST',
        body: JSON.stringify({ reviewer }),
      });
    } catch (err) {
      console.warn('[ApiClient] Falling back to local storage for demo:', err);
      return AppStorage.loadDemoDataset(reviewer) as any;
    }
  }

  static async uploadAudio(file: File, reviewer: string, syntheticAttestation: boolean): Promise<RecordingSession> {
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('reviewer', reviewer);
    formData.append('synthetic_attestation', String(syntheticAttestation));
    return await apiPostForm<RecordingSession>('/audio/upload', formData, 'Audio upload failed');
  }

  static async transcribe(recordingId: number, forceMock = false): Promise<Transcript> {
    try {
      return await apiRequest<Transcript>(`/audio/${recordingId}/transcribe`, {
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
    return await apiRequest<Transcript>(`/transcripts/${recordingId}`);
  }

  static async runReview(recordingId: number, forceMock = false): Promise<AIReviewResult> {
    try {
      return await apiRequest<AIReviewResult>(`/review/${recordingId}/run`, {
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
      return await apiRequest<ReviewFlag[]>(`/review/${recordingId}/flags`);
    } catch {
      return AppStorage.getFlags() as any;
    }
  }

  static async editSegment(segmentId: number, text: string, reviewer: string, reason: string) {
    return await apiRequest<{ segment: TranscriptSegment; correction: TranscriptCorrection }>(
      `/transcripts/segments/${segmentId}`,
      { method: 'PUT', body: JSON.stringify({ text, reviewer, reason }) }
    );
  }

  static async decideFlag(
    flagId: number,
    decision: 'ACCEPT' | 'DISMISS' | 'RETAIN',
    reviewer: string,
    reason: string,
    replacementText?: string
  ) {
    return await apiRequest<{ flag: ReviewFlag; segment?: TranscriptSegment; correction?: TranscriptCorrection }>(
      `/review/flags/${flagId}/decide`,
      { method: 'POST', body: JSON.stringify({ decision, reviewer, reason, replacementText }) }
    );
  }

  static async assignSpeakerRole(
    recordingId: number,
    speakerLabel: string,
    role: SpeakerRole,
    reviewer: string,
    reason?: string,
    options?: { participantId?: number | null; confirmed?: boolean }
  ): Promise<SpeakerRoleMapping> {
    return await apiRequest<SpeakerRoleMapping>(`/review/${recordingId}/roles`, {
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
      return await apiRequest<SpeakerRoleMapping[]>(`/review/${recordingId}/roles`);
    } catch {
      return AppStorage.getSpeakerRoles() as any;
    }
  }

  static async clearSpeakerRole(recordingId: number, speakerLabel: string, reviewer: string, reason?: string) {
    await apiRequest(`/review/${recordingId}/roles/clear`, {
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
    return await apiRequest<CourtParticipant>(`/review/${recordingId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ fullName, role, reviewer, witnessDesignation, description }),
    });
  }

  static async getParticipants(recordingId: number): Promise<CourtParticipant[]> {
    try {
      return await apiRequest<CourtParticipant[]>(`/review/${recordingId}/participants`);
    } catch {
      return AppStorage.getParticipants() as any;
    }
  }

  static async verifyParticipant(recordingId: number, participantId: number, reviewer: string): Promise<CourtParticipant> {
    return await apiRequest<CourtParticipant>(`/review/${recordingId}/participants/${participantId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async deleteParticipant(recordingId: number, participantId: number, reviewer: string) {
    await apiRequest(`/review/${recordingId}/participants/${participantId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async generateDocx(recordingId: number, reviewer: string): Promise<ExportDocument> {
    return await apiRequest<ExportDocument>(`/export/${recordingId}/docx`, {
      method: 'POST',
      body: JSON.stringify({ reviewer }),
    });
  }

  static async deleteSession(recordingId: number, reviewer: string, confirmation: string) {
    await apiRequest(`/sessions/${recordingId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reviewer, confirmation }),
    });
  }

  static async listSessions(): Promise<RecordingSession[]> {
    try {
      return await apiRequest<RecordingSession[]>('/sessions');
    } catch (err) {
      console.warn('[ApiClient] Failed to fetch sessions list:', err);
      const rec = AppStorage.getRecording();
      return rec ? [rec as any] : [];
    }
  }

  static async getSession(id: number): Promise<RecordingSession> {
    return await apiRequest<RecordingSession>(`/sessions/${id}`);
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
    return await apiRequest<RecordingSession>('/sessions', { method: 'POST', body: JSON.stringify(data) });
  }

  static async getHistory(recordingId: number): Promise<TranscriptCorrection[]> {
    try {
      return await apiRequest<TranscriptCorrection[]>(`/transcripts/${recordingId}/history`);
    } catch {
      return AppStorage.getCorrections() as any;
    }
  }

  static async getAuditEvents(recordingId?: number, limit = 50): Promise<AuditEvent[]> {
    try {
      const url = recordingId ? `/audit/events?recordingId=${recordingId}&limit=${limit}` : `/audit/events?limit=${limit}`;
      return await apiRequest<AuditEvent[]>(url);
    } catch {
      return [];
    }
  }

  static getAudioStreamUrl(recording: { id: number; stored_path: string }): string {
    if (recording.stored_path && recording.stored_path.startsWith('/demo-data/') && recording.id > 1e12) {
      return recording.stored_path;
    }
    const token = getAuthToken();
    const base = `${API_BASE}/audio/${recording.id}/stream`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  }

  static async saveLiveSession(payload: {
    reviewer: string;
    durationSec: number;
    turns: Array<{ turn_idx: number; speaker: string; start_s: number; end_s: number; text: string }>;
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
      formData.append('audio', payload.audioBlob, `live_court_session_${new Date().toISOString().slice(0, 10)}.${ext}`);
    }
    return await apiPostForm<{ session: RecordingSession; transcript: Transcript }>(
      '/sessions/live',
      formData,
      'Failed to save live session'
    );
  }

  static async getBilingualSummary(recordingId: number) {
    return await apiRequest<{ summary_en: string; summary_sw: string; model: string }>(`/export/${recordingId}/summary`, {
      method: 'POST',
    });
  }

  static async getLatestExport(recordingId: number): Promise<ExportDocument | null> {
    try {
      return await apiRequest<ExportDocument>(`/export/${recordingId}/latest`);
    } catch {
      return null;
    }
  }

  static async getHealth(): Promise<any> {
    try {
      return await apiRequest('/audit/health');
    } catch {
      return null;
    }
  }

  static async getLedger(): Promise<any[]> {
    try {
      return await apiRequest('/audit/ledger');
    } catch {
      return AppStorage.getLedger();
    }
  }

  static async getDiagnosticScenarios(): Promise<any> {
    return await apiRequest('/audit/diagnostics/scenarios');
  }

  static async runDiagnostics(payload: {
    scenarioId?: string;
    customTurns?: Array<{ speaker: string; text: string; referenceText?: string }>;
    probeMetaApi?: boolean;
  }): Promise<any> {
    return await apiRequest('/audit/diagnostics', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async translateToOfficialEnglish(text: string, language?: string): Promise<TranslationResult> {
    try {
      return await apiRequest<TranslationResult>('/transcripts/translate', {
        method: 'POST',
        body: JSON.stringify({ text, language }),
      });
    } catch {
      return translateKenyanJudicialTextToEnglish(text, language);
    }
  }
}
