import React, { useState } from 'react';
import {
  ArrowLeft,
  Scale,
  ShieldCheck,
  FileCheck2,
  Upload,
  AudioLines,
  ShieldAlert,
  ClipboardCheck,
  Gauge,
} from 'lucide-react';

interface AboutViewProps {
  onBack: () => void;
}

interface CapabilityItem {
  id: string;
  title: string;
  desc: string;
  color: string;
  side: 'left' | 'right';
  startDeg: number;
  endDeg: number;
  midDeg: number;
  Icon: React.FC<{ className?: string }>;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeRingSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
) {
  const outerStart = polarToCartesian(cx, cy, rOuter, startDeg);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endDeg);
  const innerEnd = polarToCartesian(cx, cy, rInner, endDeg);
  const innerStart = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const AboutView: React.FC<AboutViewProps> = ({ onBack }) => {
  const [activeCapIndex, setActiveCapIndex] = useState<number | null>(null);
  const problemSections = [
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

  const approachPillars = [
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

  const solutionPillars = [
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

  const affectedGroups = [
    'Litigants & Families',
    'Appellants in Custody',
    'Advocates & Defense Counsel',
    'Magistrates & Judges',
    'Court Registry Clerks',
    'Kenya Prison Service',
  ];

  const capabilities: CapabilityItem[] = [
    {
      id: 'upload',
      title: 'Upload and Validate',
      desc: 'Enforces synthetic attestation, file type validation, and SHA-256 integrity fingerprinting with privacy safeguards.',
      color: '#C9A86A',
      side: 'left',
      startDeg: 212,
      endDeg: 268,
      midDeg: 240,
      Icon: Upload,
    },
    {
      id: 'diarization',
      title: 'Batch Diarization',
      desc: 'Transcribes English, Kiswahili, and code-switched speech verbatim into speaker turns with accurate timestamps.',
      color: '#34D399',
      side: 'left',
      startDeg: 152,
      endDeg: 208,
      midDeg: 180,
      Icon: AudioLines,
    },
    {
      id: 'ai-review',
      title: 'Guarded AI Review',
      desc: 'Suggests flags for numbers, legal sections, and ambiguous passages; drops hallucinated flags if evidence is not quoted.',
      color: '#F59E0B',
      side: 'left',
      startDeg: 92,
      endDeg: 148,
      midDeg: 120,
      Icon: ShieldAlert,
    },
    {
      id: 'human-desk',
      title: 'Human Review Desk',
      desc: 'Two-pane interface with jump-to-audio, unified diffs, mandatory edit reasons, taxonomy role assignment, and full history.',
      color: '#2DD4BF',
      side: 'right',
      startDeg: 272,
      endDeg: 328,
      midDeg: 300,
      Icon: ClipboardCheck,
    },
    {
      id: 'export',
      title: 'Watermarked Draft Export',
      desc: 'Generates watermarked Word documents (.docx) with correction audit logs, unresolved issues, and plain-language summaries.',
      color: '#E8D9B8',
      side: 'right',
      startDeg: 332,
      endDeg: 388,
      midDeg: 360,
      Icon: FileCheck2,
    },
    {
      id: 'accuracy',
      title: 'Measured Accuracy (ASR)',
      desc: 'Objective WER and CER evaluation calculated with standard normalisation across English, Kiswahili, and mixed speech.',
      color: '#FB923C',
      side: 'right',
      startDeg: 32,
      endDeg: 88,
      midDeg: 60,
      Icon: Gauge,
    },
  ];

  const leftCapabilities = capabilities.filter((c) => c.side === 'left');
  const rightCapabilities = capabilities.filter((c) => c.side === 'right');

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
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

      {/* Intro - maximum two lines */}
      <div className="space-y-3 pb-2">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B3D2C] tracking-tight">
          Karibu HakiScribe
        </h1>
        <p className="text-base text-[#1F2A24] leading-relaxed">
          HakiScribe is a judicial review desk that turns hearing audio into verified draft transcripts with every edit logged to reduce avoidable courtroom delays.
        </p>
      </div>

      {/* Chapter 1: The Problem (White surface) */}
      <section className="bg-white p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">The Problem</h2>
            <p className="text-base text-[#57534E] mt-1 leading-relaxed">
              Justice delayed is justice denied - and in Kenyan courts, delay often starts with the transcript.
            </p>
          </div>

          <div className="space-y-4">
            {problemSections.map((item) => (
              <p key={item.title} className="text-base text-[#1F2A24] leading-relaxed">
                <strong className="text-[#0B3D2C]">{item.title}:</strong> {item.text}
              </p>
            ))}
          </div>

          <p className="text-base text-[#57534E] leading-relaxed pt-1">
            <strong className="text-[#0B3D2C]">Affected across Kenya's legal system:</strong>{' '}
            {affectedGroups.join(' / ')}
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B3D2C] mb-2">
            <Scale className="w-5 h-5 text-[#C9A86A]" />
            <span>Courtroom Record Bottleneck</span>
          </div>
          <svg
            viewBox="0 0 280 230"
            className="w-full max-w-[300px] h-auto"
            role="img"
            aria-label="Animated justice scales balancing courtroom time against transcript preparation"
          >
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

      {/* Chapter 2: Our Approach (Soft sage-green surface) */}
      <section className="bg-[#E8F0EC] p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">Our Approach</h2>
            <p className="text-base text-[#57534E] mt-1 leading-relaxed">
              Rooted in judicial accountability: technology prepares the draft while court staff verify every word.
            </p>
          </div>

          <div className="space-y-4">
            {approachPillars.map((item) => (
              <p key={item.title} className="text-base text-[#1F2A24] leading-relaxed">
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
          <svg
            viewBox="0 0 280 220"
            className="w-full max-w-[300px] h-auto"
            role="img"
            aria-label="Animated courtroom audio waveform flowing into human-verified judicial shield"
          >
            {[
              { x: 24, h: 36, delay: '0s', fill: '#0B3D2C' },
              { x: 38, h: 64, delay: '0.2s', fill: '#C9A86A' },
              { x: 52, h: 88, delay: '0.4s', fill: '#0B3D2C' },
              { x: 66, h: 52, delay: '0.6s', fill: '#137333' },
              { x: 80, h: 74, delay: '0.8s', fill: '#0B3D2C' },
              { x: 94, h: 42, delay: '1.0s', fill: '#C9A86A' },
            ].map((bar) => (
              <rect
                key={bar.x}
                x={bar.x}
                y={120 - bar.h / 2}
                width="8"
                height={bar.h}
                rx="2"
                fill={bar.fill}
                className="animate-wave-bar"
                style={{ animationDelay: bar.delay }}
              />
            ))}

            <path
              d="M112 120 L156 120"
              stroke="#C9A86A"
              strokeWidth="3"
              strokeDasharray="6 4"
              className="animate-road-dash"
            />
            <polygon points="154,113 168,120 154,127" fill="#0B3D2C" />

            <g className="animate-float-gentle">
              <path
                d="M214 52 L254 68 V114 C254 146 236 170 214 182 C192 170 174 146 174 114 V68 Z"
                fill="#0B3D2C"
              />
              <path
                d="M214 64 L244 76 V113 C244 139 230 159 214 169 C198 159 184 139 184 113 V76 Z"
                fill="#FAF7F0"
                stroke="#C9A86A"
                strokeWidth="2.5"
              />
              <path
                d="M198 117 L210 129 L232 103"
                fill="none"
                stroke="#137333"
                strokeWidth="5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </g>
          </svg>
        </div>
      </section>

      {/* Chapter 3: The Solution (Warm parchment-gold surface) */}
      <section className="bg-[#F3EBD9] p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B3D2C]">The Solution</h2>
            <p className="text-base text-[#57534E] mt-1 leading-relaxed">
              HakiScribe bridges courtroom audio and review-ready draft records in one accountable workflow.
            </p>
          </div>

          <div className="space-y-4">
            {solutionPillars.map((item) => (
              <p key={item.title} className="text-base text-[#1F2A24] leading-relaxed">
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
          <svg
            viewBox="0 0 280 230"
            className="w-full max-w-[300px] h-auto"
            role="img"
            aria-label="Animated audited transcript document with English and Kiswahili verified turns"
          >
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
              <path
                d="M196 176 L203 183 L217 168"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinecap="square"
              />
            </g>
          </svg>
        </div>
      </section>

      {/* Six Built Capabilities - Radial Flowchart */}
      <section className="bg-[#092A1E] text-[#FAF7F0] p-8 md:p-10 space-y-10">
        <div className="flex items-center gap-6">
          <h2 className="text-2xl font-extrabold uppercase tracking-wider text-white shrink-0">
            Six Built Capabilities
          </h2>
          <div className="h-[2px] flex-1 bg-[#E8D9B8]/70" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left 3 Callouts */}
          <div className="lg:col-span-4 space-y-8 order-2 lg:order-1">
            {leftCapabilities.map((item) => {
              const globalIndex = capabilities.findIndex((c) => c.id === item.id);
              const isHighlighted = activeCapIndex === globalIndex;
              const IconComponent = item.Icon;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveCapIndex(globalIndex)}
                  onMouseLeave={() => setActiveCapIndex(null)}
                  onClick={() =>
                    setActiveCapIndex((prev) => (prev === globalIndex ? null : globalIndex))
                  }
                  className={`space-y-2 cursor-pointer transition-opacity ${
                    activeCapIndex !== null && !isHighlighted ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center lg:justify-end gap-3">
                    <IconComponent className="w-6 h-6 shrink-0 lg:order-2" />
                    <h3
                      className="text-lg font-bold lg:order-1"
                      style={{ color: item.color }}
                    >
                      {item.title}
                    </h3>
                  </div>

                  {/* Connector rule with dot */}
                  <div className="flex items-center">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-[1.5px] flex-1"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                  </div>

                  <p className="text-base text-[#FAF7F0]/90 leading-relaxed lg:text-right">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Center 6-Sector Radial Ring SVG */}
          <div className="lg:col-span-4 flex items-center justify-center order-1 lg:order-2">
            <svg
              viewBox="0 0 320 320"
              className="w-full max-w-[300px] h-auto"
              role="img"
              aria-label="Radial six-capability diagram connecting courtroom ingestion, diarization, review, export, and evaluation"
            >
              {capabilities.map((item, idx) => {
                const isHighlighted = activeCapIndex === idx;
                const arcPath = describeRingSector(160, 160, 52, 110, item.startDeg, item.endDeg);
                const tabEnd = polarToCartesian(160, 160, 134, item.midDeg);
                const tabStart = polarToCartesian(160, 160, 108, item.midDeg);
                const lineEnd = polarToCartesian(160, 160, 150, item.midDeg);
                const iconPos = polarToCartesian(160, 160, 81, item.midDeg);

                return (
                  <g
                    key={item.id}
                    className="cursor-pointer transition-opacity"
                    style={{
                      opacity: activeCapIndex !== null && !isHighlighted ? 0.55 : 1,
                    }}
                    onMouseEnter={() => setActiveCapIndex(idx)}
                    onMouseLeave={() => setActiveCapIndex(null)}
                    onClick={() =>
                      setActiveCapIndex((prev) => (prev === idx ? null : idx))
                    }
                  >
                    {/* Protruding capsule tab */}
                    <line
                      x1={tabStart.x}
                      y1={tabStart.y}
                      x2={tabEnd.x}
                      y2={tabEnd.y}
                      stroke={item.color}
                      strokeWidth="22"
                      strokeLinecap="round"
                    />

                    {/* Hairline radial connector stub + endpoint dot */}
                    <line
                      x1={tabEnd.x}
                      y1={tabEnd.y}
                      x2={lineEnd.x}
                      y2={lineEnd.y}
                      stroke={item.color}
                      strokeWidth="2"
                    />
                    <circle cx={lineEnd.x} cy={lineEnd.y} r="3.5" fill={item.color} />

                    {/* Main ring wedge */}
                    <path d={arcPath} fill={item.color} />

                    {/* Crisp dark vector mark inside ring wedge (no numbers) */}
                    <g transform={`translate(${iconPos.x - 10}, ${iconPos.y - 10})`}>
                      {item.id === 'upload' && (
                        <path
                          d="M10 14V4m0 0L6 8m4-4l4 4M4 16h12"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {item.id === 'diarization' && (
                        <path
                          d="M3 10v2m3.5-5v8M10 3v14m3.5-10v8M17 9v4"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      )}
                      {item.id === 'ai-review' && (
                        <path
                          d="M10 2l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5l7-3zm0 5v4m0 3h.01"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {item.id === 'human-desk' && (
                        <path
                          d="M6 10.5l2.5 2.5L14 7.5M5 4h10a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {item.id === 'export' && (
                        <path
                          d="M6 3h6l4 4v10a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zm6 0v4h4M8 12h6M8 15h4"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {item.id === 'accuracy' && (
                        <path
                          d="M4 14a7 7 0 1112 0M10 11l3-3"
                          fill="none"
                          stroke="#092A1E"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      )}
                    </g>
                  </g>
                );
              })}

              {/* Center hub */}
              <circle cx="160" cy="160" r="44" fill="#092A1E" stroke="#E8D9B8" strokeWidth="1.5" />
              <text
                x="160"
                y="156"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#C9A86A"
                letterSpacing="1"
              >
                HAKISCRIBE
              </text>
              <text
                x="160"
                y="172"
                textAnchor="middle"
                fontSize="9"
                fontWeight="600"
                fill="#FAF7F0"
              >
                CORE SYSTEM
              </text>
            </svg>
          </div>

          {/* Right 3 Callouts */}
          <div className="lg:col-span-4 space-y-8 order-3">
            {rightCapabilities.map((item) => {
              const globalIndex = capabilities.findIndex((c) => c.id === item.id);
              const isHighlighted = activeCapIndex === globalIndex;
              const IconComponent = item.Icon;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveCapIndex(globalIndex)}
                  onMouseLeave={() => setActiveCapIndex(null)}
                  onClick={() =>
                    setActiveCapIndex((prev) => (prev === globalIndex ? null : globalIndex))
                  }
                  className={`space-y-2 cursor-pointer transition-opacity ${
                    activeCapIndex !== null && !isHighlighted ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <IconComponent className="w-6 h-6 shrink-0" />
                    <h3 className="text-lg font-bold" style={{ color: item.color }}>
                      {item.title}
                    </h3>
                  </div>

                  {/* Connector rule with dot */}
                  <div className="flex items-center">
                    <span
                      className="h-[1.5px] flex-1"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                  </div>

                  <p className="text-base text-[#FAF7F0]/90 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Language & Motto */}
      <section className="space-y-6 border-t border-[#E8D9B8] pt-8">
        <div className="space-y-2 text-[#1F2A24]">
          <h3 className="font-bold text-lg text-[#0B3D2C]">
            Kenyan Language Support &amp; Limitations
          </h3>
          <p className="text-base leading-relaxed">
            Kenyan court proceedings fluidly blend English legal terminology (e.g., <em>"contrary to Section 268 of the Penal Code"</em>), Kiswahili judicial honorifics (<em>"Mheshimiwa"</em>, <em>"mshtakiwa"</em>, <em>"dhamana"</em>), and code-switching. HakiScribe's ASR pipeline preserves these verbatim without unauthorized translation. Accuracy is measured across standard reference scripts and reported transparently.
          </p>
        </div>

        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0B3D2C]">Clarity in Every Proceeding</h3>
          <p className="text-base text-[#57534E] leading-relaxed">
            Human-in-the-loop court transcription review desk for Kenyan courts.
          </p>
        </div>
      </section>
    </div>
  );
};
