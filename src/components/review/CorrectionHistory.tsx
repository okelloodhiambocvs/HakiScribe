import React from 'react';
import { Correction } from '../../types';

interface CorrectionHistoryProps {
  corrections: Correction[];
}

export const CorrectionHistory: React.FC<CorrectionHistoryProps> = ({ corrections }) => {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-bold text-[#0B3D2C]">
        Correction History on this Segment ({corrections.length})
      </h3>

      {corrections.length === 0 ? (
        <p className="text-sm text-gray-500 italic py-1">No human edits recorded yet.</p>
      ) : (
        <div className="space-y-3 max-h-48 overflow-y-auto">
          {corrections.map((corr) => (
            <div key={corr.id} className="text-sm space-y-1 border-b border-[#E8D9B8]/60 pb-2.5">
              <div className="flex items-center justify-between text-gray-500 text-xs">
                <span>
                  {corr.created_at.slice(0, 19).replace('T', ' ')} · {corr.reviewer_name}
                </span>
                <span className="font-semibold text-[#0B3D2C]">
                  {corr.field === 'text_current' ? 'Transcript Edit' : corr.field}
                </span>
              </div>
              <div className="text-[#1F2A24] text-sm space-y-0.5">
                <div className="text-red-800 line-through">{corr.before_text}</div>
                <div className="text-[#137333] font-medium">{corr.after_text}</div>
              </div>
              {corr.reason && (
                <div className="text-xs text-gray-600 italic">
                  Reason: {corr.reason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

