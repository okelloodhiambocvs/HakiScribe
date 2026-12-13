import React from 'react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  title?: string;
}

interface NotificationToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none px-4 md:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';
        const isSuccess = toast.type === 'success';

        const borderColor = isError
          ? 'border-[#B91C1C]'
          : isWarning
          ? 'border-[#B45309]'
          : isSuccess
          ? 'border-[#137333]'
          : 'border-[#0B3D2C]';

        const labelColor = isError
          ? 'text-[#B91C1C]'
          : isWarning
          ? 'text-[#B45309]'
          : isSuccess
          ? 'text-[#137333]'
          : 'text-[#0B3D2C]';

        const typeLabel = isError
          ? 'Error'
          : isWarning
          ? 'Warning'
          : isSuccess
          ? 'Confirmed'
          : 'Notice';

        return (
          <div
            key={toast.id}
            role="alert"
            className={`pointer-events-auto flex items-start justify-between gap-3 p-4 shadow-md border-2 ${borderColor} bg-[#FFFFFF]`}
          >
            <div className="flex-1 text-base">
              <div className={`text-xs font-bold uppercase tracking-wider mb-1 ${labelColor}`}>
                {typeLabel}
              </div>
              {toast.title && (
                <div className="font-bold text-[#1F2A24] text-base mb-0.5">
                  {toast.title}
                </div>
              )}
              <div className="text-[#1F2A24] leading-relaxed font-medium">
                {toast.message}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-[11px] font-bold text-[#78716C] hover:text-[#1F2A24] px-2 py-1 border border-[#E8D9B8] transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              Dismiss
            </button>
          </div>
        );
      })}
    </div>
  );
};
