import React from 'react';
import { AuditEvent, Recording } from '../../types';

interface AuditTrailModalProps {
  session: Recording | null;
  events: AuditEvent[];
  isLoading: boolean;
  formatDate: (dateStr: string) => string;
  onClose: () => void;
}

export const AuditTrailModal: React.FC<AuditTrailModalProps> = ({
  session,
  events,
  isLoading,
  formatDate,
  onClose,
}) => {
  if (!session) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#C9A86A]">
        <div className="p-4 border-b border-[#E8D9B8] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-lg text-[#0B3D2C] truncate">
              Audit Trail: {session.filename}
            </h3>
            <p className="text-sm sm:text-base text-[#57534E]">
              Immutable ledger of session lifecycle, reviews, and corrections
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-3 py-2 text-sm font-bold text-[#78716C] hover:text-[#1F2A24] border border-[#E8D9B8] shrink-0"
          >
            Close
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {isLoading ? (
            <div className="text-center py-8 text-base text-[#57534E]">
              Loading session audit events...
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-8 text-base text-[#57534E]">
              No audit events found for this session.
            </div>
          ) : (
            events.map((event) => (
              <div key={event.id} className="p-3 bg-[#FAF7F0] border border-[#E8D9B8] text-base space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0B3D2C] uppercase text-xs">
                    {event.action}
                  </span>
                  <span className="text-xs text-[#78716C] tabular-nums">{formatDate(event.timestamp)}</span>
                </div>
                <div className="text-[#1F2A24] font-medium break-words">{event.details}</div>
                <div className="text-xs text-[#78716C] font-mono">Actor: {event.actor}</div>
              </div>
            ))
          )}
        </div>

        <div className="p-3 border-t border-[#E8D9B8] bg-[#FAF7F0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
          >
            Close Audit Trail
          </button>
        </div>
      </div>
    </div>
  );
};

interface DeleteSessionModalProps {
  session: Recording | null;
  confirmationText: string;
  isDeleting: boolean;
  onConfirmationChange: (val: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteSessionModal: React.FC<DeleteSessionModalProps> = ({
  session,
  confirmationText,
  isDeleting,
  onConfirmationChange,
  onCancel,
  onConfirm,
}) => {
  if (!session) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white max-w-md w-full p-5 sm:p-6 shadow-2xl border-2 border-[#B91C1C] space-y-4">
        <h3 className="text-lg font-bold text-[#0B3D2C]">
          Confirm Permanent Deletion
        </h3>
        <p className="text-base text-[#57534E] leading-relaxed">
          This action will permanently purge the recording{' '}
          <strong className="break-all">{session.filename}</strong>, its audio file, and all associated transcript segments. A content-free deletion log entry will be recorded in compliance with Kenyan judicial archiving rules.
        </p>
        <div>
          <label className="block text-sm font-bold text-[#0B3D2C] mb-1">
            Type DELETE to confirm:
          </label>
          <input
            type="text"
            value={confirmationText}
            onChange={(e) => onConfirmationChange(e.target.value)}
            placeholder="DELETE"
            className="w-full min-h-[44px] px-3 py-2 text-base bg-[#FAF7F0] border border-[#C9A86A] text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 bg-[#FAF7F0] border border-[#E8D9B8] text-[#1F2A24] font-semibold text-sm hover:bg-[#E8D9B8]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting || confirmationText.trim().toUpperCase() !== 'DELETE'}
            onClick={onConfirm}
            className="min-h-[44px] px-4 py-2 bg-[#B91C1C] text-white font-bold text-sm hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDeleting ? 'Deleting...' : 'Permanently Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
