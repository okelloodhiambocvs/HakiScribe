import React from 'react';
import { MetricEnvelope } from '../../types';

interface MetricsSummaryGridProps {
  metrics: {
    ai_vs_reviewed: MetricEnvelope;
    reference: MetricEnvelope;
    speaker: MetricEnvelope;
    traceability: MetricEnvelope;
    review_time: MetricEnvelope;
  };
}

const MetricItem: React.FC<{ name: string; envelope: MetricEnvelope }> = ({ name, envelope }) => {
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
        <span className="font-mono tabular-nums text-xs text-gray-500">n={envelope.sample_size}</span>
      </div>
      <div className="font-mono tabular-nums text-base font-bold text-[#1F2A24] break-words">
        {valueStr}
      </div>
      <p className="text-sm text-gray-500 leading-normal">{envelope.how_computed}</p>
    </div>
  );
};

export const MetricsSummaryGrid: React.FC<MetricsSummaryGridProps> = ({ metrics }) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-bold text-[#0B3D2C]">Accuracy Information &amp; Metrics</h3>
      <span className="text-sm text-gray-500">Computed from session audit trail</span>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <MetricItem name="Transcript revisions (Initial vs reviewed)" envelope={metrics.ai_vs_reviewed} />
      <MetricItem name="Accuracy vs reference" envelope={metrics.reference} />
      <MetricItem name="Speaker attribution" envelope={metrics.speaker} />
      <MetricItem name="Traceability completeness" envelope={metrics.traceability} />
      <MetricItem name="Review time recorded" envelope={metrics.review_time} />
    </div>
  </div>
);
