import React, { useState, useEffect, useCallback } from 'react';
import { Mic, RefreshCw, FolderOpen, Upload } from 'lucide-react';
import { Recording, Step } from '../types';
import { ApiClient } from '../services/apiClient';
import { AppStorage } from '../services/storage';

interface DashboardViewProps {
  reviewer: string;
  onNavigate: (step: Step) => void;
  onSelectSession: (recording: Recording) => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  reviewer,
  onNavigate,
  onSelectSession,
  onNotify,
}) => {
  const [sessions, setSessions] = useState<Recording[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await ApiClient.listSessions();
      const sorted = [...(list as Recording[])].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setSessions(sorted);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load dashboard sessions', 'error');
      const cached = AppStorage.getRecording();
      setSessions(cached ? [cached] : []);
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleLoadDemo = async () => {
    if (!reviewer.trim()) {
      onNotify('Enter your reviewer name in the left panel before loading the demo.', 'warning');
      return;
    }
    setIsDemoLoading(true);
    try {
      const session = await ApiClient.loadDemo(reviewer.trim());
      AppStorage.setRecording(session);
      onSelectSession(session);
      onNotify('Benchmark demo recording (CR 123/2026) loaded successfully.', 'success');
      onNavigate('transcribe');
    } catch (err: any) {
      onNotify(err.message || 'Failed to load demo session', 'error');
    } finally {
      setIsDemoLoading(false);
    }
  };

  const handleOpenSession = async (session: Recording, targetStep: Step) => {
    await onSelectSession(session);
    onNavigate(targetStep);
  };

  const totalSessions = sessions.length;
  const awaitingReviewCount = sessions.filter((s) =>
    ['UPLOADED', 'TRANSCRIBED', 'REVIEWING'].includes(s.status || 'UPLOADED')
  ).length;
  const completedCount = sessions.filter((s) =>
    ['EXPORTED', 'ARCHIVED'].includes(s.status || '')
  ).length;
  const inProcessingCount = sessions.filter(
    (s) => s.status === 'TRANSCRIBING'
  ).length;

  const recentSessions = sessions.slice(0, 5);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}m ${s}s`;
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0B3D2C]">
            Judicial Workflow Dashboard
          </h2>
          <p className="text-base text-[#57534E] mt-1 leading-relaxed">
            Operational overview of hearing sessions, human reviews, and export drafts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchSessions}
            disabled={isLoading}
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            className="p-2.5 bg-white hover:bg-[#FAF7F0] text-[#0B3D2C] border border-[#E8D9B8] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('upload')}
            aria-label="Ingest Audio"
            title="Ingest Audio"
            className="p-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] transition-colors"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('live')}
            aria-label="Open Live Microphone"
            title="Open Live Microphone"
            className="p-2.5 bg-white hover:bg-[#FAF7F0] text-[#0B3D2C] border border-[#E8D9B8] transition-colors"
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Four Status Metric Blocks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#0B3D2C] p-5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
            Total Sessions
          </div>
          <div className="text-3xl font-extrabold text-[#0B3D2C]">
            {totalSessions}
          </div>
          <p className="text-xs text-[#57534E] whitespace-nowrap truncate">
            Recorded or ingested hearings
          </p>
        </div>

        <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#C9A86A] p-5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
            Awaiting Review
          </div>
          <div className="text-3xl font-extrabold text-[#C9A86A]">
            {awaitingReviewCount}
          </div>
          <p className="text-xs text-[#57534E] whitespace-nowrap truncate">
            Pending human verification
          </p>
        </div>

        <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#137333] p-5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
            Completed
          </div>
          <div className="text-3xl font-extrabold text-[#137333]">
            {completedCount}
          </div>
          <p className="text-xs text-[#57534E] whitespace-nowrap truncate">
            Exported with audit log
          </p>
        </div>

        <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#B45309] p-5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
            In Processing
          </div>
          <div className="text-3xl font-extrabold text-[#B45309]">
            {inProcessingCount}
          </div>
          <p className="text-xs text-[#57534E] whitespace-nowrap truncate">
            Active ASR or diarization jobs
          </p>
        </div>
      </div>

      {/* Recently Ingested Sessions */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Recently Ingested Sessions
          </h3>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              aria-label="Browse Session Archive"
              title="Browse Session Archive"
              className="p-2 bg-white hover:bg-[#FAF7F0] text-[#0B3D2C] border border-[#E8D9B8] transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="bg-white border border-[#E8D9B8] p-8 text-center text-base text-[#57534E]">
            Loading recording sessions...
          </div>
        ) : recentSessions.length === 0 ? (
          <div className="bg-white border border-[#E8D9B8] p-10 text-center space-y-4">
            <h4 className="text-lg font-bold text-[#0B3D2C]">
              No recording sessions yet
            </h4>
            <p className="text-base text-[#57534E] max-w-md mx-auto leading-relaxed">
              Begin by uploading an audio recording from court proceedings or loading the synthetic benchmark demo.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="px-5 py-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors whitespace-nowrap"
              >
                Upload Case Audio
              </button>
              <button
                type="button"
                disabled={isDemoLoading}
                onClick={handleLoadDemo}
                className="px-5 py-2.5 bg-[#FAF7F0] hover:bg-[#E8D9B8] border border-[#C9A86A] text-[#0B3D2C] text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isDemoLoading ? 'Loading Demo...' : 'Load Demo'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {recentSessions.map((session) => {
              const status = session.status || 'UPLOADED';
              return (
                <div
                  key={session.id}
                  className="bg-white border border-[#E8D9B8] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#0B3D2C] truncate">
                        {session.filename}
                      </span>
                      <span className="text-xs font-bold uppercase text-[#57534E] border border-[#E8D9B8] px-2 py-0.5 bg-[#FAF7F0]">
                        {status}
                      </span>
                    </div>
                    <p className="text-base text-[#57534E]">
                      Reviewer: {session.uploaded_by} - Duration: {formatDuration(session.duration_sec)} - {formatDate(session.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenSession(
                          session,
                          status === 'UPLOADED' ? 'transcribe' : 'review'
                        )
                      }
                      className="px-4 py-2 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      {status === 'UPLOADED' ? 'Transcribe' : 'Open Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenSession(session, 'export')}
                      className="px-4 py-2 bg-[#FAF7F0] hover:bg-[#E8D9B8] border border-[#C9A86A] text-[#0B3D2C] text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      Export Draft
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="px-4 py-2 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors whitespace-nowrap"
              >
                Upload Case Audio
              </button>
              <button
                type="button"
                disabled={isDemoLoading}
                onClick={handleLoadDemo}
                className="px-4 py-2 bg-[#FAF7F0] hover:bg-[#E8D9B8] border border-[#C9A86A] text-[#0B3D2C] text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isDemoLoading ? 'Loading Demo...' : 'Load Demo'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
