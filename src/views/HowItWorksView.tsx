import React, { useState } from 'react';
import {
  ArrowLeft,
  UserCheck,
  Upload,
  Mic,
  AudioLines,
  ShieldAlert,
  ClipboardCheck,
  FileCheck2,
  Archive,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface HowItWorksViewProps {
  onBack: () => void;
}

interface ProcessStep {
  id: number;
  verb: string;
  title: string;
  barSummary: string;
  fullDesc: string;
  widthClass: string;
  barBg: string;
  barText: string;
  iconBg: string;
  isLaunch?: boolean;
  Icon: React.FC<{ className?: string }>;
}

export const HowItWorksView: React.FC<HowItWorksViewProps> = ({ onBack }) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const steps: ProcessStep[] = [
    {
      id: 1,
      verb: 'attest.',
      title: 'Reviewer Identity & Consent',
      barSummary: 'Sign in and confirm consented audio.',
      fullDesc:
        'Enter your reviewer name in the left panel to anchor every action in the immutable audit ledger, and confirm synthetic or consented courtroom audio before ingestion.',
      widthClass: 'md:w-[38%]',
      barBg: 'bg-[#137333]',
      barText: 'text-white',
      iconBg: 'text-white',
      Icon: UserCheck,
    },
    {
      id: 2,
      verb: 'validate.',
      title: 'Audio Validation & Hash',
      barSummary: 'Check format, 25MB cap, and SHA-256 hash.',
      fullDesc:
        'Upload WAV, MP3, M4A, AAC, OGG, OPUS, or WEBM courtroom audio or load the built-in demo. Files are verified against the 25MB threshold and fingerprinted with a SHA-256 hash.',
      widthClass: 'md:w-[46%]',
      barBg: 'bg-[#C9A86A]',
      barText: 'text-[#0B3D2C]',
      iconBg: 'text-[#0B3D2C]',
      Icon: Upload,
    },
    {
      id: 3,
      verb: 'capture.',
      title: 'Batch or Live Capture',
      barSummary: 'Send uploaded audio or record live turns.',
      fullDesc:
        'Submit uploaded courtroom audio into the batch transcription queue or open the Live Microphone to record consented speech turns in real time.',
      widthClass: 'md:w-[54%]',
      barBg: 'bg-[#B45309]',
      barText: 'text-white',
      iconBg: 'text-white',
      Icon: Mic,
    },
    {
      id: 4,
      verb: 'diarize.',
      title: 'Verbatim Diarization',
      barSummary: 'Transcribe English, Kiswahili, and mixed turns.',
      fullDesc:
        'Muse Voice Transcribe segments English, Kiswahili, and code-switched speech into timestamped speaker turns while locking original AI text permanently.',
      widthClass: 'md:w-[62%]',
      barBg: 'bg-[#0B3D2C]',
      barText: 'text-white',
      iconBg: 'text-[#C9A86A]',
      Icon: AudioLines,
    },
    {
      id: 5,
      verb: 'flag.',
      title: 'Evidence-Backed Flags',
      barSummary: 'Highlight numbers and citations backed by quotes.',
      fullDesc:
        'Automated review highlights uncertain numbers, dates, statutory sections, and disfluencies, automatically dropping any suggestion not supported by verbatim quotes.',
      widthClass: 'md:w-[70%]',
      barBg: 'bg-[#1E563B]',
      barText: 'text-white',
      iconBg: 'text-[#E8D9B8]',
      Icon: ShieldAlert,
    },
    {
      id: 6,
      verb: 'review.',
      title: 'Human Review Desk',
      barSummary: 'Play audio, map court roles, and log edit reasons.',
      fullDesc:
        'Play exact audio timestamps behind every segment, assign verified participant roles (Magistrate, Prosecutor, Advocate, Witness), resolve flags, and record a mandatory reason for every edit.',
      widthClass: 'md:w-[78%]',
      barBg: 'bg-[#8A6D2F]',
      barText: 'text-white',
      iconBg: 'text-[#FAF7F0]',
      Icon: ClipboardCheck,
    },
    {
      id: 7,
      verb: 'export.',
      title: 'Watermarked Draft Export',
      barSummary: 'Download watermarked DOCX draft with audit log!',
      fullDesc:
        'Generate and download a Word document (.docx) stamped "DRAFT - NOT CERTIFIED", complete with verbatim transcript, human edit ledger, unresolved issues, and bilingual orientation.',
      widthClass: 'md:w-[86%]',
      barBg: 'bg-[#0B3D2C]',
      barText: 'text-white',
      iconBg: 'text-[#C9A86A]',
      isLaunch: true,
      Icon: FileCheck2,
    },
    {
      id: 8,
      verb: 'archive.',
      title: 'Evaluation & Session Archive',
      barSummary: 'Track WER/CER metrics and preserve full audit trail.',
      fullDesc:
        'Review objective Word Error Rate (WER) and Character Error Rate (CER) metrics across English and Kiswahili transcripts and manage archived sessions safely.',
      widthClass: 'md:w-[86%]',
      barBg: 'bg-[#C9A86A]',
      barText: 'text-[#0B3D2C]',
      iconBg: 'text-[#0B3D2C]',
      Icon: Archive,
    },
  ];

  const toggleStep = (index: number) => {
    setExpandedIndex((prev) => (prev === index ? null : index));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12">
      <div>
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to workflow"
          title="Back to workflow"
          className="p-1 bg-transparent text-[#0B3D2C] hover:text-[#C9A86A] transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>

      {/* Single clean heading and one-line intro */}
      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B3D2C]">
          How It Works
        </h1>
        <p className="text-base text-[#57534E] lg:whitespace-nowrap leading-relaxed">
          HakiScribe turns hearing audio into a draft transcript that a human reviews, corrects, and owns.
        </p>
      </div>

      {/* Stepped Horizontal Process Flowchart with inline expandable detail per step */}
      <section className="relative space-y-2" aria-label="HakiScribe delivery process flowchart">
        {/* Top-right title lockup inside upper-right open staircase area on large screens */}
        <div className="hidden lg:block lg:absolute lg:top-2 lg:right-0 lg:text-right pointer-events-none">
          <div className="text-xl italic font-serif text-[#0B3D2C]">
            {'{judicial review}'}
          </div>
          <div className="text-4xl font-extrabold tracking-tight text-[#137333] uppercase">
            Process
          </div>
        </div>

        {steps.map((step, index) => {
          const isExpanded = expandedIndex === index;
          const IconComponent = step.Icon;

          return (
            <div key={step.id} className="space-y-2">
              <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(index)}
                  aria-expanded={isExpanded}
                  className={`relative w-full ${step.widthClass} flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-all cursor-pointer ${step.barBg} ${step.barText} ${
                    isExpanded
                      ? 'ring-2 ring-[#0B3D2C] ring-offset-2 ring-offset-[#FAF7F0]'
                      : 'hover:opacity-95'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <IconComponent className={`w-6 h-6 shrink-0 ${step.iconBg}`} />
                    <span className="text-sm font-medium leading-snug">
                      {step.barSummary}
                    </span>
                  </div>

                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 shrink-0 opacity-85" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0 opacity-85" />
                  )}

                  {/* Ascending upward launch arrow extension on step 7 */}
                  {step.isLaunch && (
                    <svg
                      viewBox="0 0 80 56"
                      className="hidden md:block absolute -right-14 -top-5 w-16 h-14 pointer-events-none"
                      aria-hidden="true"
                    >
                      <polygon points="0,38 56,10 64,22 10,54" fill="#0B3D2C" />
                      <polygon points="48,4 78,4 66,30" fill="#C9A86A" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleStep(index)}
                  className={`text-left text-lg font-extrabold tracking-tight transition-colors cursor-pointer shrink-0 ${
                    step.isLaunch ? 'md:ml-14' : ''
                  } ${
                    isExpanded
                      ? 'text-[#0B3D2C] underline decoration-[#C9A86A] decoration-2 underline-offset-4'
                      : 'text-[#0B3D2C]/80 hover:text-[#0B3D2C]'
                  }`}
                >
                  {step.verb}
                </button>
              </div>

              {/* Inline expanded step detail right underneath the clicked step on both mobile & laptop */}
              {isExpanded && (
                <div className="bg-white border border-[#E8D9B8] p-4 md:max-w-[60%] space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#C9A86A]">
                    Stage {step.id} of {steps.length} - {step.verb}
                  </div>
                  <h2 className="text-lg font-bold text-[#0B3D2C]">
                    {step.id}. {step.title}
                  </h2>
                  <p className="text-base text-[#1F2A24] leading-relaxed">
                    {step.fullDesc}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Safeguard Note */}
      <section className="space-y-1.5 text-[#0B3D2C] border-t border-[#E8D9B8] pt-8">
        <h3 className="font-bold text-lg">
          Judicial Independence &amp; Draft Safeguard
        </h3>
        <p className="text-base text-[#1F2A24] leading-relaxed">
          Technology must support judicial officers, not replace them. HakiScribe strictly generates drafts for review by authorized court personnel. Every export explicitly disclaims certification, ensuring official judicial authority and independence remain inviolable.
        </p>
      </section>
    </div>
  );
};
