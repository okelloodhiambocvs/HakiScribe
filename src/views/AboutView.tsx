import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { AboutChapters } from '../components/about/AboutChapters';
import { CapabilitiesDiagram } from '../components/about/CapabilitiesDiagram';

interface AboutViewProps {
  onBack: () => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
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

      <div className="space-y-3 pb-2">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B3D2C] tracking-tight">
          Karibu HakiScribe
        </h1>
        <p className="text-base text-[#1F2A24] leading-relaxed">
          HakiScribe is a judicial review desk that turns hearing audio into verified draft transcripts with every edit logged to reduce avoidable courtroom delays.
        </p>
      </div>

      <AboutChapters />

      <CapabilitiesDiagram />

      <section className="space-y-6 border-t border-[#E8D9B8] pt-8">
        <div className="space-y-2 text-[#1F2A24]">
          <h3 className="font-bold text-lg text-[#0B3D2C]">
            Kenyan Language Support &amp; Limitations
          </h3>
          <p className="text-base leading-relaxed">
            Kenyan court proceedings fluidly blend English legal terminology (e.g., <em>"contrary to Section 268 of the Penal Code"</em>), Kiswahili judicial honorifics (<em>"Mheshimiwa"</em>, <em>"mshtakiwa"</em>, <em>"dhamana"</em>), and Sheng code-switching. HakiScribe preserves these verbatim without unauthorized translation, with measured WER/CER accuracy reported transparently.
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
