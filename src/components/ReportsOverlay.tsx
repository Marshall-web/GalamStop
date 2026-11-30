import { Download, FileText, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { AnomalyRecord, MonitoredArea } from '../types/terrascope';
import { STATUS_LABELS } from '../types/terrascope';
import { exportAnomalyPdf, getSubCategoryLabel, triggerCsvDownload } from '../utils/reportExport';

interface ReportsOverlayProps {
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  onOpenInvestigation: (anomaly: AnomalyRecord) => void;
  onClose: () => void;
}

export function ReportsOverlay({
  areas,
  anomalies,
  onOpenInvestigation,
  onClose,
}: ReportsOverlayProps) {
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all');
  const [query, setQuery] = useState('');

  const areaMap = new Map(areas.map((a) => [a.id, a]));

  const filtered = anomalies.filter((a) => {
    if (selectedAreaId !== 'all' && a.areaId !== selectedAreaId) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        a.id.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        getSubCategoryLabel(a).toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <section
      aria-label="Environmental Intelligence Reports"
      className="pointer-events-auto fixed inset-x-4 top-16 bottom-16 z-30 mx-auto flex max-w-5xl flex-col rounded-xl border border-[#F5EFE2]/15 bg-[#111713]/94 backdrop-blur-xl shadow-2xl overflow-hidden md:top-20 md:bottom-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5EFE2]/10 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A7D66D]">
            Investigation & Reporting Archive
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-[#F5EFE2]">
            Environmental Change Records & Exports
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerCsvDownload(selectedAreaId === 'all' ? undefined : selectedAreaId)
            }
            className="flex items-center gap-1.5 rounded bg-[#A7D66D] px-3.5 py-2 text-xs font-semibold text-[#080B09] hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            Export Filtered CSV
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
            aria-label="Close reports archive"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#F5EFE2]/10 px-5 py-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9BA69B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by anomaly ID, title, or indicator..."
            className="w-full rounded border border-[#F5EFE2]/15 bg-[#080B09]/80 pl-9 pr-3 py-2 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter reports by monitored area"
          value={selectedAreaId}
          onChange={(e) => setSelectedAreaId(e.target.value)}
          className="rounded border border-[#F5EFE2]/15 bg-[#080B09] px-3 py-2 text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
        >
          <option value="all">All Monitored Areas ({areas.length})</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Records List */}
      <div className="ts-scroll flex-1 overflow-y-auto p-5 space-y-2.5">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#9BA69B]">
            No investigation records match the active filter.
          </p>
        ) : (
          filtered.map((item) => {
            const area = areaMap.get(item.areaId);
            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9BA69B]">
                    <span className="font-mono-tech text-[#A7D66D]">{item.id}</span>
                    <span>·</span>
                    <span>{area?.name ?? item.areaId}</span>
                    <span>·</span>
                    <span className="font-mono-tech">{item.latestObservationDate}</span>
                    <span>·</span>
                    <span>{STATUS_LABELS[item.status]}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#F5EFE2]">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-[#9BA69B]">
                    {getSubCategoryLabel(item)} · {item.satelliteSource} · {item.confidencePct}% confidence
                    {item.isSampleIndicator ? ' · Sample Baseline Indicator' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenInvestigation(item)}
                    className="rounded border border-[#F5EFE2]/18 px-3 py-1.5 text-xs font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D]"
                  >
                    Open Record
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAnomalyPdf(item, area)}
                    className="flex items-center gap-1.5 rounded border border-[#A7D66D]/45 bg-[#A7D66D]/12 px-3 py-1.5 text-xs font-medium text-[#A7D66D] hover:bg-[#A7D66D]/20"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    PDF
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
