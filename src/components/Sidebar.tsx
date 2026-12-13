import React, { useState } from 'react';
import { LogOut, Menu, QrCode, X } from 'lucide-react';
import { Step } from '../types';
import { User } from '../../shared/types';

interface SidebarProps {
  reviewer: string;
  authUser: User | null;
  onSignOut: () => void;
  onRequestSignIn: () => void;
  mockMode?: boolean;
  onMockModeChange?: (val: boolean) => void;
  currentStep: Step;
  onNavigate: (step: Step) => void;
  onOpenAbout: () => void;
  onOpenHowItWorks: () => void;
  onOpenFaq: () => void;
  onOpenQr?: () => void;
  hasRecording: boolean;
  hasTranscript: boolean;
}

const BRAND_LOGO_PATH = '/assets/aistudio/HakiScribe-AI_Justice_Logo_2f857374.png';

export const Sidebar: React.FC<SidebarProps> = ({
  reviewer,
  authUser,
  onSignOut,
  onRequestSignIn,
  currentStep,
  onNavigate,
  onOpenAbout,
  onOpenHowItWorks,
  onOpenFaq,
  onOpenQr,
  hasRecording,
  hasTranscript,
}) => {
  const [logoError, setLogoError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    id: Step;
    label: string;
    tag?: string;
    disabled?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'upload', label: 'Audio Ingestion' },
    { id: 'live', label: 'Live Microphone', tag: 'Live' },
    { id: 'transcribe', label: 'Transcription', disabled: !hasRecording },
    { id: 'review', label: 'Review Desk', disabled: !hasTranscript },
    { id: 'export', label: 'Draft Export', disabled: !hasTranscript },
    { id: 'history', label: 'Session Archive' },
  ];

  const handleSelectNav = (step: Step) => {
    setMobileMenuOpen(false);
    onNavigate(step);
  };

  const handleOpenAbout = () => {
    setMobileMenuOpen(false);
    onOpenAbout();
  };

  const handleOpenHowItWorks = () => {
    setMobileMenuOpen(false);
    onOpenHowItWorks();
  };

  const handleOpenFaq = () => {
    setMobileMenuOpen(false);
    onOpenFaq();
  };

  const sidebarBody = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col gap-5">
        <div className="py-1 hidden md:block">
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

        <div className="p-3 bg-[#051F16] border border-[#C9A86A]/50">
          {authUser ? (
            <div className="space-y-2">
              <div className="text-sm font-bold text-[#FAF7F0] truncate">
                {authUser.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="w-full min-h-[36px] px-2.5 py-1.5 inline-flex items-center justify-center gap-1.5 bg-[#0B3D2C] hover:bg-[#13533d] border border-[#C9A86A]/50 text-[#FAF7F0] text-xs font-bold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onRequestSignIn();
              }}
              className="w-full min-h-[36px] px-2.5 py-1.5 bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] text-xs font-bold transition-colors"
            >
              Sign in to Workspace
            </button>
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
                onClick={() => handleSelectNav(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 text-sm font-bold transition-colors text-left ${
                  isActive
                    ? 'bg-[#C9A86A] text-[#0B3D2C]'
                    : item.disabled
                    ? 'text-white/35 bg-transparent cursor-not-allowed opacity-45'
                    : 'text-[#FAF7F0] hover:bg-[#082E21] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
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

      <div className="mt-6 pt-4 border-t border-[#16543E] space-y-2">
        <div className="flex flex-nowrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleOpenAbout}
            className="min-h-[36px] px-1 text-xs font-bold text-[#FAF7F0] hover:text-[#C9A86A] transition-colors whitespace-nowrap shrink-0"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={handleOpenHowItWorks}
            className="min-h-[36px] px-1 text-xs font-bold text-[#FAF7F0] hover:text-[#C9A86A] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={handleOpenFaq}
            className="min-h-[36px] px-1 text-xs font-bold text-[#FAF7F0] hover:text-[#C9A86A] transition-colors whitespace-nowrap shrink-0"
          >
            FAQ
          </button>
        </div>
        {onOpenQr && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenQr();
            }}
            aria-label="Open QR Code for Mobile Access"
            title="Open QR Code"
            className="min-h-[32px] px-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#C9A86A] hover:text-white transition-colors whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Access</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Compact Sticky Mobile Top Bar (< 10% viewport height) */}
      <header className="md:hidden sticky top-0 z-40 h-14 bg-[#0B3D2C] text-[#FAF7F0] px-3 flex items-center justify-between gap-2 border-b border-[#C9A86A]/40">
        <div className="flex items-center gap-2 min-w-0">
          {!logoError ? (
            <img
              src={BRAND_LOGO_PATH}
              alt="HakiScribe-AI"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-8 w-auto object-contain shrink-0"
            />
          ) : (
            <span className="text-base font-extrabold tracking-tight text-white">
              HakiScribe-<span className="text-[#C9A86A]">AI</span>
            </span>
          )}
          {authUser && (
            <span className="text-xs font-semibold text-[#E8D9B8] truncate">
              {authUser.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenQr && (
            <button
              type="button"
              onClick={onOpenQr}
              aria-label="Open QR Code for Mobile Access"
              title="Open QR Code"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#C9A86A] hover:text-white"
            >
              <QrCode className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (authUser) {
                onSignOut();
              } else {
                onRequestSignIn();
              }
            }}
            className="min-h-[34px] px-2.5 py-1 bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] text-xs font-bold whitespace-nowrap"
          >
            {authUser ? 'Sign Out' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#C9A86A] hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[84vw] max-w-xs bg-[#0B3D2C] text-[#FAF7F0] p-5 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#16543E]">
              <span className="text-sm font-extrabold tracking-wide text-[#C9A86A] uppercase">
                Navigation &amp; Reviewer
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#FAF7F0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside className="hidden md:flex md:w-72 bg-[#0B3D2C] p-5 flex-col justify-between shrink-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto text-[#FAF7F0]">
        {sidebarBody}
      </aside>
    </>
  );
};
