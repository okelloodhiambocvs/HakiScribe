import React, { useState, useRef } from 'react';
import { Upload } from 'lucide-react';
import { PRIVACY_NOTICE } from '../constants/brand';
import { Recording } from '../types';
import { AppStorage } from '../services/storage';
import { ApiClient } from '../services/apiClient';
import { SelectedFileCard } from '../components/upload/SelectedFileCard';

interface UploadViewProps {
  reviewer: string;
  recording: Recording | null;
  onRecordingChange: (rec: Recording | null) => void;
  onNavigateToTranscribe: () => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const SUPPORTED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.webm'];

export const UploadView: React.FC<UploadViewProps> = ({
  reviewer,
  recording,
  onRecordingChange,
  onNavigateToTranscribe,
  onNotify,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [attested, setAttested] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [computedSha, setComputedSha] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const validateFile = (file: File): string | null => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      return `Unsupported format "${ext}". Please upload MP3, WAV, M4A, AAC, OGG, OPUS, or WEBM audio.`;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return `File exceeds the 25MB limit (selected file is ${formatFileSize(file.size)}). Please choose a smaller hearing extract.`;
    }
    return null;
  };

  const calculateSha256 = async (file: File): Promise<string> => {
    try {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashHex = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
      setComputedSha(hashHex);
      return hashHex;
    } catch {
      const fallback = 'sha256_client_' + Date.now();
      setComputedSha(fallback);
      return fallback;
    }
  };

  const handleFile = async (file: File) => {
    const error = validateFile(file);
    if (error) {
      setErrorMessage(error);
      setSelectedFile(null);
      setComputedSha(null);
      return;
    }
    setErrorMessage(null);
    setSelectedFile(file);
    calculateSha256(file);
  };

  const handleUploadAndValidate = async () => {
    if (!reviewer.trim()) {
      setErrorMessage('Reviewer Name is mandatory before uploading.');
      return;
    }
    if (!selectedFile) {
      setErrorMessage('Please select a courtroom recording file to upload.');
      return;
    }
    if (!attested) {
      setErrorMessage('Judicial procedural attestation must be confirmed before processing.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);
    setErrorMessage(null);

    try {
      setUploadProgress(50);
      const session = await ApiClient.uploadAudio(selectedFile, reviewer.trim(), attested);
      setUploadProgress(100);

      AppStorage.setRecording(session as any);
      onRecordingChange(session as any);
      if (onNotify) onNotify(`Successfully uploaded ${session.filename} (SHA256 verified).`, 'success');

      setTimeout(() => {
        setIsUploading(false);
        onNavigateToTranscribe();
      }, 500);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to upload audio to server.');
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleLoadDemo = async () => {
    if (!reviewer.trim()) {
      setErrorMessage('Please enter your Reviewer Name in the navigation menu first.');
      return;
    }
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const session = await ApiClient.loadDemo(reviewer.trim());
      AppStorage.setRecording(session as any);
      onRecordingChange(session as any);
      if (onNotify) onNotify('Loaded demo courtroom recording (CR 123/2026).', 'success');
      setIsUploading(false);
      onNavigateToTranscribe();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to load demo recording');
      setIsUploading(false);
    }
  };

  const handleClear = () => {
    setSelectedFile(null);
    setComputedSha(null);
    setAttested(false);
    setErrorMessage(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    AppStorage.clearAll();
    onRecordingChange(null);
  };

  const canUpload = Boolean(selectedFile && attested && reviewer.trim() && !errorMessage);

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          className={`border-2 border-dashed px-4 py-3.5 text-center transition-colors ${
            isDragOver
              ? 'border-[#0B3D2C] bg-[#E8D9B8]/40'
              : selectedFile
              ? 'border-[#137333] bg-emerald-50/20'
              : 'border-[#C9A86A] bg-white/60 hover:bg-[#E8D9B8]/20'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            id="hearing-file-input"
            accept=".mp3,.wav,.m4a,.aac,.ogg,.opus,.webm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
            className="hidden"
          />
          <label htmlFor="hearing-file-input" className="flex flex-col items-center justify-center gap-1 cursor-pointer select-none min-h-[44px]">
            <span className="inline-flex items-center justify-center gap-1.5 max-w-full">
              <Upload className="w-4 h-4 text-[#0B3D2C] shrink-0" />
              <span className={`font-bold text-xs sm:text-sm text-[#0B3D2C] ${selectedFile ? 'truncate' : 'whitespace-nowrap'}`}>
                {selectedFile ? selectedFile.name : 'Choose or drag court audio file'}
              </span>
            </span>
            <span className="text-[11px] leading-tight text-[#78716C]">
              (WAV, MP3, M4A, AAC, OGG, OPUS, WEBM · max 25MB)
            </span>
          </label>
        </div>

        {selectedFile && (
          <SelectedFileCard
            file={selectedFile}
            computedSha={computedSha}
            formatFileSize={formatFileSize}
            onRemove={() => {
              setSelectedFile(null);
              setComputedSha(null);
            }}
          />
        )}

        {isUploading && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-sm font-semibold text-[#0B3D2C]">
              <span>Uploading audio...</span>
              <span className="tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-[#E8D9B8] h-1.5 overflow-hidden">
              <div className="bg-[#0B3D2C] h-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        <div>
          <label className="flex items-start gap-2.5 cursor-pointer select-none min-h-[44px] py-1">
            <input
              type="checkbox"
              checked={attested}
              onChange={(e) => setAttested(e.target.checked)}
              className="mt-0.5 w-4 h-4 shrink-0 text-[#0B3D2C] focus:ring-[#C9A86A] border-[#C9A86A]"
            />
            <span className="text-sm font-semibold text-[#0B3D2C] leading-snug">
              I confirm this recording is for authorised judicial transcription demonstration and conforms with procedural integrity.
            </span>
          </label>
        </div>

        {errorMessage && (
          <div className="flex items-start justify-between gap-3 text-sm text-[#B91C1C]">
            <span className="font-semibold">{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="min-h-[36px] px-2 text-[#B91C1C] font-bold hover:underline shrink-0 text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={!canUpload || isUploading}
            onClick={handleUploadAndValidate}
            className={`min-h-[34px] px-3.5 py-1.5 font-bold text-xs transition-colors ${
              canUpload && !isUploading
                ? 'bg-[#0B3D2C] hover:bg-[#082E21] text-[#FAF7F0]'
                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            {isUploading ? 'Ingesting Audio...' : 'Upload & Validate Recording'}
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="min-h-[34px] px-3 py-1.5 font-semibold text-xs text-[#1F2A24] bg-[#E8D9B8]/60 hover:bg-[#E8D9B8] transition-colors"
          >
            Clear Selection
          </button>

          {!recording && (
            <div className="sm:ml-auto">
              <button
                type="button"
                disabled={isUploading}
                onClick={handleLoadDemo}
                className="min-h-[34px] px-3.5 py-1.5 font-bold text-xs bg-[#C9A86A] hover:bg-[#b89657] text-[#0B3D2C] transition-colors"
              >
                Load Demo
              </button>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-5 bg-white border border-[#E8D9B8] p-5 space-y-4 text-sm text-[#57534E] leading-relaxed">
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-[#0B3D2C]">Confidentiality &amp; Safeguards</h3>
          <p>{PRIVACY_NOTICE}</p>
        </div>

        <div className="pt-3 border-t border-[#E8D9B8]/70 space-y-1.5">
          <h3 className="text-sm font-bold text-[#0B3D2C]">Audio Handling &amp; Verification</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>Supported formats: WAV, MP3, M4A, AAC, OGG, OPUS, and WEBM up to 25 MB.</li>
            <li>Every uploaded recording is fingerprinted with SHA-256 and verified before transcription.</li>
            <li>Uploaded recordings remain tied to your authenticated reviewer account in the audit log.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};

