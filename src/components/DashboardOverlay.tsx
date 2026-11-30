import {
  ArrowUpRight,
  Download,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ActivityLogEntry,
  AnomalyRecord,
  MonitoredArea,
  MonitoringCategory,
  ProcessingJob,
  SatelliteObservation,
} from '../types/terrascope';
import { STATUS_LABELS } from '../types/terrascope';
import { getSubCategoryLabel, triggerCsvDownload } from '../utils/reportExport';

interface DashboardOverlayProps {
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  observations: SatelliteObservation[];
  activity: ActivityLogEntry[];
  activeJobs: Record<string, ProcessingJob>;
  onSelectAreaOnMap: (areaId: string) => void;
  onSelectAnomalyOnMap: (anomaly: AnomalyRecord) => void;
  onOpenInvestigation: (anomaly: AnomalyRecord) => void;
  onRunAnalysis: (areaId: string) => Promise<void>;
  onRefreshWorkspace: () => Promise<void>;
  onClose: () => void;
}

type LedgerTab = 'anomalies' | 'areas' | 'observations' | 'activity';

export function DashboardOverlay({
  areas,
  anomalies,
  observations,
  activity,
  activeJobs,
  onSelectAreaOnMap,
  onSelectAnomalyOnMap,
  onOpenInvestigation,
  onRunAnalysis,
  onRefreshWorkspace,
  onClose,
}: DashboardOverlayProps) {
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MonitoringCategory>('all');
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('anomalies');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [hoveredObsId, setHoveredObsId] = useState<string | null>(null);

  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  const scopedAreas = useMemo(
    () => (selectedAreaId === 'all' ? areas : areas.filter((a) => a.id === selectedAreaId)),
    [areas, selectedAreaId],
  );

  const scopedAnomalies = useMemo(() => {
    return anomalies.filter((a) => {
      if (selectedAreaId !== 'all' && a.areaId !== selectedAreaId) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [anomalies, selectedAreaId, categoryFilter]);

  const scopedObservations = useMemo(() => {
    return observations
      .filter((o) => (selectedAreaId === 'all' ? true : o.areaId === selectedAreaId))
      .slice()
      .sort((a, b) => a.acquisitionDate.localeCompare(b.acquisitionDate));
  }, [observations, selectedAreaId]);

  const scopedActivity = useMemo(() => {
    return activity.filter((e) => (selectedAreaId === 'all' ? true : e.areaId === selectedAreaId));
  }, [activity, selectedAreaId]);

  // Derived real metrics
  const totalKm2 = scopedAreas.reduce((sum, a) => sum + a.areaKm2, 0);
  const activeAreasCount = scopedAreas.filter((a) => a.status === 'active').length;
  const pausedAreasCount = scopedAreas.filter((a) => a.status === 'paused').length;

  const highCount = scopedAnomalies.filter((a) => a.severity === 'high').length;
  const mediumCount = scopedAnomalies.filter((a) => a.severity === 'medium').length;
  const lowCount = scopedAnomalies.filter((a) => a.severity === 'low').length;

  const resolvedOrVerifiedCount = scopedAnomalies.filter(
    (a) => a.status === 'resolved' || a.status === 'verified_change',
  ).length;
  const liveStacObsCount = scopedObservations.filter((o) => o.isLiveStac).length;

  const avgCloudCover =
    scopedObservations.length > 0
      ? scopedObservations.reduce((sum, o) => sum + o.cloudCoverPct, 0) / scopedObservations.length
      : null;

  const totalAffectedHa = scopedAnomalies.reduce((sum, a) => sum + (a.affectedAreaHa ?? 0), 0);
  const totalAffectedRiverKm = scopedAnomalies.reduce(
    (sum, a) => sum + (a.affectedRiverKm ?? 0),
    0,
  );

  // Breakdown by subcategory for horizontal bar chart
  const subCategoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { label: string; category: MonitoringCategory; high: number; medium: number; low: number; total: number }
    >();
    for (const a of scopedAnomalies) {
      const label = getSubCategoryLabel(a);
      const entry = map.get(label) ?? {
        label,
        category: a.category,
        high: 0,
        medium: 0,
        low: 0,
        total: 0,
      };
      entry[a.severity] += 1;
      entry.total += 1;
      map.set(label, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [scopedAnomalies]);

  const maxSubCount = Math.max(1, ...subCategoryBreakdown.map((b) => b.total));

  // Filter active ledger rows by search query
  const q = searchQuery.trim().toLowerCase();
  const filteredAnomalies = scopedAnomalies.filter((a) => {
    if (!q) return true;
    return (
      a.id.toLowerCase().includes(q) ||
      a.title.toLowerCase().includes(q) ||
      getSubCategoryLabel(a).toLowerCase().includes(q) ||
      (areaMap.get(a.areaId)?.name.toLowerCase().includes(q) ?? false)
    );
  });

  const filteredAreas = scopedAreas.filter((a) => {
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.locationLabel.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q)
    );
  });

  const filteredObservations = scopedObservations
    .slice()
    .reverse()
    .filter((o) => {
      if (!q) return true;
      return (
        o.sceneId.toLowerCase().includes(q) ||
        o.source.toLowerCase().includes(q) ||
        (areaMap.get(o.areaId)?.name.toLowerCase().includes(q) ?? false)
      );
    });

  // SVG Spectral Timeline calculations
  const chartPoints = scopedObservations.slice(-10);
  const hoveredObs = chartPoints.find((o) => o.id === hoveredObsId) ?? chartPoints[chartPoints.length - 1] ?? null;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshWorkspace();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section
      aria-label="Environmental Intelligence Data Dashboard"
      className="pointer-events-auto fixed inset-x-3 top-16 bottom-3 z-30 mx-auto flex max-w-[1360px] flex-col rounded-xl border border-[#F5EFE2]/15 bg-[#111713]/95 backdrop-blur-xl shadow-2xl overflow-hidden md:inset-x-6 md:top-20 md:bottom-6"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5EFE2]/10 px-5 py-3.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A7D66D]">
            Environmental Data Tracker
          </p>
          <h2 className="mt-0.5 truncate text-base sm:text-lg font-semibold text-[#F5EFE2]">
            Observations, Anomalies & Watershed Telemetry
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Scope dashboard to monitored area"
            value={selectedAreaId}
            onChange={(e) => setSelectedAreaId(e.target.value)}
            className="rounded border border-[#F5EFE2]/15 bg-[#080B09] px-3 py-1.5 text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
          >
            <option value="all">All Monitored Areas ({areas.length})</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <div className="flex rounded border border-[#F5EFE2]/12 bg-[#080B09] p-0.5 text-[11px]">
            {(['all', 'land', 'river'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded px-2.5 py-1 capitalize transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#111713] text-[#F5EFE2] font-medium'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 rounded border border-[#F5EFE2]/15 bg-[#080B09]/70 px-3 py-1.5 text-xs text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D] whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() =>
              triggerCsvDownload(selectedAreaId === 'all' ? undefined : selectedAreaId)
            }
            className="flex items-center gap-1.5 rounded bg-[#A7D66D] px-3 py-1.5 text-xs font-semibold text-[#080B09] hover:opacity-90 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
            aria-label="Close data dashboard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Dashboard Content */}
      <div className="ts-scroll flex-1 overflow-y-auto p-5 space-y-5">
        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#9BA69B]">
              Monitored Coverage
            </p>
            <p className="font-mono-tech mt-1.5 text-2xl font-semibold text-[#F5EFE2]">
              {totalKm2.toFixed(1)}
              <span className="ml-1.5 text-xs font-normal text-[#9BA69B]">km²</span>
            </p>
            <p className="mt-1.5 text-[11px] text-[#9BA69B]">
              <span className="text-[#A7D66D]">{activeAreasCount} active</span>
              <span aria-hidden="true"> · </span>
              <span>{pausedAreasCount} paused</span>
            </p>
          </div>

          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#9BA69B]">
              Flagged Anomalies
            </p>
            <p className="font-mono-tech mt-1.5 text-2xl font-semibold text-[#F5EFE2]">
              {scopedAnomalies.length}
              <span className="ml-1.5 text-xs font-normal text-[#9BA69B]">records</span>
            </p>
            <p className="mt-1.5 font-mono-tech text-[11px] text-[#9BA69B]">
              <span className="text-[#D96B62]">{highCount} high</span>
              <span aria-hidden="true"> · </span>
              <span className="text-[#E7AD4B]">{mediumCount} med</span>
              <span aria-hidden="true"> · </span>
              <span className="text-[#A7D66D]">{lowCount} low</span>
            </p>
          </div>

          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#9BA69B]">
              Measured Disturbance
            </p>
            <p className="font-mono-tech mt-1.5 text-2xl font-semibold text-[#F5EFE2]">
              {totalAffectedHa.toFixed(1)}
              <span className="ml-1.5 text-xs font-normal text-[#9BA69B]">ha land</span>
            </p>
            <p className="mt-1.5 font-mono-tech text-[11px] text-[#9BA69B]">
              <span className="text-[#6BA4D9]">{totalAffectedRiverKm.toFixed(1)} km</span> river reach
              <span aria-hidden="true"> · </span>
              <span>{resolvedOrVerifiedCount} verified/resolved</span>
            </p>
          </div>

          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#9BA69B]">
              Satellite Passes Indexed
            </p>
            <p className="font-mono-tech mt-1.5 text-2xl font-semibold text-[#F5EFE2]">
              {scopedObservations.length}
              <span className="ml-1.5 text-xs font-normal text-[#9BA69B]">scenes</span>
            </p>
            <p className="mt-1.5 font-mono-tech text-[11px] text-[#9BA69B]">
              <span className="text-[#A7D66D]">{liveStacObsCount} live STAC</span>
              <span aria-hidden="true"> · </span>
              <span>
                {avgCloudCover !== null ? `${avgCloudCover.toFixed(1)}% avg cloud` : 'No cloud data'}
              </span>
            </p>
          </div>
        </div>

        {/* Analytical Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Indicator Breakdown */}
          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F5EFE2]">
                  Anomaly Breakdown by Indicator
                </h3>
                <span className="text-[11px] text-[#9BA69B]">
                  High / Medium / Low
                </span>
              </div>

              {subCategoryBreakdown.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#9BA69B]">
                  No anomaly detections recorded for the selected scope.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {subCategoryBreakdown.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate text-[#F5EFE2]/90">
                          {item.label}{' '}
                          <span className="text-[10px] text-[#9BA69B]">
                            ({item.category === 'land' ? 'Land' : 'River'})
                          </span>
                        </span>
                        <span className="font-mono-tech text-[11px] text-[#9BA69B] shrink-0 ml-2">
                          {item.total}
                        </span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-sm bg-[#111713]">
                        {item.high > 0 && (
                          <div
                            className="bg-[#D96B62]"
                            style={{ width: `${(item.high / maxSubCount) * 100}%` }}
                            title={`High: ${item.high}`}
                          />
                        )}
                        {item.medium > 0 && (
                          <div
                            className="bg-[#E7AD4B]"
                            style={{ width: `${(item.medium / maxSubCount) * 100}%` }}
                            title={`Medium: ${item.medium}`}
                          />
                        )}
                        {item.low > 0 && (
                          <div
                            className="bg-[#A7D66D]"
                            style={{ width: `${(item.low / maxSubCount) * 100}%` }}
                            title={`Low: ${item.low}`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4 border-t border-[#F5EFE2]/8 pt-3 text-[11px] text-[#9BA69B]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#D96B62]" /> High
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#E7AD4B]" /> Medium
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#A7D66D]" /> Low
              </span>
            </div>
          </div>

          {/* Chart 2: Spectral Index & Cloud Cover Telemetry */}
          <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F5EFE2]">
                Spectral Observation Series (NDVI / NDWI)
              </h3>
              {hoveredObs && (
                <span className="font-mono-tech text-[11px] text-[#A7D66D]">
                  {hoveredObs.acquisitionDate} · {hoveredObs.cloudCoverPct}% cloud
                </span>
              )}
            </div>

            {chartPoints.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-xs text-[#9BA69B]">
                  No indexed satellite passes yet for this area.
                </p>
                {selectedAreaId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => void onRunAnalysis(selectedAreaId)}
                    className="mt-3 rounded border border-[#A7D66D]/50 px-3 py-1.5 text-xs font-medium text-[#A7D66D] hover:bg-[#A7D66D]/12"
                  >
                    Scan STAC Imagery Now
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3">
                <svg
                  viewBox="0 0 460 150"
                  className="h-40 w-full overflow-visible"
                  role="img"
                  aria-label="NDVI and NDWI spectral trend across observations"
                >
                  {/* Horizontal calibration lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((val) => {
                    const y = 125 - val * 105;
                    return (
                      <g key={val}>
                        <line
                          x1={32}
                          y1={y}
                          x2={448}
                          y2={y}
                          stroke="rgba(245,239,226,0.08)"
                          strokeWidth="1"
                        />
                        <text
                          x={26}
                          y={y + 3}
                          textAnchor="end"
                          fill="#9BA69B"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {val.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Cloud cover bars */}
                  {chartPoints.map((obs, idx) => {
                    const x =
                      chartPoints.length === 1
                        ? 240
                        : 46 + (idx / (chartPoints.length - 1)) * 392;
                    const barHeight = Math.min(100, (obs.cloudCoverPct / 100) * 105);
                    return (
                      <rect
                        key={`cloud-${obs.id}`}
                        x={x - 6}
                        y={125 - barHeight}
                        width={12}
                        height={barHeight}
                        fill="rgba(231, 173, 75, 0.16)"
                        rx={1}
                      />
                    );
                  })}

                  {/* NDVI polyline */}
                  {chartPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#A7D66D"
                      strokeWidth="2"
                      points={chartPoints
                        .map((obs, idx) => {
                          const x = 46 + (idx / (chartPoints.length - 1)) * 392;
                          const clamped = Math.max(0, Math.min(1, obs.indices.ndviMean));
                          const y = 125 - clamped * 105;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {/* NDWI polyline */}
                  {chartPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#6BA4D9"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      points={chartPoints
                        .map((obs, idx) => {
                          const x = 46 + (idx / (chartPoints.length - 1)) * 392;
                          const clamped = Math.max(0, Math.min(1, obs.indices.ndwiMean));
                          const y = 125 - clamped * 105;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {/* Interactive nodes */}
                  {chartPoints.map((obs, idx) => {
                    const x =
                      chartPoints.length === 1
                        ? 240
                        : 46 + (idx / (chartPoints.length - 1)) * 392;
                    const ndviY = 125 - Math.max(0, Math.min(1, obs.indices.ndviMean)) * 105;
                    const ndwiY = 125 - Math.max(0, Math.min(1, obs.indices.ndwiMean)) * 105;
                    const isHovered = hoveredObs?.id === obs.id;

                    return (
                      <g
                        key={obs.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredObsId(obs.id)}
                        onClick={() => setHoveredObsId(obs.id)}
                      >
                        <circle
                          cx={x}
                          cy={ndviY}
                          r={isHovered ? 5 : 3.5}
                          fill="#A7D66D"
                          stroke="#080B09"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={x}
                          cy={ndwiY}
                          r={isHovered ? 4.5 : 3}
                          fill="#6BA4D9"
                          stroke="#080B09"
                          strokeWidth="1.5"
                        />
                        <text
                          x={x}
                          y={142}
                          textAnchor="middle"
                          fill={isHovered ? '#F5EFE2' : '#9BA69B'}
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {obs.acquisitionDate.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {hoveredObs && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#F5EFE2]/8 pt-2 text-[11px] text-[#9BA69B]">
                    <span className="font-mono-tech truncate">
                      {hoveredObs.sceneId} · {hoveredObs.source}
                    </span>
                    <div className="flex items-center gap-3 font-mono-tech">
                      <span className="text-[#A7D66D]">
                        NDVI {hoveredObs.indices.ndviMean.toFixed(2)}
                      </span>
                      <span className="text-[#6BA4D9]">
                        NDWI {hoveredObs.indices.ndwiMean.toFixed(2)}
                      </span>
                      <span className="text-[#E7AD4B]">
                        Cloud {hoveredObs.cloudCoverPct}%
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* High-Density Data Ledger */}
        <div className="rounded-lg border border-[#F5EFE2]/10 bg-[#080B09]/60 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5EFE2]/10 px-4 py-3">
            <div className="flex items-center gap-1 rounded bg-[#111713] p-1 text-xs">
              {(
                [
                  { id: 'anomalies', label: `Anomalies (${filteredAnomalies.length})` },
                  { id: 'areas', label: `Monitored Areas (${filteredAreas.length})` },
                  { id: 'observations', label: `Satellite Scenes (${filteredObservations.length})` },
                  { id: 'activity', label: `Activity Log (${scopedActivity.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLedgerTab(t.id)}
                  className={`rounded px-3 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    ledgerTab === t.id
                      ? 'bg-[#A7D66D] text-[#080B09] font-semibold'
                      : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9BA69B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter records..."
                className="w-full rounded border border-[#F5EFE2]/15 bg-[#111713] pl-8 pr-3 py-1.5 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {ledgerTab === 'anomalies' && (
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F5EFE2]/10 text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
                    <th className="px-4 py-2.5 font-medium">ID</th>
                    <th className="px-4 py-2.5 font-medium">Indicator & Title</th>
                    <th className="px-4 py-2.5 font-medium">Monitored Area</th>
                    <th className="px-4 py-2.5 font-medium">Severity</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium text-right">Extent</th>
                    <th className="px-4 py-2.5 font-medium text-right">Conf.</th>
                    <th className="px-4 py-2.5 font-medium text-right">Latest Pass</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EFE2]/8">
                  {filteredAnomalies.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-[#9BA69B]">
                        No anomaly records match the active filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAnomalies.map((item) => {
                      const area = areaMap.get(item.areaId);
                      const sevColor =
                        item.severity === 'high'
                          ? 'text-[#D96B62]'
                          : item.severity === 'medium'
                            ? 'text-[#E7AD4B]'
                            : 'text-[#A7D66D]';
                      return (
                        <tr key={item.id} className="hover:bg-[#F5EFE2]/[0.03] transition-colors">
                          <td className="px-4 py-2.5 font-mono-tech text-[#A7D66D] whitespace-nowrap">
                            {item.id}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-[#F5EFE2]">{item.title}</p>
                            <p className="text-[11px] text-[#9BA69B]">
                              {getSubCategoryLabel(item)}
                              {item.isSampleIndicator ? ' · Sample baseline' : ''}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-[#9BA69B] whitespace-nowrap">
                            {area?.name ?? item.areaId}
                          </td>
                          <td className={`px-4 py-2.5 font-medium capitalize whitespace-nowrap ${sevColor}`}>
                            {item.severity}
                          </td>
                          <td className="px-4 py-2.5 text-[#F5EFE2]/90 whitespace-nowrap">
                            {STATUS_LABELS[item.status]}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono-tech text-[#F5EFE2]/90 whitespace-nowrap">
                            {item.affectedAreaHa
                              ? `${item.affectedAreaHa} ha`
                              : item.affectedRiverKm
                                ? `${item.affectedRiverKm} km`
                                : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono-tech text-[#F5EFE2] whitespace-nowrap">
                            {item.confidencePct}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono-tech text-[#9BA69B] whitespace-nowrap">
                            {item.latestObservationDate}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectAnomalyOnMap(item)}
                                title="View on satellite map"
                                className="rounded border border-[#F5EFE2]/15 px-2 py-1 text-[11px] text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D]"
                              >
                                <MapPin className="inline h-3 w-3 mr-1" />
                                Map
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenInvestigation(item)}
                                className="rounded bg-[#A7D66D]/15 px-2.5 py-1 text-[11px] font-medium text-[#A7D66D] hover:bg-[#A7D66D]/25"
                              >
                                Investigate
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {ledgerTab === 'areas' && (
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F5EFE2]/10 text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
                    <th className="px-4 py-2.5 font-medium">Monitored Area</th>
                    <th className="px-4 py-2.5 font-medium">Location</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Sensor</th>
                    <th className="px-4 py-2.5 font-medium text-right">Size (km²)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Last Pass</th>
                    <th className="px-4 py-2.5 font-medium text-right">Cloud %</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EFE2]/8">
                  {filteredAreas.map((area) => {
                    const job = activeJobs[area.id];
                    const busy =
                      Boolean(job) &&
                      job.stage !== 'Analysis complete' &&
                      job.stage !== 'Failed';
                    return (
                      <tr key={area.id} className="hover:bg-[#F5EFE2]/[0.03] transition-colors">
                        <td className="px-4 py-2.5 font-medium text-[#F5EFE2]">
                          {area.name}
                          {area.isSampleBaseline && (
                            <span className="ml-2 text-[10px] text-[#E7AD4B]">Sample</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-[#9BA69B]">{area.locationLabel}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={
                              area.status === 'active' ? 'text-[#A7D66D]' : 'text-[#E7AD4B]'
                            }
                          >
                            {area.status === 'active' ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[#9BA69B]">{area.primarySource}</td>
                        <td className="px-4 py-2.5 text-right font-mono-tech text-[#F5EFE2]">
                          {area.areaKm2.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-tech text-[#9BA69B]">
                          {area.lastObservationDate ?? 'Pending'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-tech text-[#9BA69B]">
                          {area.lastCloudCoverPct !== null ? `${area.lastCloudCoverPct}%` : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={area.status === 'paused' || busy}
                              onClick={() => void onRunAnalysis(area.id)}
                              className="rounded border border-[#A7D66D]/40 px-2.5 py-1 text-[11px] text-[#A7D66D] hover:bg-[#A7D66D]/15 disabled:opacity-40"
                            >
                              {busy ? `${job.progressPct}%` : 'Scan STAC'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectAreaOnMap(area.id)}
                              className="rounded border border-[#F5EFE2]/15 px-2.5 py-1 text-[11px] text-[#F5EFE2] hover:border-[#A7D66D]/60"
                            >
                              <ArrowUpRight className="inline h-3 w-3 mr-0.5" />
                              Focus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {ledgerTab === 'observations' && (
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F5EFE2]/10 text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
                    <th className="px-4 py-2.5 font-medium">Scene ID</th>
                    <th className="px-4 py-2.5 font-medium">Area</th>
                    <th className="px-4 py-2.5 font-medium">Source</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium text-right">Res.</th>
                    <th className="px-4 py-2.5 font-medium text-right">Cloud</th>
                    <th className="px-4 py-2.5 font-medium">Origin</th>
                    <th className="px-4 py-2.5 font-medium text-right">Catalog</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EFE2]/8">
                  {filteredObservations.map((obs) => (
                    <tr key={obs.id} className="hover:bg-[#F5EFE2]/[0.03] transition-colors">
                      <td className="px-4 py-2.5 font-mono-tech text-[11px] text-[#F5EFE2]">
                        <div className="flex items-center gap-2.5">
                          {obs.thumbnailUrl && (
                            <img
                              src={obs.thumbnailUrl}
                              alt={`Scene ${obs.sceneId}`}
                              referrerPolicy="no-referrer"
                              className="h-7 w-7 rounded object-cover bg-[#111713]"
                            />
                          )}
                          <span className="truncate max-w-[230px]">{obs.sceneId}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[#9BA69B]">
                        {areaMap.get(obs.areaId)?.name ?? obs.areaId}
                      </td>
                      <td className="px-4 py-2.5 text-[#F5EFE2]/90">{obs.source}</td>
                      <td className="px-4 py-2.5 font-mono-tech text-[#F5EFE2]">
                        {obs.acquisitionDate}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tech text-[#9BA69B]">
                        {obs.resolutionMeters}m
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tech text-[#E7AD4B]">
                        {obs.cloudCoverPct}%
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={obs.isLiveStac ? 'text-[#A7D66D]' : 'text-[#9BA69B]'}>
                          {obs.isLiveStac ? 'Live STAC' : 'Baseline'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {obs.stacSelfUrl ? (
                          <a
                            href={obs.stacSelfUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#A7D66D] hover:underline"
                          >
                            STAC JSON
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#9BA69B]/60">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {ledgerTab === 'activity' && (
              <div className="divide-y divide-[#F5EFE2]/8">
                {scopedActivity.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-[#9BA69B]">
                    No activity recorded yet for this selection.
                  </p>
                ) : (
                  scopedActivity.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-[#F5EFE2]/[0.03]"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#A7D66D]">{entry.areaName}</span>
                        <span className="mx-2 text-[#9BA69B]">·</span>
                        <span className="text-[#F5EFE2]/90">{entry.summary}</span>
                      </div>
                      <span className="font-mono-tech text-[11px] text-[#9BA69B]">
                        {entry.timestamp.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
