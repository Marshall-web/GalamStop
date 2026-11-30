import { Crosshair, FileSearch, X } from 'lucide-react';
import type { AnomalyRecord } from '../types/terrascope';
import { STATUS_LABELS } from '../types/terrascope';
import { getSubCategoryLabel } from '../utils/reportExport';

interface AnomalyDetailDrawerProps {
  anomaly: AnomalyRecord;
  onClose: () => void;
  onViewOnMap: (anomaly: AnomalyRecord) => void;
  onOpenInvestigation: (anomaly: AnomalyRecord) => void;
}

export function AnomalyDetailDrawer({
  anomaly,
  onClose,
  onViewOnMap,
  onOpenInvestigation,
}: AnomalyDetailDrawerProps) {
  const severityTone =
    anomaly.severity === 'high'
      ? 'text-[#D96B62]'
      : anomaly.severity === 'medium'
        ? 'text-[#E7AD4B]'
        : 'text-[#A7D66D]';

  return (
    <section
      aria-label={`Anomaly ${anomaly.id} Details`}
      className="pointer-events-auto flex max-h-[78vh] w-full flex-col rounded-lg border border-[#F5EFE2]/16 bg-[#111713]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#F5EFE2]/10 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.12em]">
            <span className="font-mono-tech text-[#A7D66D]">{anomaly.id}</span>
            <span className="text-[#9BA69B]">·</span>
            <span className={severityTone}>{anomaly.severity} priority</span>
          </div>
          <h3 className="mt-1 text-sm font-semibold text-[#F5EFE2] leading-snug">
            {anomaly.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded p-1.5 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
          aria-label="Close anomaly details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="ts-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
        {anomaly.isSampleIndicator && (
          <div className="rounded border border-[#E7AD4B]/30 bg-[#E7AD4B]/10 px-2.5 py-1.5 text-[11px] text-[#E7AD4B]">
            Sample baseline indicator · Field verification required
          </div>
        )}

        <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-b border-[#F5EFE2]/8 pb-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Category</p>
            <p className="mt-0.5 text-[#F5EFE2]">
              {anomaly.category === 'land' ? 'Land Monitoring' : 'River Monitoring'}
            </p>
            <p className="text-[11px] text-[#9BA69B]">{getSubCategoryLabel(anomaly)}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Status</p>
            <p className="mt-0.5 font-medium text-[#F5EFE2]">{STATUS_LABELS[anomaly.status]}</p>
            <p className="text-[11px] text-[#9BA69B]">
              {anomaly.fieldVerificationStatus.replace(/_/g, ' ')}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Coordinates</p>
            <p className="font-mono-tech mt-0.5 text-[#F5EFE2]">
              {anomaly.coordinates[1].toFixed(4)}°, {anomaly.coordinates[0].toFixed(4)}°
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Confidence</p>
            <p className="font-mono-tech mt-0.5 text-[#A7D66D] font-semibold">
              {anomaly.confidencePct}%
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Detection Date</p>
            <p className="font-mono-tech mt-0.5 text-[#F5EFE2]">
              {anomaly.detectedAt.slice(0, 10)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Measurable Extent</p>
            <p className="font-mono-tech mt-0.5 text-[#F5EFE2]">
              {anomaly.affectedAreaHa ? `${anomaly.affectedAreaHa} ha` : ''}
              {anomaly.affectedAreaHa && anomaly.affectedRiverKm ? ' · ' : ''}
              {anomaly.affectedRiverKm ? `${anomaly.affectedRiverKm} km reach` : ''}
              {!anomaly.affectedAreaHa && !anomaly.affectedRiverKm ? 'Localized' : ''}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">First Observed</p>
            <p className="font-mono-tech mt-0.5 text-[#F5EFE2]">{anomaly.firstObservedAt}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Last Observed</p>
            <p className="font-mono-tech mt-0.5 text-[#F5EFE2]">{anomaly.lastObservedAt}</p>
          </div>
        </div>

        <div className="space-y-1.5 border-b border-[#F5EFE2]/8 pb-3">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">
            Satellite Observation Pair ({anomaly.satelliteSource})
          </p>
          <div className="rounded bg-[#080B09]/70 p-2 font-mono-tech text-[10px] text-[#9BA69B] space-y-1">
            <div className="flex justify-between gap-2">
              <span>Previous:</span>
              <span className="text-[#F5EFE2] truncate">{anomaly.previousObservationDate}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Latest:</span>
              <span className="text-[#A7D66D] truncate">{anomaly.latestObservationDate}</span>
            </div>
            <div className="text-[10px] text-[#9BA69B]/80 truncate">
              {anomaly.imageQuality}
            </div>
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">
            Observed Environmental Change
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#F5EFE2]/90">
            {anomaly.description}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[#F5EFE2]/10 bg-[#080B09]/60 p-3">
        <button
          type="button"
          onClick={() => onViewOnMap(anomaly)}
          className="flex items-center justify-center gap-1.5 rounded border border-[#F5EFE2]/20 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F5EFE2] hover:border-[#A7D66D]/70 hover:text-[#A7D66D] transition-colors"
        >
          <Crosshair className="h-3.5 w-3.5" />
          View On Map
        </button>
        <button
          type="button"
          onClick={() => onOpenInvestigation(anomaly)}
          className="flex items-center justify-center gap-1.5 rounded bg-[#A7D66D] py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#080B09] hover:opacity-90 transition-opacity"
        >
          <FileSearch className="h-3.5 w-3.5" />
          Open Investigation
        </button>
      </div>
    </section>
  );
}
