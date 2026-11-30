import { AlertTriangle, Compass, GitCompare, Mountain, Waves } from 'lucide-react';
import { useState } from 'react';
import type {
  AnomalyRecord,
  AnomalySeverity,
  MonitoredArea,
  MonitoringCategory,
  SatelliteObservation,
} from '../types/terrascope';
import {
  LAND_SUBCATEGORY_LABELS,
  RIVER_SUBCATEGORY_LABELS,
  STATUS_LABELS,
} from '../types/terrascope';
import { getSubCategoryLabel } from '../utils/reportExport';

interface IntelligencePanelProps {
  selectedArea: MonitoredArea | null;
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  observations: SatelliteObservation[];
  selectedAnomalyId: string | null;
  categoryFilter: 'all' | MonitoringCategory;
  onCategoryFilterChange: (cat: 'all' | MonitoringCategory) => void;
  onSelectAnomaly: (anomalyId: string) => void;
  onOpenComparison: () => void;
}

function getSeverityTextClass(anomaly: AnomalyRecord): string {
  if (anomaly.status === 'resolved' || anomaly.status === 'false_positive') {
    return 'text-[#5F8A5A]';
  }
  if (anomaly.status === 'under_investigation') {
    return 'text-[#6BA4D9]';
  }
  if (anomaly.severity === 'high') return 'text-[#D96B62]';
  if (anomaly.severity === 'medium') return 'text-[#E7AD4B]';
  return 'text-[#A7D66D]';
}

function getSeverityDotColor(anomaly: AnomalyRecord): string {
  if (anomaly.status === 'resolved' || anomaly.status === 'false_positive') return '#5F8A5A';
  if (anomaly.status === 'under_investigation') return '#6BA4D9';
  if (anomaly.severity === 'high') return '#D96B62';
  if (anomaly.severity === 'medium') return '#E7AD4B';
  return '#A7D66D';
}

export function IntelligencePanel({
  selectedArea,
  areas,
  anomalies,
  observations,
  selectedAnomalyId,
  categoryFilter,
  onCategoryFilterChange,
  onSelectAnomaly,
  onOpenComparison,
}: IntelligencePanelProps) {
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | AnomalySeverity>('all');

  const scopedAreas = selectedArea ? [selectedArea] : areas;
  const scopedAreaIds = new Set(scopedAreas.map((a) => a.id));
  const areaAnomalies = anomalies.filter((a) => scopedAreaIds.has(a.areaId));

  const totalAreaKm2 = scopedAreas.reduce((sum, a) => sum + a.areaKm2, 0);
  const latestObservation = scopedAreas
    .map((a) => a.lastObservationDate)
    .filter((d): d is string => Boolean(d))
    .sort()
    .reverse()[0];

  const highPriorityCount = areaAnomalies.filter(
    (a) => a.severity === 'high' && a.status !== 'resolved' && a.status !== 'false_positive',
  ).length;
  const landCount = areaAnomalies.filter((a) => a.category === 'land').length;
  const riverCount = areaAnomalies.filter((a) => a.category === 'river').length;

  const filteredAnomalies = areaAnomalies.filter((a) => {
    if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
    if (subCategoryFilter !== 'all' && a.subCategory !== subCategoryFilter) return false;
    if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
    return true;
  });

  const scopedObservations = selectedArea
    ? observations.filter((o) => o.areaId === selectedArea.id)
    : observations;

  const subOptions =
    categoryFilter === 'land'
      ? Object.entries(LAND_SUBCATEGORY_LABELS)
      : categoryFilter === 'river'
        ? Object.entries(RIVER_SUBCATEGORY_LABELS)
        : [
            ...Object.entries(LAND_SUBCATEGORY_LABELS),
            ...Object.entries(RIVER_SUBCATEGORY_LABELS),
          ];

  return (
    <aside
      aria-label="Environmental Intelligence"
      className="pointer-events-auto flex h-full w-full flex-col rounded-lg border border-[#F5EFE2]/12 bg-[#111713]/88 backdrop-blur-xl shadow-2xl overflow-hidden"
    >
      <div className="border-b border-[#F5EFE2]/10 px-4 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9BA69B]">
            Environmental Intelligence
          </h2>
          <button
            type="button"
            onClick={onOpenComparison}
            className="flex items-center gap-1.5 rounded border border-[#F5EFE2]/15 bg-[#080B09]/70 px-2.5 py-1 text-[11px] font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D] transition-colors whitespace-nowrap"
          >
            <GitCompare className="h-3 w-3" />
            Compare Dates
          </button>
        </div>

        <p className="mt-1.5 truncate text-xs font-medium text-[#F5EFE2]">
          {selectedArea ? selectedArea.name : `All Monitored Areas (${areas.length})`}
        </p>

        {/* Compact quantitative intelligence grid derived strictly from actual state */}
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#F5EFE2]/8 pt-2.5">
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Area</p>
            <p className="font-mono-tech mt-0.5 text-sm font-semibold text-[#F5EFE2]">
              {totalAreaKm2.toFixed(0)} <span className="text-[10px] font-normal text-[#9BA69B]">km²</span>
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">Latest Pass</p>
            <p className="font-mono-tech mt-0.5 text-sm font-semibold text-[#F5EFE2]">
              {latestObservation ? latestObservation.slice(5) : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#9BA69B]">High Priority</p>
            <p
              className={`font-mono-tech mt-0.5 text-sm font-semibold ${
                highPriorityCount > 0 ? 'text-[#D96B62]' : 'text-[#A7D66D]'
              }`}
            >
              {highPriorityCount}
              <span className="text-[10px] font-normal text-[#9BA69B]"> / {areaAnomalies.length}</span>
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-[#9BA69B]">
          <span className="flex items-center gap-1.5">
            <Mountain className="h-3 w-3 text-[#A7D66D]" />
            Land changes: <strong className="font-mono-tech text-[#F5EFE2]">{landCount}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Waves className="h-3 w-3 text-[#6BA4D9]" />
            River changes: <strong className="font-mono-tech text-[#F5EFE2]">{riverCount}</strong>
          </span>
        </div>
      </div>

      {/* Category & Severity Filters */}
      <div className="border-b border-[#F5EFE2]/10 px-3 py-2.5 space-y-2">
        <div className="grid grid-cols-3 gap-1 rounded-md bg-[#080B09]/70 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'land', label: 'Land' },
              { id: 'river', label: 'River' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onCategoryFilterChange(c.id);
                setSubCategoryFilter('all');
              }}
              className={`rounded py-1 text-[11px] font-medium transition-colors ${
                categoryFilter === c.id
                  ? 'bg-[#111713] text-[#F5EFE2]'
                  : 'text-[#9BA69B] hover:text-[#F5EFE2]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filter by anomaly indicator type"
            value={subCategoryFilter}
            onChange={(e) => setSubCategoryFilter(e.target.value)}
            className="rounded border border-[#F5EFE2]/12 bg-[#080B09]/80 px-2 py-1.5 text-[11px] text-[#F5EFE2] focus:border-[#A7D66D]/60 focus:outline-none"
          >
            <option value="all">All Indicators</option>
            {subOptions.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | AnomalySeverity)}
            className="rounded border border-[#F5EFE2]/12 bg-[#080B09]/80 px-2 py-1.5 text-[11px] text-[#F5EFE2] focus:border-[#A7D66D]/60 focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Anomaly Detections List */}
      <div className="ts-scroll flex-1 overflow-y-auto p-3 space-y-2">
        {filteredAnomalies.length === 0 ? (
          <div className="rounded-md border border-[#F5EFE2]/10 bg-[#080B09]/40 p-4 text-center">
            <Compass className="mx-auto h-5 w-5 text-[#9BA69B]/60" />
            <p className="mt-2 text-xs text-[#9BA69B]">
              No environmental anomalies match the active filters for this area.
            </p>
            {scopedObservations.length > 0 && (
              <p className="mt-1 font-mono-tech text-[11px] text-[#A7D66D]">
                {scopedObservations.length} STAC observations indexed.
              </p>
            )}
          </div>
        ) : (
          filteredAnomalies.map((anomaly) => {
            const isSelected = anomaly.id === selectedAnomalyId;
            const dotColor = getSeverityDotColor(anomaly);

            return (
              <button
                key={anomaly.id}
                type="button"
                onClick={() => onSelectAnomaly(anomaly.id)}
                className={`w-full rounded-md border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#F5EFE2]/40 bg-[#F5EFE2]/[0.07]'
                    : 'border-[#F5EFE2]/10 bg-[#080B09]/45 hover:border-[#F5EFE2]/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.1em]">
                  <span className="font-mono-tech text-[#9BA69B]">{anomaly.id}</span>
                  <span className={`flex items-center gap-1.5 font-semibold ${getSeverityTextClass(anomaly)}`}>
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                      aria-hidden="true"
                    />
                    {anomaly.severity} · {STATUS_LABELS[anomaly.status]}
                  </span>
                </div>

                <p className="mt-1.5 text-xs font-semibold text-[#F5EFE2] leading-snug">
                  {anomaly.title}
                </p>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#9BA69B]">
                  <span>{getSubCategoryLabel(anomaly)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tech">{anomaly.confidencePct}% conf.</span>
                  {anomaly.affectedAreaHa && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tech">{anomaly.affectedAreaHa} ha</span>
                    </>
                  )}
                  {anomaly.affectedRiverKm && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tech">{anomaly.affectedRiverKm} km</span>
                    </>
                  )}
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#9BA69B]/85">
                  <span className="font-mono-tech">{anomaly.latestObservationDate}</span>
                  <span>
                    {anomaly.isSampleIndicator ? 'Sample indicator · Unverified' : anomaly.satelliteSource}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Scientific interpretation disclaimer */}
      <div className="border-t border-[#F5EFE2]/10 bg-[#080B09]/60 px-3.5 py-2.5">
        <p className="flex items-start gap-2 text-[10px] leading-relaxed text-[#9BA69B]">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-[#E7AD4B]" />
          <span>
            Detections reflect observed spectral or structural shifts requiring verification, not confirmed illegal activity or contamination.
          </span>
        </p>
      </div>
    </aside>
  );
}
