import React, { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { Recording, Step, AuditEvent } from '../types';
import { ApiClient } from '../services/apiClient';
import { AppStorage } from '../services/storage';

interface HistoryViewProps {
  reviewer: string;
  onNavigate: (step: Step) => void;
  onSelectSession: (recording: Recording) => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  reviewer,
  onNavigate,
  onSelectSession,
  onNotify,
}) => {
  const [sessions, setSessions] = useState<Recording[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'duration'>('newest');

  const [sessionToDelete, setSessionToDelete] = useState<Recording | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [selectedAuditSession, setSelectedAuditSession] = useState<Recording | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const fetchSessions = async () => {
    setIsLoading(true);
    try {
      const list = await ApiClient.listSessions();
      setSessions(list as any);
    } catch (err: any) {
      onNotify('Failed to retrieve session list: ' + err.message, 'error');
      const rec = AppStorage.getRecording();
      setSessions(rec ? [rec] : []);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleOpenAudit = async (session: Recording) => {
    setSelectedAuditSession(session);
    setIsLoadingAudit(true);
    try {
      const events = await ApiClient.getAuditEvents(session.id);
      setAuditEvents(events);
    } catch {
      setAuditEvents([]);
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return;
    if (deleteConfirmation.trim().toUpperCase() !== 'DELETE') {
      onNotify('Type DELETE to confirm permanent removal.', 'warning');
      return;
    }
    if (!reviewer.trim()) {
      onNotify('Reviewer name is required for content-free deletion logging.', 'warning');
      return;
    }

    setIsDeleting(true);
    try {
      await ApiClient.deleteSession(sessionToDelete.id, reviewer.trim(), 'DELETE');
      onNotify(`Session ${sessionToDelete.filename} permanently deleted.`, 'success');
      setSessionToDelete(null);
      setDeleteConfirmation('');
      await fetchSessions();
    } catch (err: any) {
      onNotify('Delete failed: ' + err.message, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredSessions = useMemo(() => {
    return sessions
      .filter((s) => {
        const matchesSearch =
          s.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.uploaded_by.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.sha256.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesStatus =
          statusFilter === 'ALL' || (s.status || 'UPLOADED') === statusFilter;

        const matchesSource =
          sourceFilter === 'ALL' || (s.capture_source || 'upload') === sourceFilter;

        return matchesSearch && matchesStatus && matchesSource;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        }
        return b.duration_sec - a.duration_sec;
      });
  }, [sessions, searchQuery, statusFilter, sourceFilter, sortBy]);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0B3D2C]">
            Session Archive &amp; History
          </h2>
          <p className="text-base text-[#57534E] mt-1 leading-relaxed">
            Browse, search, audit, and resume historical judicial transcription sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSessions}
          disabled={isLoading}
          aria-label="Refresh session archive"
          title="Refresh session archive"
          className="p-2.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#C9A86A] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by case filename, reviewer, or SHA-256..."
            className="w-full px-3 py-2 text-sm bg-white border border-[#C9A86A] text-[#1F2A24] placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#E8D9B8] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            aria-label="Filter by session status"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPLOADED">Uploaded (Raw Audio)</option>
            <option value="TRANSCRIBED">Transcribed (Needs Review)</option>
            <option value="REVIEWING">In Human Review</option>
            <option value="EXPORTED">Exported Draft</option>
          </select>
        </div>

        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#E8D9B8] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
            aria-label="Sort sessions"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="duration">Sort: Longest Duration</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-base text-[#57534E]">
          Loading courtroom sessions from database...
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="text-center py-12 space-y-3">
          <h3 className="text-lg font-bold text-[#0B3D2C]">No matching sessions found</h3>
          <p className="text-base text-[#57534E] max-w-md mx-auto">
            {searchQuery || statusFilter !== 'ALL'
              ? 'Try adjusting your search criteria or resetting the filters.'
              : 'No judicial sessions have been recorded or uploaded yet.'}
          </p>
          {(searchQuery || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setSourceFilter('ALL');
              }}
              className="px-4 py-2 bg-[#C9A86A] text-[#0B3D2C] text-sm font-bold hover:bg-[#b89657]"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredSessions.map((session) => {
            const statusLabel = session.status || 'UPLOADED';
            const isCompleted = statusLabel === 'EXPORTED';
            const isPendingReview =
              statusLabel === 'TRANSCRIBED' || statusLabel === 'REVIEWING';

            return (
              <div
                key={session.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base text-[#0B3D2C] truncate">
                      {session.filename}
                    </span>
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isCompleted
                          ? 'text-emerald-800'
                          : isPendingReview
                          ? 'text-amber-800'
                          : 'text-stone-700'
                      }`}
                    >
                      [{statusLabel}]
                    </span>
                    <span className="text-xs font-semibold text-[#78716C] uppercase">
                      / {session.capture_source === 'live' ? 'Live Stream' : 'Audio Upload'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-[#78716C]">
                    <span>
                      Duration: <strong>{formatDuration(session.duration_sec)}</strong>
                    </span>
                    <span>/</span>
                    <span>
                      Officer: <strong>{session.uploaded_by}</strong>
                    </span>
                    <span>/</span>
                    <span>Recorded: {formatDate(session.created_at)}</span>
                  </div>

                  <div className="text-xs text-[#78716C] font-mono truncate">
                    SHA-256: {session.sha256}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      AppStorage.setRecording(session);
                      onSelectSession(session);
                      onNavigate('review');
                    }}
                    className="px-3.5 py-2 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] font-bold text-sm transition-colors"
                  >
                    Open Review
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      AppStorage.setRecording(session);
                      onSelectSession(session);
                      onNavigate('export');
                    }}
                    className="px-3.5 py-2 bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] font-bold text-sm transition-colors"
                  >
                    Export Draft
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenAudit(session)}
                    className="px-3.5 py-2 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] font-semibold text-sm transition-colors"
                  >
                    Audit
                  </button>

                  <button
                    type="button"
                    onClick={() => setSessionToDelete(session)}
                    aria-label={`Delete ${session.filename}`}
                    title={`Delete ${session.filename}`}
                    className="p-2 bg-red-50 hover:bg-red-100 text-[#B91C1C] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Audit Log Modal */}
      {selectedAuditSession && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl border border-[#C9A86A]">
            <div className="p-4 border-b border-[#E8D9B8] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg text-[#0B3D2C]">
                  Audit Trail: {selectedAuditSession.filename}
                </h3>
                <p className="text-base text-[#57534E]">
                  Immutable ledger of session lifecycle, reviews, and corrections
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuditSession(null)}
                className="text-sm font-bold text-[#78716C] hover:text-[#1F2A24] px-2.5 py-1 border border-[#E8D9B8]"
              >
                Close
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3">
              {isLoadingAudit ? (
                <div className="text-center py-8 text-base text-[#57534E]">
                  Loading session audit events...
                </div>
              ) : auditEvents.length === 0 ? (
                <div className="text-center py-8 text-base text-[#57534E]">
                  No audit events found for this session.
                </div>
              ) : (
                auditEvents.map((event) => (
                  <div key={event.id} className="p-3 bg-[#FAF7F0] border border-[#E8D9B8] text-base space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0B3D2C] uppercase text-xs">
                        {event.action}
                      </span>
                      <span className="text-xs text-[#78716C]">{formatDate(event.timestamp)}</span>
                    </div>
                    <div className="text-[#1F2A24] font-medium">{event.details}</div>
                    <div className="text-xs text-[#78716C] font-mono">Actor: {event.actor}</div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t border-[#E8D9B8] bg-[#FAF7F0] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAuditSession(null)}
                className="px-4 py-2 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
              >
                Close Audit Trail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {sessionToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-2xl border-2 border-[#B91C1C] space-y-4">
            <h3 className="text-lg font-bold text-[#0B3D2C]">
              Confirm Permanent Deletion
            </h3>
            <p className="text-base text-[#57534E] leading-relaxed">
              This action will permanently purge the recording{' '}
              <strong>{sessionToDelete.filename}</strong>, its audio file, and all associated transcript segments. A content-free deletion log entry will be recorded in compliance with Kenyan judicial archiving rules.
            </p>
            <div>
              <label className="block text-sm font-bold text-[#0B3D2C] mb-1">
                Type DELETE to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 text-base bg-[#FAF7F0] border border-[#C9A86A] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSessionToDelete(null);
                  setDeleteConfirmation('');
                }}
                className="px-4 py-2 bg-[#FAF7F0] border border-[#E8D9B8] text-[#1F2A24] font-semibold text-sm hover:bg-[#E8D9B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting || deleteConfirmation.trim().toUpperCase() !== 'DELETE'}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-[#B91C1C] text-white font-bold text-sm hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
