import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';

interface FaqViewProps {
  onBack: () => void;
}

type FaqCategory = 'ALL' | 'WORKFLOW' | 'LANGUAGES' | 'REVIEW' | 'SECURITY';

export interface FaqItem {
  id: number;
  category: Exclude<FaqCategory, 'ALL'>;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 1,
    category: 'WORKFLOW',
    question: 'What is HakiScribe-AI and does it replace official court reporters or magistrates?',
    answer:
      'HakiScribe-AI is a human-in-the-loop judicial transcription review desk built for Kenyan proceedings. It generates a starting draft from courtroom audio and never replaces judicial officers or certified court reporters. Every exported document is watermarked as an uncertified draft until reviewed and owned by authorized court personnel.',
  },
  {
    id: 2,
    category: 'SECURITY',
    question: 'Why must I enter my Reviewer Name before loading sessions or making edits?',
    answer:
      'Judicial accountability requires every action to be traceable to a named person. Your reviewer name signs every transcript edit, speaker attribution confirmation, flag decision, and draft export in the tamper-evident audit ledger.',
  },
  {
    id: 3,
    category: 'LANGUAGES',
    question: 'How does HakiScribe handle English, Kiswahili, and Kenyan Sheng code-switching?',
    answer:
      'Kenyan courtrooms regularly mix formal English statutory citations, Kiswahili court honorifics ("Mheshimiwa", "mshtakiwa", "dhamana"), and Sheng witness expressions ("makarao", "kwa ground", "nduthi"). HakiScribe preserves code-switched turns verbatim, attaches reference gloss notes, and lets you generate an on-demand Official English translation alongside the original testimony.',
  },
  {
    id: 4,
    category: 'REVIEW',
    question: 'What do the warning badges and highlighted words in the Review Desk indicate?',
    answer:
      'Warning badges immediately surface segments requiring careful listening: crimson alerts mark low-confidence ASR passages or unclear audio markers such as [inaudible], while amber highlights call out Kenyan Sheng code-switched expressions, unverified speakers, and open guardrail flags so reviewers can verify every detail quickly.',
  },
  {
    id: 5,
    category: 'REVIEW',
    question: 'Why is the Initial Transcript pane locked and uneditable?',
    answer:
      'The Initial Transcript (Immutable) pane permanently preserves the raw machine-generated text exactly as produced at transcription time. Locking the original ensures appellate judges, counsel, and auditors can always inspect before-and-after diffs against every human modification.',
  },
  {
    id: 6,
    category: 'REVIEW',
    question: 'Why does saving a transcript correction require a mandatory edit reason?',
    answer:
      'In judicial records, undocumented changes undermine evidentiary integrity. Requiring an edit reason (either a courtroom preset or a custom justification anchored to a timestamp) creates a complete record explaining why a word, statutory citation, bail figure, or date was amended.',
  },
  {
    id: 7,
    category: 'REVIEW',
    question: 'Does AI automatically identify who is speaking by name?',
    answer:
      'In the Transcription view, courtroom turns are grouped under Kenyan judicial roles such as Magistrate, Prosecutor, Complainant, Accused, and Witnesses with provisional display names. Only a human reviewer can verify and lock the official identity of each courtroom participant in the Review Desk before final record sign-off.',
  },
  {
    id: 8,
    category: 'WORKFLOW',
    question: 'Which audio file formats and size limits are supported for Audio Ingestion?',
    answer:
      'You can upload WAV, MP3, M4A, AAC, OGG, OPUS, or WEBM court recordings up to 25 MB per file. Each uploaded file is validated on receipt and fingerprinted with a SHA-256 cryptographic checksum to prove recording integrity.',
  },
  {
    id: 9,
    category: 'WORKFLOW',
    question: 'Can court staff capture testimony directly via Live Microphone instead of uploading a file?',
    answer:
      'Yes. The Live Microphone workspace supports consented real-time courtroom capture with live speaker turn logging. Once you stop a live session, the recorded turns and audio can be opened directly in the Human-in-the-Loop Review Desk.',
  },
  {
    id: 10,
    category: 'REVIEW',
    question: 'How does the interactive audio waveform scrub bar help during review?',
    answer:
      'The waveform scrub bar plots segment boundaries along the full proceeding timeline and stays synchronized with playback. Clicking anywhere on the waveform jumps directly to that timestamp, and enabling Auto-Follow automatically selects the active transcript segment as the audio plays.',
  },
  {
    id: 11,
    category: 'REVIEW',
    question: 'What happens when automated review flags a statutory reference, date, or unclear word?',
    answer:
      'Guardrail flags identify potential verification targets—such as numbers, bail amounts, dates, language switches, or [inaudible] markers—always anchored to an exact verbatim quote from the segment. A reviewer can accept a suggested fix, dismiss the flag with a reason, or retain it as unresolved in the draft export.',
  },
  {
    id: 12,
    category: 'SECURITY',
    question: 'How does HakiScribe prevent AI hallucinations from entering judicial notes?',
    answer:
      'Every automated flag passes through a strict evidence verification guardrail: if an AI suggestion does not quote exact verbatim text present in the transcript segment, it is automatically rejected before reaching the reviewer.',
  },
  {
    id: 13,
    category: 'WORKFLOW',
    question: 'What is included in the exported Word (.docx) draft document?',
    answer:
      'The exported .docx contains a prominent "DRAFT - NOT CERTIFIED" watermark, bilingual English and Kiswahili session summaries, verified speaker headings, the reviewed transcript, complete human correction diffs with timestamps and reasons, and any unresolved flags requiring attention.',
  },
  {
    id: 14,
    category: 'LANGUAGES',
    question: 'How are Word Error Rate (WER) and Character Error Rate (CER) calculated on exports?',
    answer:
      'HakiScribe separates measurable accuracy into clear envelopes: AI-vs-Human Edit Rate measures how much reviewers had to modify the initial ASR draft, while Reference WER/CER is computed only when a human ground-truth reference transcript is supplied, ensuring zero fabricated accuracy claims.',
  },
  {
    id: 15,
    category: 'SECURITY',
    question: 'How is recording authenticity protected against tampering?',
    answer:
      'Every uploaded audio file receives a deterministic SHA-256 hash stored alongside its session metadata, and every transcript segment preserves its immutable original text plus a chronological append-only audit log of reviewer actions.',
  },
  {
    id: 16,
    category: 'WORKFLOW',
    question: 'Can judicial clerks and reviewers use HakiScribe-AI on a mobile phone or tablet?',
    answer:
      'Yes. The navigation drawer, dashboard metrics, waveform scrub bar, segment switcher, and Review Desk workspace adapt cleanly to 390px mobile screens with 44px touch targets and prev/next segment controls for on-the-go verification.',
  },
];

const CATEGORIES: { id: FaqCategory; label: string }[] = [
  { id: 'ALL', label: 'All Questions' },
  { id: 'WORKFLOW', label: 'Workflow & Ingestion' },
  { id: 'LANGUAGES', label: 'Languages & Accuracy' },
  { id: 'REVIEW', label: 'Human Review Desk' },
  { id: 'SECURITY', label: 'Audit & Safeguards' },
];

export const FaqView: React.FC<FaqViewProps> = ({ onBack }) => {
  const [category, setCategory] = useState<FaqCategory>('ALL');
  const [openId, setOpenId] = useState<number | null>(FAQ_ITEMS[0].id);

  const visibleItems = FAQ_ITEMS.filter(
    (item) => category === 'ALL' || item.category === category
  );

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 min-w-0">
      <div>
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to workflow"
          title="Back to workflow"
          className="min-h-[44px] inline-flex items-center gap-2 px-2 -ml-2 bg-transparent text-[#0B3D2C] hover:text-[#C9A86A] transition-colors font-bold text-sm"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B3D2C] tracking-tight">
          Frequently Asked Questions
        </h1>
        <p className="text-base text-[#57534E] leading-relaxed">
          Clear answers on judicial safeguards, Kenyan English/Kiswahili/Sheng transcription, human review, and watermarked draft exports.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter FAQ topics">
        {CATEGORIES.map((cat) => {
          const isActive = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              aria-pressed={isActive}
              className={`min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#0B3D2C] text-[#FAF7F0]'
                  : 'bg-[#E8D9B8]/60 text-[#0B3D2C] hover:bg-[#E8D9B8]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3" data-testid="faq-list">
        {visibleItems.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              className={`bg-white border transition-colors ${
                isOpen ? 'border-[#0B3D2C]' : 'border-[#E8D9B8]'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                className="w-full min-h-[52px] px-4 sm:px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F0]/70 transition-colors cursor-pointer"
              >
                <span className="font-bold text-base text-[#0B3D2C] leading-snug">
                  <span className="text-[#C9A86A] font-mono mr-2 tabular-nums">
                    {String(item.id).padStart(2, '0')}.
                  </span>
                  {item.question}
                </span>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-[#0B3D2C] shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#78716C] shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-[#E8D9B8]/60 text-base text-[#1F2A24] leading-relaxed">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
