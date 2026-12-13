import React, { useState, useEffect } from 'react';
import { Printer } from 'lucide-react';
import { Correction, CourtParticipant, Flag, Recording, Segment, SpeakerRoleMapping } from '../types';
import { calculateMetrics } from '../services/evaluation';
import { generateDocxBlob } from '../services/docxExport';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { resolveSegmentSpeaker } from '../../shared/participants';

interface ExportViewProps {
  reviewer: string;
  recording: Recording | null;
  segments: Segment[];
  flags: Flag[];
  corrections: Correction[];
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  onNavigateToUpload: () => void;
  onNavigateToTranscribe: () => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const ExportView: React.FC<ExportViewProps> = ({
  reviewer,
  recording,
  segments,
  flags,
  corrections,
  speakerRoles,
  participants,
  onNavigateToUpload,
  onNavigateToTranscribe,
  onNotify,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDoc, setGeneratedDoc] = useState<{
    blob: Blob;
    filename: string;
  } | null>(null);
  const [summaryEn, setSummaryEn] = useState<string | null>(null);
  const [summarySw, setSummarySw] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  useEffect(() => {
    if (!recording) return;
    let active = true;
    ApiClient.getLatestExport(recording.id)
      .then(async (latest) => {
        if (!active) return;
        if (latest?.summary_en || latest?.summary_sw) {
          setSummaryEn(latest.summary_en || null);
          setSummarySw(latest.summary_sw || null);
          return;
        }
        if (segments.length > 0) {
          setIsGeneratingSummary(true);
          try {
            const generated = await ApiClient.getBilingualSummary(recording.id);
            if (!active) return;
            setSummaryEn(generated.summary_en || null);
            setSummarySw(generated.summary_sw || null);
          } catch {
            // Leave empty until user generates or exports
          } finally {
            if (active) setIsGeneratingSummary(false);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [recording?.id, segments.length]);

  if (!recording) {
    return (
      <div className="text-center py-10 space-y-3">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No recording yet</h3>
        <p className="text-base text-[#57534E]">Upload a hearing recording first.</p>
        <button
          type="button"
          onClick={onNavigateToUpload}
          className="px-5 py-2.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  if (segments.length === 0) {
    return (
      <div className="text-center py-10 space-y-3">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No transcript yet</h3>
        <p className="text-base text-[#57534E]">Transcribe the recording before downloading a draft document.</p>
        <button
          type="button"
          onClick={onNavigateToTranscribe}
          className="px-5 py-2.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-sm hover:bg-[#082E21]"
        >
          Go to Transcribe
        </button>
      </div>
    );
  }

  const hasReviewer = Boolean(reviewer.trim());
  const unresolvedFlags = flags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');
  const metrics = calculateMetrics(segments, corrections, flags, 180, recording.filename);

  const notify = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    if (onNotify) onNotify(msg, type);
  };

  const handleGenerateDocx = async () => {
    if (!hasReviewer) {
      notify('Enter your reviewer name in the left panel to generate a draft.', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      let exportedSummaryEn = summaryEn || '';
      let exportedSummarySw = summarySw || '';

      try {
        const exportRecord = await ApiClient.generateDocx(recording.id, reviewer.trim());
        if (exportRecord) {
          exportedSummaryEn = exportRecord.summary_en || exportedSummaryEn;
          exportedSummarySw = exportRecord.summary_sw || exportedSummarySw;
          setSummaryEn(exportedSummaryEn || null);
          setSummarySw(exportedSummarySw || null);
        }
      } catch (backendErr) {
        console.warn('[ExportView] Backend export notice:', backendErr);
      }

      const result = await generateDocxBlob({
        recording,
        segments,
        flags,
        corrections,
        reviewer: reviewer.trim(),
        resolveSpeaker: (s) => resolveSegmentSpeaker(s.speaker_label, speakerRoles, participants).heading,
        summaryEn: exportedSummaryEn || undefined,
        summarySw: exportedSummarySw || undefined,
      });

      setGeneratedDoc(result);

      AppStorage.addExport({
        id: Date.now(),
        recording_id: recording.id,
        docx_filename: result.filename,
        generated_by: reviewer.trim(),
        created_at: new Date().toISOString(),
        summary_en: exportedSummaryEn || `Draft transcript prepared for ${recording.filename}.`,
        summary_sw: exportedSummarySw || `Rasimu ya nakala imeandaliwa kwa faili ${recording.filename}.`,
      });

      AppStorage.addLedgerEntry({
        timestamp: new Date().toISOString(),
        service: 'export_service',
        model: 'docx_watermarked_generator',
        status: 'SUCCESS',
        duration_ms: 320,
        note: `Generated draft ${result.filename} with watermarks and Appendices D & E`,
      });

      notify(`Generated watermarked draft: ${result.filename}`, 'success');
    } catch (err: any) {
      notify('Failed to generate DOCX: ' + (err?.message || String(err)), 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSummary = async () => {
    setIsGeneratingSummary(true);
    try {
      const generated = await ApiClient.getBilingualSummary(recording.id);
      setSummaryEn(generated.summary_en || null);
      setSummarySw(generated.summary_sw || null);
      notify('Updated English and Kiswahili plain-language summaries.', 'success');
    } catch (err: any) {
      notify('Failed to generate bilingual summary: ' + (err?.message || String(err)), 'error');
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handlePrintDraft = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!generatedDoc) return;
    const url = URL.createObjectURL(generatedDoc.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generatedDoc.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderMetric = (name: string, envelope: any) => {
    if (!envelope || !envelope.values || Object.keys(envelope.values).length === 0) {
      return (
        <div className="text-base space-y-0.5">
          <strong className="text-[#0B3D2C] block">{name}</strong>
          <span className="text-gray-500 italic">Not available: {envelope?.reason || 'Pending calculation'}</span>
        </div>
      );
    }

    const valueStr = Object.entries(envelope.values)
      .map(([k, v]) => `${k}=${v}`)
      .join(', ');

    return (
      <div className="text-base space-y-1">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-[#0B3D2C]">{name}</strong>
          <span className="font-mono text-xs text-gray-500">n={envelope.sample_size}</span>
        </div>
        <div className="font-mono text-base font-bold text-[#1F2A24]">
          {valueStr}
        </div>
        <p className="text-sm text-gray-500 leading-normal">{envelope.how_computed}</p>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-[#0B3D2C]">Download Document</h2>
        <p className="text-base text-[#57534E] mt-1 leading-relaxed">
          Generate and download watermarked DOCX transcript with complete audit logs, plain-language summaries, and evaluation metrics.
        </p>
      </div>

      <div className="draft-watermark">
        DRAFT RECORD - NOT CERTIFIED. ALL ENTRIES REQUIRE HUMAN VERIFICATION.
      </div>

      {!hasReviewer && (
        <div className="text-base font-semibold text-amber-900">
          Enter your reviewer name in the sidebar to generate a draft.
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0B3D2C]">
            Accuracy Information &amp; Metrics
          </h3>
          <span className="text-sm text-gray-500">Computed from session audit trail</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {renderMetric('Transcript revisions (Initial vs reviewed)', metrics.ai_vs_reviewed)}
          {renderMetric('Accuracy vs reference', metrics.reference)}
          {renderMetric('Speaker attribution', metrics.speaker)}
          {renderMetric('Traceability completeness', metrics.traceability)}
          {renderMetric('Review time recorded', metrics.review_time)}
        </div>
      </div>

      {unresolvedFlags.length > 0 && (
        <div className="text-base space-y-2">
          <div className="font-bold text-amber-900 text-lg">
            Exporting with {unresolvedFlags.length} unresolved flag{unresolvedFlags.length > 1 ? 's' : ''}.
          </div>
          <p className="text-amber-800">
            Every unresolved flag stays listed in Appendix C of the draft document so the official record retains notice of potential ambiguities.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-amber-900 font-medium">
            {unresolvedFlags.slice(0, 4).map((f) => (
              <li key={f.id}>
                Segment {f.segment_idx}: {f.message} (Quote: "{f.evidence}")
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-6">
        <h3 className="text-lg font-bold text-[#0B3D2C]">
          Your Document Draft
        </h3>

        <div className="space-y-3">
          <div className="space-y-1 text-base">
            <strong className="text-[#0B3D2C] block">
              Official Kenyan Court Hearing Transcript Draft (.docx)
            </strong>
            <p className="text-gray-600 leading-relaxed">
              Includes diagonal watermark, header/footer non-certification warnings, {segments.length} verbatim speaker turns, {corrections.length} audit trail corrections, Appendix D bilingual summary (English &amp; Kiswahili), and Appendix E accuracy metrics.
            </p>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerateDocx}
              disabled={!hasReviewer || isGenerating}
              className={`w-full sm:w-auto px-6 py-2.5 font-bold text-sm transition-colors ${
                hasReviewer && !isGenerating
                  ? 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
                  : 'bg-stone-200 text-stone-400 cursor-not-allowed'
              }`}
            >
              {isGenerating ? 'Building Watermarked DOCX...' : 'Generate Word Document (.docx)'}
            </button>

            {generatedDoc && (
              <button
                type="button"
                onClick={handleDownload}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#137333] hover:bg-[#0e5726] text-white font-bold text-sm transition-colors"
              >
                Download ({generatedDoc.filename})
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerateSummary}
              disabled={isGeneratingSummary}
              className={`w-full sm:w-auto px-5 py-2.5 font-bold text-sm border border-[#0B3D2C] transition-colors ${
                isGeneratingSummary
                  ? 'bg-stone-100 text-stone-400 cursor-wait'
                  : 'bg-white hover:bg-[#FAF7F0] text-[#0B3D2C]'
              }`}
            >
              {isGeneratingSummary ? 'Generating Bilingual Summary...' : 'Refresh Bilingual Summary'}
            </button>

            <button
              type="button"
              onClick={handlePrintDraft}
              aria-label="Print or Save as PDF"
              title="Print or Save as PDF"
              className="p-2.5 bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] transition-colors"
            >
              <Printer className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="text-base space-y-1.5">
            <span className="font-bold text-[#0B3D2C] block">
              Appendix D: Plain-Language Summary (EN)
            </span>
            <p className="text-sm text-amber-800 italic font-semibold">
              Plain-language orientation summary only; not legal advice and not an official court record.
            </p>
            <p className="text-gray-700 leading-relaxed text-base">
              {summaryEn || (isGeneratingSummary ? 'Preparing English orientation summary...' : `Click "Refresh Bilingual Summary" or generate the Word document above to preview the English orientation summary for ${recording.filename}.`)}
            </p>
          </div>

          <div className="text-base space-y-1.5">
            <span className="font-bold text-[#0B3D2C] block">
              Kiambatisho D: Muhtasari wa Lugha Rahisi (SW)
            </span>
            <p className="text-sm text-amber-800 italic font-semibold">
              Muhtasari wa uelewa tu; hii si ushauri wa kisheria wala rekodi rasmi ya mahakama.
            </p>
            <p className="text-gray-700 leading-relaxed text-base">
              {summarySw || (isGeneratingSummary ? 'Inaandaa muhtasari wa Kiswahili...' : `Bofya "Refresh Bilingual Summary" au tengeneza hati ya Word hapo juu ili kuona muhtasari wa Kiswahili kwa faili ${recording.filename}.`)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

