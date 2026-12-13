import React, { useState, useEffect } from 'react';
import { Printer, QrCode } from 'lucide-react';
import { Correction, CourtParticipant, Flag, Recording, Segment, SpeakerRoleMapping } from '../types';
import { generateDocxBlob } from '../services/docxExport';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { resolveSegmentSpeaker } from '../../shared/participants';
import { buildExportShareUrl, generateQrDataUrl, sanitizeShareUrl } from '../utils/qrShare';
import { QrAccessModal } from '../components/QrAccessModal';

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
    serverFilename?: string;
  } | null>(null);
  const [summaryEn, setSummaryEn] = useState<string | null>(null);
  const [summarySw, setSummarySw] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [inlineQrSrc, setInlineQrSrc] = useState<string>('');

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

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const shareUrl =
    (generatedDoc?.serverFilename &&
      buildExportShareUrl(currentOrigin, generatedDoc.serverFilename)) ||
    sanitizeShareUrl(typeof window !== 'undefined' ? window.location.href : currentOrigin);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(shareUrl, 132)
      .then((src) => {
        if (active) setInlineQrSrc(src);
      })
      .catch(() => {
        if (active) setInlineQrSrc('');
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

  if (!recording) {
    return (
      <div className="text-center py-10 space-y-3">
        <h3 className="text-xl font-bold text-[#0B3D2C]">No recording yet</h3>
        <p className="text-sm text-[#57534E]">Upload a hearing recording first.</p>
        <button
          type="button"
          onClick={onNavigateToUpload}
          className="min-h-[34px] px-3.5 py-1.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-xs hover:bg-[#082E21]"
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
        <p className="text-sm text-[#57534E]">Transcribe the recording before downloading a draft document.</p>
        <button
          type="button"
          onClick={onNavigateToTranscribe}
          className="min-h-[34px] px-3.5 py-1.5 bg-[#0B3D2C] text-[#FAF7F0] font-bold text-xs hover:bg-[#082E21]"
        >
          Go to Transcribe
        </button>
      </div>
    );
  }

  const hasReviewer = Boolean(reviewer.trim());
  const unresolvedFlags = flags.filter((f) => f.status === 'OPEN' || f.status === 'RETAINED');

  const notify = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    if (onNotify) onNotify(msg, type);
  };

  const handleGenerateDocx = async () => {
    if (!hasReviewer) {
      notify('Enter your reviewer name in the navigation menu to generate a draft.', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      let exportedSummaryEn = summaryEn || '';
      let exportedSummarySw = summarySw || '';
      let serverFilename: string | undefined;

      try {
        const exportRecord = await ApiClient.generateDocx(recording.id, reviewer.trim());
        if (exportRecord) {
          exportedSummaryEn = exportRecord.summary_en || exportedSummaryEn;
          exportedSummarySw = exportRecord.summary_sw || exportedSummarySw;
          serverFilename = exportRecord.docx_filename;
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

      setGeneratedDoc({ ...result, serverFilename });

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
        note: `Generated draft ${result.filename} with watermarks and bilingual summary`,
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

  return (
    <div className="space-y-7">
      <div>
        <h2 className="text-2xl font-bold text-[#0B3D2C]">Download Document</h2>
        <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
          Generate and download the watermarked Word transcript draft (.docx) with human correction history and bilingual summaries.
        </p>
      </div>

      <div className="draft-watermark">
        DRAFT RECORD - NOT CERTIFIED. ALL ENTRIES REQUIRE HUMAN VERIFICATION.
      </div>

      {!hasReviewer && (
        <div className="text-sm font-semibold text-amber-900">
          Enter your reviewer name in the sidebar or menu to generate a draft.
        </div>
      )}

      {unresolvedFlags.length > 0 && (
        <div className="text-sm space-y-2">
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

      <div className="bg-white border border-[#E8D9B8] p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0B3D2C]">Your Document Draft</h3>
          <div className="space-y-1 text-sm">
            <strong className="text-[#0B3D2C] block">
              Official Kenyan Court Hearing Transcript Draft (.docx)
            </strong>
            <p className="text-gray-600 leading-relaxed">
              Includes diagonal watermark, header/footer non-certification warnings, {segments.length} verbatim speaker turns, {corrections.length} human audit entries, and plain-language summaries (English &amp; Kiswahili).
            </p>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateDocx}
              disabled={!hasReviewer || isGenerating}
              className={`min-h-[34px] px-3.5 py-1.5 font-bold text-xs transition-colors ${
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
                className="min-h-[34px] px-3.5 py-1.5 bg-[#137333] hover:bg-[#0e5726] text-white font-bold text-xs transition-colors break-all"
              >
                Download ({generatedDoc.filename})
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerateSummary}
              disabled={isGeneratingSummary}
              className={`min-h-[34px] px-3 py-1.5 font-bold text-xs border border-[#0B3D2C] transition-colors ${
                isGeneratingSummary
                  ? 'bg-stone-100 text-stone-400 cursor-wait'
                  : 'bg-white hover:bg-[#FAF7F0] text-[#0B3D2C]'
              }`}
            >
              {isGeneratingSummary ? 'Generating Summary...' : 'Refresh Bilingual Summary'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print or Save as PDF"
              title="Print or Save as PDF"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] transition-colors"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="Open QR Code for Download and Sharing"
              title="Open QR Code"
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#FAF7F0] border border-[#C9A86A] text-[#0B3D2C] font-bold text-xs transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Code</span>
            </button>
          </div>
        </div>

        {inlineQrSrc && (
          <div className="bg-[#FAF7F0]/60 border border-[#E8D9B8] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 max-w-xl">
            <img
              src={inlineQrSrc}
              alt={generatedDoc ? `QR code for ${generatedDoc.filename}` : `QR code for ${recording.filename}`}
              className="w-24 h-24 shrink-0 border border-[#E8D9B8] p-1 bg-white"
            />
            <div className="space-y-1 min-w-0 w-full">
              <div className="text-sm font-bold text-[#0B3D2C]">
                {generatedDoc ? 'Scan QR for Direct Draft Access' : 'Scan QR for Mobile Session Access'}
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {generatedDoc
                  ? 'Scan on your phone or open the QR modal to copy the verified draft link cleanly.'
                  : 'Scan on your phone to open this session, or generate the Word document to switch this QR to the direct draft link.'}
              </p>
              <p className="text-[11px] font-mono text-[#78716C] truncate">
                {shareUrl}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#E8D9B8]/70">
          <div className="text-sm space-y-1.5 pt-3">
            <span className="font-bold text-[#0B3D2C] block">Appendix D: Plain-Language Summary (EN)</span>
            <p className="text-sm text-amber-800 italic font-semibold">
              Plain-language orientation summary only; not legal advice and not an official court record.
            </p>
            <p className="text-gray-700 leading-relaxed text-sm">
              {summaryEn || (isGeneratingSummary ? 'Preparing English orientation summary...' : `Click "Refresh Bilingual Summary" or generate the Word document above to preview the English orientation summary for ${recording.filename}.`)}
            </p>
          </div>

          <div className="text-sm space-y-1.5 pt-3">
            <span className="font-bold text-[#0B3D2C] block">Kiambatisho D: Muhtasari wa Lugha Rahisi (SW)</span>
            <p className="text-sm text-amber-800 italic font-semibold">
              Muhtasari wa uelewa tu; hii si ushauri wa kisheria wala rekodi rasmi ya mahakama.
            </p>
            <p className="text-gray-700 leading-relaxed text-sm">
              {summarySw || (isGeneratingSummary ? 'Inaandaa muhtasari wa Kiswahili...' : `Bofya "Refresh Bilingual Summary" au tengeneza hati ya Word hapo juu ili kuona muhtasari wa Kiswahili kwa faili ${recording.filename}.`)}
            </p>
          </div>
        </div>
      </div>

      <QrAccessModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Draft Document QR Access"
        subtitle={
          generatedDoc?.serverFilename
            ? `Scan this QR code to download ${generatedDoc.filename} directly or copy the link.`
            : 'Scan this QR code to open this session on another device or copy the link.'
        }
        targetUrl={shareUrl}
      />
    </div>
  );
};

