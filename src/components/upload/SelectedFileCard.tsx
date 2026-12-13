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
  <div className="space-y-2 border border-[#E8D9B8] bg-white/70 p-4">
    <div className="flex items-center justify-between gap-2">
      <div className="text-base font-bold text-[#0B3D2C]">
        File Metadata &amp; Integrity Check
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#78716C] hover:text-[#B91C1C]"
        aria-label="Remove selected file"
        title="Remove selected file"
      >
        <X className="w-4 h-4" />
      </button>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-base pt-1">
      <div className="min-w-0">
        <span className="text-xs text-[#78716C] uppercase font-bold block">Filename</span>
        <span className="font-medium text-[#1F2A24] truncate block">{file.name}</span>
      </div>
      <div>
        <span className="text-xs text-[#78716C] uppercase font-bold block">Size</span>
        <span className="font-medium text-[#1F2A24] tabular-nums">{formatFileSize(file.size)}</span>
      </div>
      <div className="min-w-0">
        <span className="text-xs text-[#78716C] uppercase font-bold block">MIME Type</span>
        <span className="font-medium text-[#1F2A24] font-mono text-sm truncate block">
          {file.type || 'audio/wav'}
        </span>
      </div>
    </div>

    {computedSha && (
      <div className="text-sm font-mono text-[#57534E]">
        <span className="truncate block">SHA-256: {computedSha}</span>
      </div>
    )}
  </div>
);
