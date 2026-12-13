import React, { useState, useEffect, useCallback } from 'react';
import { Mic, RefreshCw, Upload } from 'lucide-react';
import { Recording, Step } from '../types';
import { ApiClient } from '../services/apiClient';
import { AppStorage } from '../services/storage';
import { SessionMetricsGrid } from '../components/dashboard/SessionMetricsGrid';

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0B3D2C]">Judicial Workflow Dashboard</h2>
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
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 bg-white hover:bg-[#FAF7F0] text-[#0B3D2C] border border-[#E8D9B8] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('upload')}
            aria-label="Ingest Audio"
            title="Ingest Audio"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] transition-colors"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('live')}
            aria-label="Open Live Microphone"
            title="Open Live Microphone"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 bg-white hover:bg-[#FAF7F0] text-[#0B3D2C] border border-[#E8D9B8] transition-colors"
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>
      </div>

      <SessionMetricsGrid sessions={sessions} />

      <div className="bg-white border border-[#E8D9B8] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0B3D2C]">Start or Resume Court Review</h3>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            Upload a consented court proceeding recording, load the benchmark demo, or open your saved session archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-sm font-bold transition-colors whitespace-nowrap"
          >
            Upload Case Audio
          </button>
          <button
            type="button"
            disabled={isDemoLoading}
            onClick={handleLoadDemo}
            className="min-h-[44px] px-5 py-2.5 bg-[#FAF7F0] hover:bg-[#E8D9B8] border border-[#C9A86A] text-[#0B3D2C] text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {isDemoLoading ? 'Loading Demo...' : 'Load Demo'}
          </button>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-[#FAF7F0] border border-[#E8D9B8] text-[#0B3D2C] text-sm font-bold transition-colors whitespace-nowrap"
            >
              Session Archive
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
