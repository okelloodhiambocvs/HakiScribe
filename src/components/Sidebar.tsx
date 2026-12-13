import React, { useState } from 'react';
import { Mic } from 'lucide-react';
import { Step } from '../types';

interface SidebarProps {
  reviewer: string;
  onReviewerChange: (name: string) => void;
  mockMode?: boolean;
  onMockModeChange?: (val: boolean) => void;
  currentStep: Step;
  onNavigate: (step: Step) => void;
  onOpenAbout: () => void;
  onOpenHowItWorks: () => void;
  hasRecording: boolean;
  hasTranscript: boolean;
}

const BRAND_LOGO_PATH = '/assets/aistudio/HakiScribe-AI_Justice_Logo_2f857374.png';

export const Sidebar: React.FC<SidebarProps> = ({
  reviewer,
  onReviewerChange,
  currentStep,
  onNavigate,
  onOpenAbout,
  onOpenHowItWorks,
  hasRecording,
  hasTranscript,
}) => {
  const [logoError, setLogoError] = useState(false);

  const navItems: {
    id: Step;
    label: string;
    hasMicIcon?: boolean;
    tag?: string;
    disabled?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
    },
    {
      id: 'upload',
      label: 'Audio Ingestion',
    },
    {
      id: 'live',
      label: 'Live Microphone',
      hasMicIcon: true,
      tag: 'Live',
    },
    {
      id: 'transcribe',
      label: 'Transcription',
      disabled: !hasRecording,
    },
    {
      id: 'review',
      label: 'Review Desk',
      disabled: !hasTranscript,
    },
    {
      id: 'export',
      label: 'Draft Export',
      disabled: !hasTranscript,
    },
    {
      id: 'history',
      label: 'Session Archive',
    },
  ];

  return (
    <aside className="w-full md:w-72 bg-[#0B3D2C] p-5 flex flex-col justify-between shrink-0 md:min-h-screen text-[#FAF7F0]">
      <div className="flex flex-col gap-5">
        <div className="py-1">
          {!logoError ? (
            <img
              src={BRAND_LOGO_PATH}
              alt="HakiScribe-AI Judicial Review Desk"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-full h-auto block object-contain"
            />
          ) : (
            <div className="py-1">
              <div className="text-lg font-extrabold text-white tracking-tight">
                HakiScribe-<span className="text-[#C9A86A]">AI</span>
              </div>
              <div className="text-[10px] font-bold text-[#E8D9B8] uppercase tracking-widest mt-0.5">
                Judicial Review Desk
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#C9A86A]">
            Reviewer Name <span className="text-[#FCA5A5]">*</span>
          </label>
          <input
            type="text"
            value={reviewer}
            onChange={(e) => onReviewerChange(e.target.value)}
            placeholder="e.g. Karani Wa Mahakama"
            className="w-full px-2.5 py-1.5 text-xs bg-[#051F16] border border-[#C9A86A]/70 text-[#FAF7F0] placeholder-[#E8D9B8]/45 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
            aria-label="Reviewer full name"
          />
          {!reviewer.trim() ? (
            <p className="text-[10px] text-[#FDE68A] font-semibold">
              Reviewer identity required for official audit ledger
            </p>
          ) : (
            <p className="text-[10px] text-[#86EFAC] font-semibold truncate">
              Signed in: {reviewer}
            </p>
          )}
        </div>

        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          <div className="text-[10px] font-bold text-[#C9A86A] uppercase tracking-wider px-2 py-1">
            Workflow Actions
          </div>
          {navItems.map((item) => {
            const isActive = currentStep === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold transition-colors text-left ${
                  isActive
                    ? 'bg-[#C9A86A] text-[#0B3D2C]'
                    : item.disabled
                    ? 'text-white/35 bg-transparent cursor-not-allowed opacity-45'
                    : 'text-[#FAF7F0] hover:bg-[#082E21] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.hasMicIcon && (
                    <Mic className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0B3D2C]' : 'text-[#C9A86A]'}`} />
                  )}
                  <span className="truncate leading-tight">{item.label}</span>
                </div>
                {item.tag && (
                  <span
                    className={`text-[10px] uppercase font-bold tracking-wider ${
                      isActive ? 'text-[#0B3D2C]' : 'text-[#C9A86A]'
                    }`}
                  >
                    {item.tag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 pt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={onOpenAbout}
          className="text-xs font-bold text-[#FAF7F0] hover:text-[#C9A86A] transition-colors"
        >
          About Us
        </button>
        <button
          type="button"
          onClick={onOpenHowItWorks}
          className="text-xs font-bold text-[#FAF7F0] hover:text-[#C9A86A] transition-colors"
        >
          How It Works
        </button>
      </div>
    </aside>
  );
};

