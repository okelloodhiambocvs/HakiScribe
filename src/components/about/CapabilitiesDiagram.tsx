import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Upload,
  AudioLines,
  ShieldAlert,
  ClipboardCheck,
  Gauge,
} from 'lucide-react';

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

const CAPABILITIES: CapabilityItem[] = [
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

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeRingSector(cx: number, cy: number, rInner: number, rOuter: number, startDeg: number, endDeg: number) {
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

function CapabilityWedgeMark({ id }: { id: string }) {
  if (id === 'upload') return <path d="M10 14V4m0 0L6 8m4-4l4 4M4 16h12" fill="none" stroke="#092A1E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />;
  if (id === 'diarization') return <path d="M3 10v2m3.5-5v8M10 3v14m3.5-10v8M17 9v4" fill="none" stroke="#092A1E" strokeWidth="2.2" strokeLinecap="round" />;
  if (id === 'ai-review') return <path d="M10 2l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5l7-3zm0 5v4m0 3h.01" fill="none" stroke="#092A1E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
  if (id === 'human-desk') return <path d="M6 10.5l2.5 2.5L14 7.5M5 4h10a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" fill="none" stroke="#092A1E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
  if (id === 'export') return <path d="M6 3h6l4 4v10a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zm6 0v4h4M8 12h6M8 15h4" fill="none" stroke="#092A1E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
  return <path d="M4 14a7 7 0 1112 0M10 11l3-3" fill="none" stroke="#092A1E" strokeWidth="2.2" strokeLinecap="round" />;
}

export const CapabilitiesDiagram: React.FC = () => {
  const [activeCapIndex, setActiveCapIndex] = useState<number | null>(null);
  const leftCapabilities = CAPABILITIES.filter((c) => c.side === 'left');
  const rightCapabilities = CAPABILITIES.filter((c) => c.side === 'right');

  const mobileActiveIndex = activeCapIndex ?? 0;
  const mobileActiveItem = CAPABILITIES[mobileActiveIndex];
  const MobileActiveIcon = mobileActiveItem.Icon;

  const stepMobileCap = (delta: number) => {
    const next = (mobileActiveIndex + delta + CAPABILITIES.length) % CAPABILITIES.length;
    setActiveCapIndex(next);
  };

  return (
    <section className="bg-[#092A1E] text-[#FAF7F0] p-4 sm:p-8 md:p-10 space-y-6 sm:space-y-10">
      <div className="flex items-center gap-3 sm:gap-6">
        <h2 className="text-lg sm:text-2xl font-extrabold uppercase tracking-wider text-white shrink-0">
          Six Built Capabilities
        </h2>
        <div className="h-[2px] flex-1 bg-[#E8D9B8]/70" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        <div className="lg:col-span-4 space-y-4 sm:space-y-6 order-2 lg:order-1">
          {leftCapabilities.map((item) => {
            const globalIndex = CAPABILITIES.findIndex((c) => c.id === item.id);
            const isHighlighted = activeCapIndex === globalIndex;
            const IconComponent = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveCapIndex(globalIndex)}
                onMouseLeave={() => setActiveCapIndex(null)}
                onClick={() => setActiveCapIndex((prev) => (prev === globalIndex ? null : globalIndex))}
                className={`w-full min-h-[44px] text-left space-y-2 cursor-pointer transition-opacity p-2 -m-2 lg:p-0 lg:m-0 ${
                  activeCapIndex !== null && !isHighlighted ? 'opacity-65' : 'opacity-100'
                }`}
              >
                <div className="flex items-center lg:justify-end gap-3">
                  <IconComponent className="w-6 h-6 shrink-0 lg:order-2" />
                  <h3 className="text-base sm:text-lg font-bold lg:order-1" style={{ color: item.color }}>{item.title}</h3>
                </div>
                <div className="flex items-center">
                  <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  <span className="h-[1.5px] flex-1" style={{ backgroundColor: item.color }} aria-hidden="true" />
                </div>
                <p className="text-sm text-[#FAF7F0]/90 leading-relaxed lg:text-right">{item.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-4 flex flex-col items-center justify-center gap-4 order-1 lg:order-2">
          <svg viewBox="0 0 320 320" className="w-full max-w-[240px] sm:max-w-[280px] h-auto" role="img" aria-label="Radial six-capability diagram">
            {CAPABILITIES.map((item, idx) => {
              const isHighlighted = (activeCapIndex ?? null) === idx;
              const arcPath = describeRingSector(160, 160, 52, 110, item.startDeg, item.endDeg);
              const tabEnd = polarToCartesian(160, 160, 134, item.midDeg);
              const tabStart = polarToCartesian(160, 160, 108, item.midDeg);
              const lineEnd = polarToCartesian(160, 160, 150, item.midDeg);
              const iconPos = polarToCartesian(160, 160, 81, item.midDeg);
              return (
                <g
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.title}: ${item.desc}`}
                  className="cursor-pointer transition-opacity focus:outline-none"
                  style={{ opacity: activeCapIndex !== null && !isHighlighted ? 0.55 : 1 }}
                  onMouseEnter={() => setActiveCapIndex(idx)}
                  onMouseLeave={() => setActiveCapIndex(null)}
                  onClick={() => setActiveCapIndex((prev) => (prev === idx ? null : idx))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveCapIndex((prev) => (prev === idx ? null : idx));
                    }
                  }}
                >
                  <line x1={tabStart.x} y1={tabStart.y} x2={tabEnd.x} y2={tabEnd.y} stroke={item.color} strokeWidth="22" strokeLinecap="round" />
                  <line x1={tabEnd.x} y1={tabEnd.y} x2={lineEnd.x} y2={lineEnd.y} stroke={item.color} strokeWidth="2" />
                  <circle cx={lineEnd.x} cy={lineEnd.y} r="3.5" fill={item.color} />
                  <path d={arcPath} fill={item.color} />
                  <g transform={`translate(${iconPos.x - 10}, ${iconPos.y - 10})`}>
                    <CapabilityWedgeMark id={item.id} />
                  </g>
                </g>
              );
            })}
            <circle cx="160" cy="160" r="44" fill="#092A1E" stroke="#E8D9B8" strokeWidth="1.5" />
            <text x="160" y="156" textAnchor="middle" fontSize="11" fontWeight="800" fill="#C9A86A" letterSpacing="1">HAKISCRIBE</text>
            <text x="160" y="172" textAnchor="middle" fontSize="9" fontWeight="600" fill="#FAF7F0">CORE SYSTEM</text>
          </svg>

          {/* Mobile/Tablet interactive readout directly under the radial flowchart */}
          <div className="lg:hidden w-full bg-[#061F16] border border-[#C9A86A]/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MobileActiveIcon className="w-5 h-5 shrink-0 text-[#FAF7F0]" />
                <h3 className="text-base font-bold truncate" style={{ color: mobileActiveItem.color }}>
                  {mobileActiveItem.title}
                </h3>
              </div>
              <span className="text-xs font-mono text-[#E8D9B8]/80 shrink-0">
                {mobileActiveIndex + 1}/{CAPABILITIES.length}
              </span>
            </div>
            <p className="text-sm text-[#FAF7F0]/90 leading-relaxed">
              {mobileActiveItem.desc}
            </p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => stepMobileCap(-1)}
                className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-[#C9A86A]/60 text-xs font-bold text-[#FAF7F0] hover:bg-[#0B3D2C]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => stepMobileCap(1)}
                className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-[#C9A86A] text-xs font-bold text-[#092A1E] hover:bg-[#E8D9B8]"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4 sm:space-y-6 order-3">
          {rightCapabilities.map((item) => {
            const globalIndex = CAPABILITIES.findIndex((c) => c.id === item.id);
            const isHighlighted = activeCapIndex === globalIndex;
            const IconComponent = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveCapIndex(globalIndex)}
                onMouseLeave={() => setActiveCapIndex(null)}
                onClick={() => setActiveCapIndex((prev) => (prev === globalIndex ? null : globalIndex))}
                className={`w-full min-h-[44px] text-left space-y-2 cursor-pointer transition-opacity p-2 -m-2 lg:p-0 lg:m-0 ${
                  activeCapIndex !== null && !isHighlighted ? 'opacity-65' : 'opacity-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconComponent className="w-6 h-6 shrink-0" />
                  <h3 className="text-base sm:text-lg font-bold" style={{ color: item.color }}>{item.title}</h3>
                </div>
                <div className="flex items-center">
                  <span className="h-[1.5px] flex-1" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                </div>
                <p className="text-sm text-[#FAF7F0]/90 leading-relaxed">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
