import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Upload,
  Mic,
  AudioLines,
  ShieldAlert,
  ClipboardCheck,
  FileCheck2,
  Archive,
  X,
} from 'lucide-react';

interface HowItWorksViewProps {
  onBack: () => void;
}

interface ProcessStep {
  id: number;
  verb: string;
  barSummary: string;
  fullDesc: string;
  widthClass: string;
  barBg: string;
  barText: string;
  iconBg: string;
  Icon: React.FC<{ className?: string }>;
}

const PROCESS_STEPS: ProcessStep[] = [
  {
    id: 1,
    verb: 'attest.',
    barSummary: 'Sign in and confirm consented audio.',
    fullDesc:
      'Enter your reviewer name in the navigation menu to anchor every action in the immutable audit ledger, and confirm synthetic or consented courtroom audio before ingestion.',
    widthClass: 'md:w-[44%]',
    barBg: 'bg-[#137333]',
    barText: 'text-white',
    iconBg: 'text-white',
    Icon: UserCheck,
  },
  {
    id: 2,
    verb: 'validate.',
    barSummary: 'Check format, 25MB cap, and SHA-256 hash.',
    fullDesc:
      'Upload WAV, MP3, M4A, AAC, OGG, OPUS, or WEBM courtroom audio or load the built-in demo. Files are verified against the 25MB threshold and fingerprinted with a SHA-256 hash.',
    widthClass: 'md:w-[50%]',
    barBg: 'bg-[#C9A86A]',
    barText: 'text-[#0B3D2C]',
    iconBg: 'text-[#0B3D2C]',
    Icon: Upload,
  },
  {
    id: 3,
    verb: 'capture.',
    barSummary: 'Send uploaded audio or record live turns.',
    fullDesc:
      'Submit uploaded courtroom audio into the batch transcription queue or open the Live Microphone to record consented speech turns in real time.',
    widthClass: 'md:w-[56%]',
    barBg: 'bg-[#B45309]',
    barText: 'text-white',
    iconBg: 'text-white',
    Icon: Mic,
  },
  {
    id: 4,
    verb: 'diarize.',
    barSummary: 'Transcribe English, Kiswahili, and Sheng turns.',
    fullDesc:
      'Muse Voice Transcribe segments English, Kiswahili, and Kenyan Sheng code-switched speech into timestamped speaker turns while locking original AI text permanently.',
    widthClass: 'md:w-[62%]',
    barBg: 'bg-[#0B3D2C]',
    barText: 'text-white',
    iconBg: 'text-[#C9A86A]',
    Icon: AudioLines,
  },
  {
    id: 5,
    verb: 'flag.',
    barSummary: 'Highlight numbers and citations backed by quotes.',
    fullDesc:
      'Automated review highlights uncertain numbers, dates, statutory sections, and disfluencies, automatically dropping any suggestion not supported by verbatim quotes.',
    widthClass: 'md:w-[68%]',
    barBg: 'bg-[#1E563B]',
    barText: 'text-white',
    iconBg: 'text-[#E8D9B8]',
    Icon: ShieldAlert,
  },
  {
    id: 6,
    verb: 'review.',
    barSummary: 'Play audio, map court roles, and log edit reasons.',
    fullDesc:
      'Play exact audio timestamps behind every segment, assign verified participant roles (Magistrate, Prosecutor, Advocate, Witness), resolve flags, and record a mandatory reason for every edit.',
    widthClass: 'md:w-[74%]',
    barBg: 'bg-[#8A6D2F]',
    barText: 'text-white',
    iconBg: 'text-[#FAF7F0]',
    Icon: ClipboardCheck,
  },
  {
    id: 7,
    verb: 'export.',
    barSummary: 'Download watermarked DOCX draft with audit log.',
    fullDesc:
      'Generate and download a Word document (.docx) stamped "DRAFT - NOT CERTIFIED", complete with verbatim transcript, human edit ledger, unresolved issues, and bilingual orientation.',
    widthClass: 'md:w-[80%]',
    barBg: 'bg-[#0B3D2C]',
    barText: 'text-white',
    iconBg: 'text-[#C9A86A]',
    Icon: FileCheck2,
  },
  {
    id: 8,
    verb: 'archive.',
    barSummary: 'Track WER/CER metrics and preserve full audit trail.',
    fullDesc:
      'Review objective Word Error Rate (WER) and Character Error Rate (CER) metrics across English, Kiswahili, and Sheng transcripts and manage archived sessions safely.',
    widthClass: 'md:w-[86%]',
    barBg: 'bg-[#C9A86A]',
    barText: 'text-[#0B3D2C]',
    iconBg: 'text-[#0B3D2C]',
    Icon: Archive,
  },
];

export const HowItWorksView: React.FC<HowItWorksViewProps> = ({ onBack }) => {
  const [openStepIndex, setOpenStepIndex] = useState<number | null>(null);

  const toggleStep = (index: number) => {
    setOpenStepIndex((prev) => (prev === index ? null : index));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 sm:space-y-10 pb-12 min-w-0">
      <div>
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to workflow"
          title="Back to workflow"
          className="min-h-[44px] inline-flex items-center gap-2 px-2 bg-transparent text-[#0B3D2C] hover:text-[#C9A86A] transition-colors font-bold text-sm"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B3D2C]">
            How It Works
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            HakiScribe turns hearing audio into a draft transcript that a human reviews, corrects, and owns. Select any step below to open its full procedure.
          </p>
        </div>

        <div className="hidden lg:block text-right shrink-0 pointer-events-none">
          <div className="text-xl italic font-serif text-[#0B3D2C]">
            {'{judicial review}'}
          </div>
          <div className="text-4xl font-extrabold tracking-tight text-[#137333] uppercase">
            Process
          </div>
        </div>
      </div>

      {/* Interactive Stepped Process Flowchart */}
      <section className="space-y-3 md:space-y-4" aria-label="HakiScribe delivery process flowchart">
        <div className="space-y-3 border-l-2 border-[#C9A86A]/60 pl-3 ml-1.5 md:border-l-0 md:pl-0 md:ml-0">
          {PROCESS_STEPS.map((step, index) => {
            const isOpen = openStepIndex === index;
            const IconComponent = step.Icon;

            return (
              <div key={step.id} className="relative space-y-2">
                <span
                  aria-hidden="true"
                  className="md:hidden absolute -left-[19px] top-4 w-2.5 h-2.5 rounded-full bg-[#C9A86A] border-2 border-[#FAF7F0]"
                />
                <div className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-3">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleStep(index)}
                    className={`relative w-full min-h-[48px] ${step.widthClass} flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 text-left transition-all cursor-pointer ${step.barBg} ${step.barText} ${
                      isOpen ? 'ring-2 ring-[#0B3D2C] ring-offset-2 ring-offset-[#FAF7F0]' : 'hover:opacity-95'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <IconComponent className={`w-5 h-5 shrink-0 ${step.iconBg}`} />
                      <div className="min-w-0">
                        <span className="md:hidden block text-[11px] font-extrabold uppercase tracking-wider opacity-85">
                          {step.id}. {step.verb}
                        </span>
                        <span className="text-sm font-medium leading-snug block">
                          {step.barSummary}
                        </span>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0 opacity-85" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-85" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleStep(index)}
                    className={`hidden md:inline-flex items-center px-1 text-left text-base lg:text-lg font-extrabold tracking-tight transition-colors cursor-pointer shrink-0 ${
                      isOpen
                        ? 'text-[#0B3D2C] underline decoration-[#C9A86A] decoration-2 underline-offset-4'
                        : 'text-[#0B3D2C]/80 hover:text-[#0B3D2C]'
                    }`}
                  >
                    {step.id}. {step.verb}
                  </button>
                </div>

                {isOpen && (
                  <article
                    id={`how-stage-card-${step.id}`}
                    className="p-4 sm:p-5 bg-white border border-[#0B3D2C] border-l-4 border-l-[#C9A86A] flex items-start justify-between gap-3"
                  >
                    <p className="text-sm text-[#1F2A24] leading-relaxed">
                      {step.fullDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => setOpenStepIndex(null)}
                      aria-label={`Close step ${step.id} details`}
                      title="Close"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#57534E] hover:text-[#0B3D2C] shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </article>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-1.5 text-[#0B3D2C] border-t border-[#E8D9B8] pt-8">
        <h3 className="font-bold text-lg">
          Judicial Independence &amp; Draft Safeguard
        </h3>
        <p className="text-sm text-[#1F2A24] leading-relaxed">
          Technology must support judicial officers, not replace them. HakiScribe strictly generates drafts for review by authorized court personnel. Every export explicitly disclaims certification, ensuring official judicial authority and independence remain inviolable.
        </p>
      </section>
    </div>
  );
};
