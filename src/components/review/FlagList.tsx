import React, { useState } from 'react';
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

export const FlagList: React.FC<FlagListProps> = ({
  flags,
  hasReviewer,
  onDecideFlag,
  onNotify,
}) => {
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [validationError, setValidationError] = useState<string | null>(null);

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
    const reasonToSave = inputReason || (decision === 'ACCEPT' ? 'Accepted AI suggestion' : '');
    onDecideFlag(flag, decision, reasonToSave, suggestionText);

    setReasons((prev) => ({ ...prev, [flag.id]: '' }));
    if (onNotify) {
      onNotify(
        `Flag #${flag.id} (${flag.flag_type}) decided as ${decision}.`,
        'success'
      );
    }
  };

  const filteredFlags = flags.filter((f) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'UNCLEAR') return f.flag_type === 'UNCLEAR_PASSAGE';
    if (categoryFilter === 'LEGAL') return f.flag_type === 'LEGAL_TERM';
    if (categoryFilter === 'SPEAKER') return f.flag_type === 'SPEAKER_ATTRIBUTION';
    if (categoryFilter === 'NUMBERS') return f.flag_type === 'NUMBER_OR_DATE';
    if (categoryFilter === 'LANGUAGE') return f.flag_type === 'LANGUAGE_SWITCH';
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-[#0B3D2C]">
          Review Guardrail Flags ({flags.length})
        </h3>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'UNCLEAR', label: 'Unclear' },
            { id: 'LEGAL', label: 'Legal Terms' },
            { id: 'SPEAKER', label: 'Attribution' },
            { id: 'NUMBERS', label: 'Numbers & Dates' },
            { id: 'LANGUAGE', label: 'Code-Switching' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[44px] px-3 py-1.5 font-semibold transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-[#0B3D2C] text-white'
                  : 'bg-[#E8D9B8]/60 text-[#57534E] hover:bg-[#E8D9B8]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {validationError && (
        <div className="text-base font-medium text-[#B45309]">
          {validationError}
        </div>
      )}

      {filteredFlags.length === 0 ? (
        <div className="text-center py-4 text-base text-[#78716C] space-y-1">
          <p className="italic">No flags under the "{categoryFilter}" category on this segment.</p>
          <p className="text-sm">Automated review runs when the desk opens with a new transcript.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredFlags.map((flag) => {
            const isResolved = flag.status === 'RESOLVED';
            const isDismissed = flag.status === 'DISMISSED';
            const isRetained = flag.status === 'RETAINED';
            const isOpen = flag.status === 'OPEN';
            const currentReason = reasons[flag.id] || '';

            return (
              <div
                key={flag.id}
                className={`text-base space-y-2 border-b border-[#E8D9B8]/70 pb-4 ${isDismissed ? 'opacity-70' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#0B3D2C] text-sm uppercase tracking-wider">
                      {flag.flag_type.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`font-extrabold text-xs uppercase tracking-wider ${
                        flag.severity === 'HIGH'
                          ? 'text-[#B91C1C]'
                          : flag.severity === 'MEDIUM'
                          ? 'text-[#B45309]'
                          : 'text-stone-600'
                      }`}
                    >
                      [{flag.severity}]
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

                <div className="text-base text-[#1F2A24] space-y-0.5">
                  <div className="text-xs font-bold text-[#78716C] uppercase tracking-wider">
                    Verbatim Evidence Quote
                  </div>
                  <div className="font-mono italic text-[#0B3D2C] text-sm break-words">
                    "{flag.evidence}"
                  </div>
                </div>

                <p className="text-[#1F2A24] leading-relaxed">{flag.message}</p>

                {flag.suggestion && (
                  <div className="text-base space-y-0.5">
                    <div className="text-xs font-bold text-[#0B3D2C] uppercase tracking-wider">
                      Suggested Modification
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
                      placeholder="Reason for flag decision (mandatory for dismiss/retain)..."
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
          })}
        </div>
      )}
    </div>
  );
};

