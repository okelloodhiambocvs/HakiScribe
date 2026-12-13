import React from 'react';
import { Scale, ShieldCheck, FileCheck2 } from 'lucide-react';

const PROBLEM_SECTIONS = [
  {
    title: 'Manual Transcription Backlog',
    text: 'Manual documentation slows proceedings down, with a single hearing often requiring 4 to 6 hours of transcription before any written record exists.',
  },
  {
    title: 'Timely Justice for Litigants',
    text: 'Appellants frequently wait months for court records needed to file appeals, shrinking the practical value of appeals on short custodial sentences.',
  },
  {
    title: 'Court Registry Strain & Integrity',
    text: 'Registry staff juggle live proceedings, record preparation, and document requests while ensuring AI tools never replace official judicial certification.',
  },
];

const APPROACH_PILLARS = [
  {
    title: 'Human-in-the-Loop Ownership',
    text: 'AI proposes a draft transcript, while judicial officers and court clerks review, edit, and take full responsibility for every word.',
  },
  {
    title: 'Verbatim Bilingual Fidelity',
    text: 'English, Kiswahili, and code-switched phrases are captured exactly as spoken without unauthorized translation or paraphrasing.',
  },
  {
    title: 'Immutable Audit & Draft Safeguard',
    text: 'Original AI wording remains locked alongside every logged edit reason, and exports always carry explicit non-certified draft watermarks.',
  },
];

const SOLUTION_PILLARS = [
  {
    title: 'Fast Audio & Live Capture Ingestion',
    text: 'Accepts courtroom audio recordings up to 25MB with SHA-256 integrity fingerprinting, alongside consented live microphone capture for real-time turns.',
  },
  {
    title: 'Evidence-Backed Quality Review',
    text: 'Flags uncertain numbers, dates, and statutory citations only when backed by a verbatim quote, paired with click-to-play audio and verified participant role mapping.',
  },
  {
    title: 'Watermarked Draft Export & Evaluation',
    text: 'Generates structured DOCX drafts with the verbatim transcript, complete human correction ledger, unresolved issues, bilingual orientation summaries, and measured WER/CER accuracy.',
  },
];

const AFFECTED_GROUPS = [
  'Litigants & Families',
  'Appellants in Custody',
  'Advocates & Defense Counsel',
  'Magistrates & Judges',
  'Court Registry Clerks',
  'Kenya Prison Service',
];

export const AboutChapters: React.FC = () => {
  return (
    <>
      <section className="bg-white p-4 sm:p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 md:gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">The Problem</h2>
            <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
              Justice delayed is justice denied - and in Kenyan courts, delay often starts with the transcript.
            </p>
          </div>
          <div className="space-y-4">
            {PROBLEM_SECTIONS.map((item) => (
              <p key={item.title} className="text-sm text-[#1F2A24] leading-relaxed">
                <strong className="text-[#0B3D2C]">{item.title}:</strong> {item.text}
              </p>
            ))}
          </div>
          <p className="text-sm text-[#57534E] leading-relaxed pt-1">
            <strong className="text-[#0B3D2C]">Affected across Kenya's legal system:</strong>{' '}
            {AFFECTED_GROUPS.join(' / ')}
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B3D2C] mb-2">
            <Scale className="w-5 h-5 text-[#C9A86A]" />
            <span>Courtroom Record Bottleneck</span>
          </div>
          <svg viewBox="0 0 280 230" className="w-full max-w-[280px] h-auto" role="img" aria-label="Animated justice scales balancing courtroom time against transcript preparation">
            <rect x="92" y="196" width="96" height="10" fill="#0B3D2C" />
            <rect x="114" y="186" width="52" height="10" fill="#C9A86A" />
            <rect x="135" y="54" width="10" height="132" fill="#0B3D2C" />
            <circle cx="140" cy="48" r="9" fill="#C9A86A" />
            <g className="animate-scale-sway">
              <rect x="44" y="72" width="192" height="7" rx="3" fill="#0B3D2C" />
              <circle cx="140" cy="76" r="7" fill="#C9A86A" />
              <line x1="60" y1="79" x2="40" y2="132" stroke="#0B3D2C" strokeWidth="2.5" />
              <line x1="60" y1="79" x2="80" y2="132" stroke="#0B3D2C" strokeWidth="2.5" />
              <path d="M34 132 Q60 150 86 132 Z" fill="#C9A86A" />
              <polygon points="50,104 70,104 60,118" fill="#B45309" opacity="0.85" />
              <polygon points="60,118 50,130 70,130" fill="#0B3D2C" opacity="0.85" />
              <line x1="220" y1="79" x2="200" y2="132" stroke="#0B3D2C" strokeWidth="2.5" />
              <line x1="220" y1="79" x2="240" y2="132" stroke="#0B3D2C" strokeWidth="2.5" />
              <path d="M194 132 Q220 150 246 132 Z" fill="#C9A86A" />
              <rect x="206" y="106" width="28" height="24" fill="#FFFFFF" stroke="#0B3D2C" strokeWidth="2" />
              <line x1="211" y1="113" x2="229" y2="113" stroke="#0B3D2C" strokeWidth="2" />
              <line x1="211" y1="119" x2="226" y2="119" stroke="#C9A86A" strokeWidth="2" />
              <line x1="211" y1="125" x2="222" y2="125" stroke="#0B3D2C" strokeWidth="2" />
            </g>
          </svg>
        </div>
      </section>

      <section className="bg-[#E8F0EC] p-4 sm:p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 md:gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">Our Approach</h2>
            <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
              Rooted in judicial accountability: technology prepares the draft while court staff verify every word.
            </p>
          </div>
          <div className="space-y-4">
            {APPROACH_PILLARS.map((item) => (
              <p key={item.title} className="text-sm text-[#1F2A24] leading-relaxed">
                <strong className="text-[#0B3D2C]">{item.title}:</strong> {item.text}
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B3D2C] mb-2">
            <ShieldCheck className="w-5 h-5 text-[#137333]" />
            <span>AI Proposes, Human Reviews</span>
          </div>
          <svg viewBox="0 0 280 220" className="w-full max-w-[280px] h-auto" role="img" aria-label="Animated courtroom audio waveform flowing into human-verified judicial shield">
            {[
              { x: 24, h: 36, delay: '0s', fill: '#0B3D2C' },
              { x: 38, h: 64, delay: '0.2s', fill: '#C9A86A' },
              { x: 52, h: 88, delay: '0.4s', fill: '#0B3D2C' },
              { x: 66, h: 52, delay: '0.6s', fill: '#137333' },
              { x: 80, h: 74, delay: '0.8s', fill: '#0B3D2C' },
              { x: 94, h: 42, delay: '1.0s', fill: '#C9A86A' },
            ].map((bar) => (
              <rect key={bar.x} x={bar.x} y={120 - bar.h / 2} width="8" height={bar.h} rx="2" fill={bar.fill} className="animate-wave-bar" style={{ animationDelay: bar.delay }} />
            ))}
            <path d="M112 120 L156 120" stroke="#C9A86A" strokeWidth="3" strokeDasharray="6 4" className="animate-road-dash" />
            <polygon points="154,113 168,120 154,127" fill="#0B3D2C" />
            <g className="animate-float-gentle">
              <path d="M214 52 L254 68 V114 C254 146 236 170 214 182 C192 170 174 146 174 114 V68 Z" fill="#0B3D2C" />
              <path d="M214 64 L244 76 V113 C244 139 230 159 214 169 C198 159 184 139 184 113 V76 Z" fill="#FAF7F0" stroke="#C9A86A" strokeWidth="2.5" />
              <path d="M198 117 L210 129 L232 103" fill="none" stroke="#137333" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            </g>
          </svg>
        </div>
      </section>

      <section className="bg-[#F3EBD9] p-4 sm:p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 md:gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">The Solution</h2>
            <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
              HakiScribe bridges courtroom audio and review-ready draft records in one accountable workflow.
            </p>
          </div>
          <div className="space-y-4">
            {SOLUTION_PILLARS.map((item) => (
              <p key={item.title} className="text-sm text-[#1F2A24] leading-relaxed">
                <strong className="text-[#0B3D2C]">{item.title}:</strong> {item.text}
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B3D2C] mb-2">
            <FileCheck2 className="w-5 h-5 text-[#C9A86A]" />
            <span>Audited Bilingual Draft</span>
          </div>
          <svg viewBox="0 0 280 230" className="w-full max-w-[280px] h-auto" role="img" aria-label="Animated audited transcript document with English and Kiswahili verified turns">
            <g className="animate-float-gentle">
              <rect x="64" y="28" width="144" height="176" fill="#FFFFFF" stroke="#0B3D2C" strokeWidth="3" />
              <rect x="64" y="28" width="144" height="24" fill="#0B3D2C" />
              <rect x="76" y="37" width="76" height="6" fill="#C9A86A" />
              <rect x="78" y="68" width="24" height="8" fill="#0B3D2C" />
              <rect x="108" y="68" width="84" height="8" fill="#E8D9B8" />
              <rect x="78" y="88" width="24" height="8" fill="#C9A86A" />
              <rect x="108" y="88" width="72" height="8" fill="#E8D9B8" />
              <rect x="78" y="108" width="24" height="8" fill="#137333" />
              <rect x="108" y="108" width="80" height="8" fill="#E8D9B8" />
              <rect x="78" y="128" width="24" height="8" fill="#0B3D2C" />
              <rect x="108" y="128" width="66" height="8" fill="#E8D9B8" />
              <rect x="78" y="156" width="116" height="28" fill="#FAF7F0" stroke="#C9A86A" strokeWidth="1.5" />
              <text x="136" y="174" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0B3D2C">
                DRAFT - AUDIT LOGGED
              </text>
              <circle cx="206" cy="176" r="22" fill="#137333" stroke="#FAF7F0" strokeWidth="3" />
              <path d="M196 176 L203 183 L217 168" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="square" />
            </g>
          </svg>
        </div>
      </section>
    </>
  );
};
