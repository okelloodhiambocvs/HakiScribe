import React from 'react';
import { X } from 'lucide-react';

interface SelectedFileCardProps {
  file: File;
  computedSha: string | null;
  formatFileSize: (bytes: number) => string;
  onRemove: () => void;
}

export const SelectedFileCard: React.FC<SelectedFileCardProps> = ({
  file,
  computedSha,
  formatFileSize,
  onRemove,
}) => (
  <div className="space-y-1.5 border border-[#E8D9B8] bg-white/80 px-3 py-2.5">
    <div className="flex items-center justify-between gap-2">
      <div className="text-sm font-bold text-[#0B3D2C] truncate">
        Selected File: {file.name}
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#78716C] hover:text-[#B91C1C]"
        aria-label="Remove selected file"
        title="Remove selected file"
      >
        <X className="w-4 h-4" />
      </button>
    </div>

    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
      <span>
        Size: <strong className="text-[#1F2A24] tabular-nums">{formatFileSize(file.size)}</strong>
      </span>
      {computedSha && (
        <span className="text-[#137333] font-semibold">
          Integrity verified
        </span>
      )}
    </div>
  </div>
);
