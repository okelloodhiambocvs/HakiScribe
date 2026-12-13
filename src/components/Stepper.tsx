import React from 'react';
import { Step } from '../types';

interface StepperProps {
  currentStep: Step;
  onSelectStep: (step: Step) => void;
  hasRecording: boolean;
  hasTranscript: boolean;
}

export const Stepper: React.FC<StepperProps> = ({
  currentStep,
  onSelectStep,
  hasRecording,
  hasTranscript,
}) => {
  const steps: { id: Step; label: string; enabled: boolean }[] = [
    { id: 'upload', label: 'Upload', enabled: true },
    { id: 'transcribe', label: 'Transcribe', enabled: hasRecording },
    { id: 'review', label: 'Review transcript', enabled: hasTranscript },
    { id: 'export', label: 'Download document', enabled: hasTranscript },
  ];

  return (
    <div className="w-full mb-5">
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
        {steps.map((s) => {
          const isActive = currentStep === s.id;
          return (
            <button
              key={s.id}
              type="button"
              disabled={!s.enabled}
              onClick={() => onSelectStep(s.id)}
              className={`min-h-[32px] inline-flex items-center justify-center px-3 py-1 font-bold text-xs transition-colors duration-150 ${
                isActive
                  ? 'bg-[#0B3D2C] text-[#FAF7F0]'
                  : s.enabled
                  ? 'bg-transparent text-[#0B3D2C] hover:text-[#8A6D2F]'
                  : 'bg-transparent text-gray-400 cursor-not-allowed opacity-50'
              }`}
            >
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

