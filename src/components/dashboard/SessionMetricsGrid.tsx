import React from 'react';
import { Recording } from '../../types';

interface SessionMetricsGridProps {
  sessions: Recording[];
}

export const SessionMetricsGrid: React.FC<SessionMetricsGridProps> = ({ sessions }) => {
  const totalSessions = sessions.length;
  const awaitingReviewCount = sessions.filter((s) =>
    ['UPLOADED', 'TRANSCRIBED', 'REVIEWING'].includes(s.status || 'UPLOADED')
  ).length;
  const completedCount = sessions.filter((s) =>
    ['EXPORTED', 'ARCHIVED'].includes(s.status || '')
  ).length;
  const inProcessingCount = sessions.filter((s) => s.status === 'TRANSCRIBING').length;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#0B3D2C] p-4 sm:p-5 space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">Total Sessions</div>
        <div className="text-3xl font-extrabold text-[#0B3D2C] tabular-nums">{totalSessions}</div>
        <p className="text-xs text-[#57534E] truncate">Recorded or ingested hearings</p>
      </div>

      <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#C9A86A] p-4 sm:p-5 space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">Awaiting Review</div>
        <div className="text-3xl font-extrabold text-[#C9A86A] tabular-nums">{awaitingReviewCount}</div>
        <p className="text-xs text-[#57534E] truncate">Pending human verification</p>
      </div>

      <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#137333] p-4 sm:p-5 space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">Completed</div>
        <div className="text-3xl font-extrabold text-[#137333] tabular-nums">{completedCount}</div>
        <p className="text-xs text-[#57534E] truncate">Exported with audit log</p>
      </div>

      <div className="bg-white border border-[#E8D9B8] border-t-4 border-t-[#B45309] p-4 sm:p-5 space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">In Processing</div>
        <div className="text-3xl font-extrabold text-[#B45309] tabular-nums">{inProcessingCount}</div>
        <p className="text-xs text-[#57534E] truncate">Active ASR or diarization jobs</p>
      </div>
    </div>
  );
};
