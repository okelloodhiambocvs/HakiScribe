import React, { useEffect, useState } from 'react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { generateQrDataUrl, sanitizeShareUrl } from '../utils/qrShare';

interface QrAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  targetUrl: string;
}

export const QrAccessModal: React.FC<QrAccessModalProps> = ({
  isOpen,
  onClose,
  title = 'Quick QR Access',
  subtitle = 'Scan with a phone or paste the link into your workflow.',
  targetUrl,
}) => {
  const [qrSrc, setQrSrc] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const safeUrl = sanitizeShareUrl(targetUrl);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    generateQrDataUrl(safeUrl, 192)
      .then((dataUrl) => {
        if (active) setQrSrc(dataUrl);
      })
      .catch(() => {
        if (active) setQrSrc('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, safeUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="w-full max-w-sm bg-[#FAF7F0] border border-[#C9A86A] p-5 space-y-4 shadow-xl text-[#1F2A24]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#0B3D2C]" />
            <h3 id="qr-modal-title" className="text-base font-bold text-[#0B3D2C]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="p-1 text-[#57534E] hover:text-[#0B3D2C] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#57534E] leading-relaxed">{subtitle}</p>

        <div className="flex justify-center bg-white border border-[#E8D9B8] p-3">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="Scannable QR code for HakiScribe-AI"
              className="w-44 h-44 object-contain"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-xs text-[#78716C]">
              Generating QR...
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={safeUrl}
            aria-label="Shareable URL"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E8D9B8] text-[#1F2A24] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1.5 bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0] text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
