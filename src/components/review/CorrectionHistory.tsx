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
        <p className="text-base text-gray-500 italic py-1">No human edits recorded yet.</p>
      ) : (
        <div className="space-y-3 max-h-48 overflow-y-auto">
          {corrections.map((corr) => (
            <div key={corr.id} className="text-base space-y-1 font-mono">
              <div className="flex items-center justify-between text-gray-500 text-xs">
                <span>
                  {corr.created_at.slice(0, 19).replace('T', ' ')} - {corr.reviewer_name}
                </span>
                <span className="font-bold text-[#0B3D2C]">[{corr.field}]</span>
              </div>
              <div className="text-[#1F2A24] font-medium text-sm">
                <span className="text-red-700 line-through mr-1">{corr.before_text}</span>
                <span className="text-[#137333] font-bold">-&gt; {corr.after_text}</span>
              </div>
              {corr.reason && (
                <div className="text-sm text-gray-600 font-sans italic">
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

