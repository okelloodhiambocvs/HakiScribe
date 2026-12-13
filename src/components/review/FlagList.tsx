import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Flag } from '../../types';

interface FlagListProps {
  flags: Flag[];
  hasReviewer: boolean;
  onDecideFlag: (
    flag: Flag,
    decision: 'ACCEPT' | 'DISMISS' | 'RETAIN',
    reason: string,
    suggestionText?: string
  ) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const FLAG_CATEGORY_OPTIONS = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'UNCLEAR', label: 'Unclear Audio or Text' },
  { id: 'LEGAL', label: 'Legal Terms' },
  { id: 'SPEAKER', label: 'Speaker Attribution' },
  { id: 'NUMBERS', label: 'Numbers & Dates' },
  { id: 'LANGUAGE', label: 'Language Switching' },
];

const FLAG_TYPE_LABELS: Record<string, string> = {
  UNCLEAR_PASSAGE: 'Unclear Passage',
  LEGAL_TERM: 'Legal Term',
  SPEAKER_ATTRIBUTION: 'Speaker Attribution',
  NUMBER_OR_DATE: 'Number or Date',
  LANGUAGE_SWITCH: 'Language Switch',
};

const SEVERITY_LABELS: Record<string, string> = {
  HIGH: 'High priority',
  MEDIUM: 'Medium priority',
  LOW: 'Note',
};

export const FlagList: React.FC<FlagListProps> = ({
  flags,
  hasReviewer,
  onDecideFlag,
  onNotify,
}) => {
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedFlagId, setSelectedFlagId] = useState<number | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const filteredFlags = flags.filter((f) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'UNCLEAR') return f.flag_type === 'UNCLEAR_PASSAGE';
    if (categoryFilter === 'LEGAL') return f.flag_type === 'LEGAL_TERM';
    if (categoryFilter === 'SPEAKER') return f.flag_type === 'SPEAKER_ATTRIBUTION';
    if (categoryFilter === 'NUMBERS') return f.flag_type === 'NUMBER_OR_DATE';
    if (categoryFilter === 'LANGUAGE') return f.flag_type === 'LANGUAGE_SWITCH';
    return true;
  });

  useEffect(() => {
    if (filteredFlags.length === 0) {
      setSelectedFlagId(null);
    } else if (!filteredFlags.some((f) => f.id === selectedFlagId)) {
      setSelectedFlagId(filteredFlags[0].id);
    }
  }, [flags, categoryFilter, filteredFlags, selectedFlagId]);

  const activeFlag =
    filteredFlags.find((f) => f.id === selectedFlagId) || filteredFlags[0] || null;
  const activePos = activeFlag
    ? filteredFlags.findIndex((f) => f.id === activeFlag.id)
    : -1;

  const handleAction = (
    flag: Flag,
    decision: 'ACCEPT' | 'DISMISS' | 'RETAIN',
    suggestionText?: string
  ) => {
    if (!hasReviewer) {
      const msg = 'Enter your reviewer name in the left panel first.';
      setValidationError(msg);
      if (onNotify) onNotify(msg, 'warning');
      return;
    }

    const inputReason = (reasons[flag.id] || '').trim();
    if (!inputReason && decision !== 'ACCEPT') {
      const msg = 'Please specify a reason before dismissing or retaining a flag.';
      setValidationError(msg);
      if (onNotify) onNotify(msg, 'warning');
      return;
    }

    setValidationError(null);
    const reasonToSave = inputReason || (decision === 'ACCEPT' ? 'Accepted suggested correction' : '');
    onDecideFlag(flag, decision, reasonToSave, suggestionText);

    setReasons((prev) => ({ ...prev, [flag.id]: '' }));
    if (onNotify) {
      onNotify(
        `Flag #${flag.id} (${FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type}) decided as ${decision}.`,
        'success'
      );
    }
  };

  const stepFlag = (delta: number) => {
    if (filteredFlags.length === 0) return;
    const base = activePos >= 0 ? activePos : 0;
    const nextPos = Math.max(0, Math.min(filteredFlags.length - 1, base + delta));
    const nextFlag = filteredFlags[nextPos];
    if (nextFlag) setSelectedFlagId(nextFlag.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Review Flags ({flags.length})
          </h3>
          <p className="text-xs text-[#57534E]">
            Check flagged phrases against the courtroom audio and record your decision.
          </p>
        </div>

        <div className="w-full sm:w-56">
          <label
            htmlFor="flag-category-select"
            className="block text-[11px] font-bold text-[#78716C] uppercase tracking-wider mb-1"
          >
            Filter by Category
          </label>
          <select
            id="flag-category-select"
            aria-label="Filter review flags by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
          >
            {FLAG_CATEGORY_OPTIONS.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {validationError && (
        <div className="text-sm font-medium text-[#B45309]">
          {validationError}
        </div>
      )}

      {filteredFlags.length === 0 ? (
        <div className="text-center py-4 text-sm text-[#78716C] space-y-1">
          <p className="italic">No items flagged in this category for this passage.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredFlags.length > 1 && activeFlag && (
            <div className="bg-[#FAF7F0] border border-[#E8D9B8] p-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="flag-item-select"
                  className="block text-[11px] font-bold text-[#78716C] uppercase tracking-wider mb-1"
                >
                  Select Flag ({activePos + 1} of {filteredFlags.length})
                </label>
                <select
                  id="flag-item-select"
                  aria-label="Select flag to review"
                  value={String(activeFlag.id)}
                  onChange={(e) => setSelectedFlagId(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm font-semibold text-[#0B3D2C] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
                >
                  {filteredFlags.map((flag, i) => {
                    const typeLabel = FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type.replace(/_/g, ' ');
                    const quote = flag.evidence.length > 36 ? `${flag.evidence.slice(0, 36)}...` : flag.evidence;
                    return (
                      <option key={flag.id} value={String(flag.id)}>
                        {i + 1}. {typeLabel} ({flag.status}) — "{quote}"
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stepFlag(-1)}
                  disabled={activePos <= 0}
                  aria-label="Previous flag"
                  className="min-h-[44px] px-3 inline-flex items-center gap-1 bg-white border border-[#C9A86A] text-[#0B3D2C] text-xs font-bold hover:bg-[#FAF7F0] disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepFlag(1)}
                  disabled={activePos < 0 || activePos >= filteredFlags.length - 1}
                  aria-label="Next flag"
                  className="min-h-[44px] px-3 inline-flex items-center gap-1 bg-[#0B3D2C] text-[#FAF7F0] text-xs font-bold hover:bg-[#082E21] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeFlag && (() => {
            const flag = activeFlag;
            const isResolved = flag.status === 'RESOLVED';
            const isDismissed = flag.status === 'DISMISSED';
            const isRetained = flag.status === 'RETAINED';
            const isOpen = flag.status === 'OPEN';
            const currentReason = reasons[flag.id] || '';
            const typeLabel = FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type.replace(/_/g, ' ');
            const severityLabel = SEVERITY_LABELS[flag.severity] || flag.severity;

            return (
              <div
                key={flag.id}
                className={`text-sm space-y-3 border-b border-[#E8D9B8]/70 pb-4 ${isDismissed ? 'opacity-75' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#0B3D2C] text-sm">
                      {typeLabel}
                    </span>
                    <span
                      className={`font-bold text-xs ${
                        flag.severity === 'HIGH'
                          ? 'text-[#B91C1C]'
                          : flag.severity === 'MEDIUM'
                          ? 'text-[#B45309]'
                          : 'text-stone-600'
                      }`}
                    >
                      ({severityLabel})
                    </span>
                  </div>

                  <span
                    className={`font-bold text-xs uppercase tracking-wider shrink-0 ${
                      isResolved
                        ? 'text-emerald-800'
                        : isDismissed
                        ? 'text-stone-600'
                        : 'text-amber-800'
                    }`}
                  >
                    {flag.status}
                  </span>
                </div>

                <div className="text-sm text-[#1F2A24] space-y-0.5">
                  <div className="text-xs font-bold text-[#78716C] uppercase tracking-wider">
                    Quoted Audio Text
                  </div>
                  <div className="italic text-[#0B3D2C] text-sm break-words">
                    "{flag.evidence}"
                  </div>
                </div>

                <p className="text-[#1F2A24] leading-relaxed">{flag.message}</p>

                {flag.suggestion && (
                  <div className="text-sm space-y-0.5">
                    <div className="text-xs font-bold text-[#0B3D2C] uppercase tracking-wider">
                      Suggested Correction
                    </div>
                    <div className="font-medium text-[#0B3D2C] break-words">
                      "{flag.suggestion}"
                    </div>
                  </div>
                )}

                {isOpen || isRetained ? (
                  <div className="pt-1 space-y-2">
                    <input
                      type="text"
                      placeholder="Reason for decision (required when dismissing or retaining)..."
                      value={currentReason}
                      onChange={(e) => {
                        setReasons({ ...reasons, [flag.id]: e.target.value });
                        setValidationError(null);
                      }}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#C9A86A] text-sm text-[#1F2A24] focus:outline-none focus:ring-1 focus:ring-[#0B3D2C]"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {flag.suggestion && (
                        <button
                          type="button"
                          onClick={() => handleAction(flag, 'ACCEPT', flag.suggestion!)}
                          className="min-h-[44px] w-full sm:w-auto px-4 py-2 bg-[#137333] hover:bg-[#0e5726] text-white font-bold text-sm transition-colors"
                        >
                          Accept Suggestion
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAction(flag, 'DISMISS')}
                        className="min-h-[44px] flex-1 sm:flex-none px-4 py-2 bg-red-50 hover:bg-red-100 text-[#B91C1C] font-semibold text-sm transition-colors"
                      >
                        Dismiss Flag
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAction(flag, 'RETAIN')}
                        className="min-h-[44px] flex-1 sm:flex-none px-4 py-2 bg-[#E8D9B8]/70 hover:bg-[#E8D9B8] text-[#0B3D2C] font-semibold text-sm transition-colors"
                      >
                        Retain for Review
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[#78716C] italic pt-1">
                    Decided by <strong>{flag.resolved_by || 'Reviewer'}</strong> as{' '}
                    <strong className="uppercase">{flag.status}</strong>
                    {flag.reason ? ` - Reason: "${flag.reason}"` : ''}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

