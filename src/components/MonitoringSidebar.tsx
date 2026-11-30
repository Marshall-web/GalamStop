import areaCalc from '@turf/area';
import {
  Activity,
  Bookmark,
  Check,
  Crosshair,
  Edit3,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ActivityLogEntry,
  AnomalyRecord,
  GeoPolygon,
  GeocodeResult,
  MonitoredArea,
  ProcessingJob,
  SatelliteSource,
} from '../types/terrascope';

type SidebarTab = 'areas' | 'add' | 'activity' | 'saved';

interface MonitoringSidebarProps {
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  activity: ActivityLogEntry[];
  activeJobs: Record<string, ProcessingJob>;
  selectedAreaId: string | null;
  onSelectArea: (areaId: string) => void;
  onRenameArea: (areaId: string, name: string) => Promise<void>;
  onToggleAreaStatus: (areaId: string, nextStatus: 'active' | 'paused') => Promise<void>;
  onToggleAreaSaved: (areaId: string, saved: boolean) => Promise<void>;
  onDeleteArea: (areaId: string) => Promise<void>;
  onRunAnalysis: (areaId: string) => Promise<void>;
  onCreateArea: (payload: {
    name: string;
    locationLabel: string;
    country: string;
    region: string;
    primarySource: SatelliteSource;
    geometry: GeoPolygon;
  }) => Promise<void>;
  onFlyTo: (target: {
    center?: [number, number];
    bbox?: [number, number, number, number];
    zoom?: number;
  }) => void;
  isDrawingArea: boolean;
  onSetDrawingMode: (drawing: boolean) => void;
  drawingPoints: [number, number][];
  onUndoDrawingPoint: () => void;
  onClearDrawingPoints: () => void;
}

function makeBoxPolygon(center: [number, number], halfSpanDeg = 0.08): GeoPolygon {
  const [lng, lat] = center;
  const minLng = Math.max(-179.9, lng - halfSpanDeg);
  const maxLng = Math.min(179.9, lng + halfSpanDeg);
  const minLat = Math.max(-85, lat - halfSpanDeg * 0.8);
  const maxLat = Math.min(85, lat + halfSpanDeg * 0.8);
  return {
    type: 'Polygon',
    coordinates: [
      [
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat],
      ],
    ],
  };
}

export function MonitoringSidebar({
  areas,
  anomalies,
  activity,
  activeJobs,
  selectedAreaId,
  onSelectArea,
  onRenameArea,
  onToggleAreaStatus,
  onToggleAreaSaved,
  onDeleteArea,
  onRunAnalysis,
  onCreateArea,
  onFlyTo,
  isDrawingArea,
  onSetDrawingMode,
  drawingPoints,
  onUndoDrawingPoint,
  onClearDrawingPoints,
}: MonitoringSidebarProps) {
  const [tab, setTab] = useState<SidebarTab>('areas');
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Add Area state
  const [addMethod, setAddMethod] = useState<'name' | 'coords' | 'draw'>('name');
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [candidatePolygon, setCandidatePolygon] = useState<GeoPolygon | null>(null);
  const [candidateLocation, setCandidateLocation] = useState({
    label: '',
    country: 'Custom AOI',
    region: 'Selected Region',
  });
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaSource, setNewAreaSource] = useState<SatelliteSource>('Sentinel-2 L2A');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const visibleAreas = tab === 'saved' ? areas.filter((a) => a.saved) : areas;

  const drawnPolygon: GeoPolygon | null =
    drawingPoints.length >= 3
      ? {
          type: 'Polygon',
          coordinates: [[...drawingPoints, drawingPoints[0]]],
        }
      : null;

  const activePolygon = addMethod === 'draw' ? drawnPolygon : candidatePolygon;
  const calculatedKm2 = activePolygon
    ? Math.round((areaCalc(activePolygon) / 1_000_000) * 100) / 100
    : 0;

  const handleGeocodeSearch = async () => {
    if (!searchText.trim()) return;
    setSearching(true);
    setCreateError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchText.trim())}`);
      const data = (await res.json()) as { results?: GeocodeResult[] };
      setSearchResults(data.results ?? []);
    } catch {
      setCreateError('Geographical search service temporarily unavailable.');
    } finally {
      setSearching(false);
    }
  };

  const handlePickGeocodeResult = (hit: GeocodeResult) => {
    const poly = hit.bbox
      ? ({
          type: 'Polygon',
          coordinates: [
            [
              [hit.bbox[0], hit.bbox[1]],
              [hit.bbox[2], hit.bbox[1]],
              [hit.bbox[2], hit.bbox[3]],
              [hit.bbox[0], hit.bbox[3]],
              [hit.bbox[0], hit.bbox[1]],
            ],
          ],
        } as GeoPolygon)
      : makeBoxPolygon(hit.center, 0.08);

    // Clamp overly large country-level bboxes to a sensible watershed study box around center
    const km2 = areaCalc(poly) / 1_000_000;
    const finalPoly = km2 > 18000 ? makeBoxPolygon(hit.center, 0.14) : poly;

    setCandidatePolygon(finalPoly);
    setCandidateLocation({
      label: hit.displayName.slice(0, 90),
      country: hit.country ?? 'Custom AOI',
      region: hit.name,
    });
    if (!newAreaName.trim()) {
      setNewAreaName(`${hit.name} Monitoring Zone`);
    }
    onFlyTo({ center: hit.center, zoom: 11.2 });
    setSearchResults([]);
  };

  const handleApplyCoords = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 85 ||
      Math.abs(lng) > 180
    ) {
      setCreateError('Enter valid latitude (-85 to 85) and longitude (-180 to 180).');
      return;
    }
    setCreateError(null);
    const poly = makeBoxPolygon([lng, lat], 0.08);
    setCandidatePolygon(poly);
    setCandidateLocation({
      label: `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
      country: 'Coordinate AOI',
      region: `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`,
    });
    if (!newAreaName.trim()) {
      setNewAreaName(`Sector ${lat.toFixed(2)}°, ${lng.toFixed(2)}°`);
    }
    onFlyTo({ center: [lng, lat], zoom: 11.4 });
  };

  const handleSaveNewArea = async () => {
    if (!activePolygon) {
      setCreateError('Select a location or draw at least 3 boundary vertices on the map.');
      return;
    }
    if (!newAreaName.trim()) {
      setCreateError('Provide a monitoring name for this area.');
      return;
    }
    if (calculatedKm2 > 25000) {
      setCreateError('Boundary exceeds the 25,000 km² processing capacity limit.');
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      await onCreateArea({
        name: newAreaName.trim(),
        locationLabel: candidateLocation.label || `${calculatedKm2.toFixed(1)} km² custom polygon`,
        country: candidateLocation.country,
        region: candidateLocation.region,
        primarySource: newAreaSource,
        geometry: activePolygon,
      });
      setNewAreaName('');
      setCandidatePolygon(null);
      onClearDrawingPoints();
      onSetDrawingMode(false);
      setTab('areas');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to save area.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <aside
      aria-label="Monitoring Workspace"
      className="pointer-events-auto flex h-full w-full flex-col rounded-lg border border-[#F5EFE2]/12 bg-[#111713]/88 backdrop-blur-xl shadow-2xl overflow-hidden"
    >
      <div className="border-b border-[#F5EFE2]/10 px-4 pt-3.5 pb-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9BA69B]">
            Monitoring
          </h2>
          <button
            type="button"
            onClick={() => {
              setTab('add');
            }}
            className="flex items-center gap-1 text-[11px] font-medium text-[#A7D66D] hover:text-[#F5EFE2] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add New Area
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1 rounded-md bg-[#080B09]/65 p-1">
          {(
            [
              { id: 'areas', label: 'My Areas' },
              { id: 'add', label: 'Add' },
              { id: 'activity', label: 'Activity' },
              { id: 'saved', label: 'Saved' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id !== 'add' && isDrawingArea) {
                  onSetDrawingMode(false);
                }
              }}
              className={`rounded py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#111713] text-[#F5EFE2] shadow-sm'
                  : 'text-[#9BA69B] hover:text-[#F5EFE2]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ts-scroll flex-1 overflow-y-auto p-3 space-y-2.5">
        {(tab === 'areas' || tab === 'saved') && (
          <>
            {visibleAreas.length === 0 ? (
              <div className="rounded-md border border-[#F5EFE2]/10 bg-[#080B09]/40 p-4 text-center">
                <p className="text-xs text-[#9BA69B]">
                  {tab === 'saved'
                    ? 'No saved locations yet. Bookmark an area to keep it pinned here.'
                    : 'No monitored areas configured.'}
                </p>
              </div>
            ) : (
              visibleAreas.map((area) => {
                const isSelected = area.id === selectedAreaId;
                const areaAnomalies = anomalies.filter((a) => a.areaId === area.id);
                const job = activeJobs[area.id];
                const isEditing = editingAreaId === area.id;

                return (
                  <div
                    key={area.id}
                    className={`rounded-md border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#A7D66D]/55 bg-[#A7D66D]/[0.07]'
                        : 'border-[#F5EFE2]/10 bg-[#080B09]/45 hover:border-[#F5EFE2]/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="w-full rounded border border-[#A7D66D]/50 bg-[#080B09] px-2 py-1 text-xs text-[#F5EFE2] focus:outline-none"
                              aria-label="Rename monitored area"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (editingName.trim()) {
                                  await onRenameArea(area.id, editingName.trim());
                                }
                                setEditingAreaId(null);
                              }}
                              className="rounded p-1 text-[#A7D66D] hover:bg-[#A7D66D]/15"
                              aria-label="Confirm rename"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAreaId(null)}
                              className="rounded p-1 text-[#9BA69B] hover:text-[#F5EFE2]"
                              aria-label="Cancel rename"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectArea(area.id)}
                            className="w-full text-left focus:outline-none"
                          >
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#F5EFE2]">
                                {area.name}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[#9BA69B]">
                              {area.locationLabel}
                            </p>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleAreaSaved(area.id, !area.saved)}
                          title={area.saved ? 'Remove from Saved Locations' : 'Save Location'}
                          className={`rounded p-1.5 transition-colors ${
                            area.saved
                              ? 'text-[#E7AD4B]'
                              : 'text-[#9BA69B]/60 hover:text-[#F5EFE2]'
                          }`}
                          aria-label="Toggle saved location"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Clean unboxed metadata row */}
                    <button
                      type="button"
                      onClick={() => onSelectArea(area.id)}
                      className="mt-2.5 w-full text-left"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#9BA69B]">
                        <span className="font-mono-tech text-[#F5EFE2]/90">
                          {area.areaKm2.toFixed(1)} km²
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            area.status === 'active' ? 'text-[#A7D66D]' : 'text-[#E7AD4B]'
                          }
                        >
                          {area.status === 'active' ? 'Active' : 'Paused'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tech">
                          {areaAnomalies.length} {areaAnomalies.length === 1 ? 'anomaly' : 'anomalies'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[#9BA69B]">
                        <span>
                          Last pass:{' '}
                          <span className="font-mono-tech text-[#F5EFE2]/80">
                            {area.lastObservationDate ?? 'Pending scan'}
                          </span>
                        </span>
                        {area.isSampleBaseline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#E7AD4B]/90">Sample baseline</span>
                          </>
                        )}
                      </div>
                    </button>

                    {/* Active satellite pipeline job status */}
                    {job && job.stage !== 'Analysis complete' && job.stage !== 'Failed' && (
                      <div className="mt-2.5 rounded border border-[#A7D66D]/25 bg-[#080B09]/70 p-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#A7D66D] font-medium">{job.stage}</span>
                          <span className="font-mono-tech text-[#9BA69B]">{job.progressPct}%</span>
                        </div>
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#F5EFE2]/10">
                          <div
                            className="h-full bg-[#A7D66D] transition-all duration-300"
                            style={{ width: `${job.progressPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] text-[#9BA69B] leading-snug">{job.message}</p>
                      </div>
                    )}

                    {job && (job.stage === 'Analysis complete' || job.stage === 'Failed') && (
                      <p
                        className={`mt-2 text-[11px] leading-snug ${
                          job.stage === 'Failed' ? 'text-[#D96B62]' : 'text-[#A7D66D]'
                        }`}
                      >
                        {job.message}
                      </p>
                    )}

                    {/* Action toolbar */}
                    <div className="mt-2.5 flex items-center justify-between border-t border-[#F5EFE2]/8 pt-2">
                      <button
                        type="button"
                        onClick={() => onRunAnalysis(area.id)}
                        disabled={
                          area.status === 'paused' ||
                          (Boolean(job) &&
                            job.stage !== 'Analysis complete' &&
                            job.stage !== 'Failed')
                        }
                        className="flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium text-[#A7D66D] hover:bg-[#A7D66D]/12 disabled:opacity-40 transition-colors"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Scan STAC Imagery
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAreaId(area.id);
                            setEditingName(area.name);
                          }}
                          title="Rename area"
                          className="rounded p-1.5 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
                          aria-label="Rename area"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleAreaStatus(
                              area.id,
                              area.status === 'active' ? 'paused' : 'active',
                            )
                          }
                          title={area.status === 'active' ? 'Pause monitoring' : 'Resume monitoring'}
                          className="rounded p-1.5 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
                          aria-label={area.status === 'active' ? 'Pause monitoring' : 'Resume monitoring'}
                        >
                          {area.status === 'active' ? (
                            <Pause className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteArea(area.id)}
                          title="Remove monitored area"
                          className="rounded p-1.5 text-[#9BA69B] hover:bg-[#D96B62]/15 hover:text-[#D96B62]"
                          aria-label="Remove monitored area"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {tab === 'add' && (
          <div className="space-y-3 p-1">
            <div>
              <p className="text-xs font-semibold text-[#F5EFE2]">Define Monitoring Boundary</p>
              <p className="mt-0.5 text-[11px] text-[#9BA69B]">
                Select by place name, geographic coordinates, or draw directly on the satellite viewer.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-md bg-[#080B09]/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setAddMethod('name');
                  onSetDrawingMode(false);
                }}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  addMethod === 'name'
                    ? 'bg-[#111713] text-[#F5EFE2]'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                Place Name
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMethod('coords');
                  onSetDrawingMode(false);
                }}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  addMethod === 'coords'
                    ? 'bg-[#111713] text-[#F5EFE2]'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                Lat / Lng
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMethod('draw');
                  onSetDrawingMode(true);
                }}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  addMethod === 'draw'
                    ? 'bg-[#A7D66D]/20 text-[#A7D66D]'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                Draw Polygon
              </button>
            </div>

            {addMethod === 'name' && (
              <div className="space-y-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleGeocodeSearch();
                    }}
                    placeholder="Country, river, district..."
                    className="flex-1 rounded border border-[#F5EFE2]/15 bg-[#080B09]/80 px-2.5 py-2 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGeocodeSearch}
                    disabled={searching}
                    className="rounded border border-[#F5EFE2]/15 bg-[#111713] px-3 text-xs text-[#F5EFE2] hover:border-[#A7D66D]/60"
                    aria-label="Search location"
                  >
                    <Search className="h-3.5 w-3.5" />
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <div className="max-h-40 overflow-y-auto rounded border border-[#F5EFE2]/12 bg-[#080B09]/95 divide-y divide-[#F5EFE2]/8">
                    {searchResults.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => handlePickGeocodeResult(hit)}
                        className="w-full px-3 py-2 text-left hover:bg-[#A7D66D]/10 transition-colors"
                      >
                        <p className="text-xs font-medium text-[#F5EFE2]">{hit.name}</p>
                        <p className="truncate text-[10px] text-[#9BA69B]">{hit.displayName}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {addMethod === 'coords' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    placeholder="Latitude (e.g. 5.44)"
                    className="rounded border border-[#F5EFE2]/15 bg-[#080B09]/80 px-2.5 py-2 font-mono-tech text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D]/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    placeholder="Longitude (e.g. -1.62)"
                    className="rounded border border-[#F5EFE2]/15 bg-[#080B09]/80 px-2.5 py-2 font-mono-tech text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D]/60 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoords}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-[#F5EFE2]/18 bg-[#080B09]/70 py-2 text-xs font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60"
                >
                  <Crosshair className="h-3.5 w-3.5 text-[#A7D66D]" />
                  Center & Generate Study Bounds
                </button>
              </div>
            )}

            {addMethod === 'draw' && (
              <div className="rounded-md border border-[#A7D66D]/30 bg-[#080B09]/65 p-2.5 space-y-2">
                <p className="text-[11px] text-[#F5EFE2]/90">
                  Click points on the satellite map to trace your monitoring boundary.
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#9BA69B]">
                  <span className="font-mono-tech">{drawingPoints.length} vertices</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onUndoDrawingPoint}
                      disabled={drawingPoints.length === 0}
                      className="text-[#F5EFE2]/80 hover:text-[#F5EFE2] disabled:opacity-40"
                    >
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={onClearDrawingPoints}
                      disabled={drawingPoints.length === 0}
                      className="text-[#D96B62] hover:opacity-80 disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activePolygon && (
              <div className="rounded border border-[#A7D66D]/30 bg-[#A7D66D]/8 px-3 py-2 text-[11px]">
                <div className="flex items-center justify-between text-[#F5EFE2]">
                  <span>Calculated Area</span>
                  <span className="font-mono-tech font-semibold text-[#A7D66D]">
                    {calculatedKm2.toFixed(2)} km²
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-[#9BA69B]">
                  Processing limit: 25,000 km² per monitoring zone
                </p>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <label className="block text-[11px] font-medium text-[#9BA69B]">
                Monitoring Area Name
                <input
                  type="text"
                  value={newAreaName}
                  onChange={(e) => setNewAreaName(e.target.value)}
                  placeholder="e.g. Upper Ankobra Watershed"
                  className="mt-1 w-full rounded border border-[#F5EFE2]/15 bg-[#080B09]/80 px-2.5 py-2 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D]/60 focus:outline-none"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#9BA69B]">
                Primary Satellite Constellation
                <select
                  value={newAreaSource}
                  onChange={(e) => setNewAreaSource(e.target.value as SatelliteSource)}
                  className="mt-1 w-full rounded border border-[#F5EFE2]/15 bg-[#080B09] px-2.5 py-2 text-xs text-[#F5EFE2] focus:border-[#A7D66D]/60 focus:outline-none"
                >
                  <option value="Sentinel-2 L2A">Sentinel-2 L2A (10m Optical)</option>
                  <option value="Landsat 8/9 C2L2">Landsat 8/9 C2L2 (30m Thermal/Optical)</option>
                  <option value="Sentinel-1 SAR">Sentinel-1 SAR (All-Weather Radar)</option>
                </select>
              </label>
            </div>

            {createError && <p className="text-[11px] text-[#D96B62]">{createError}</p>}

            <button
              type="button"
              onClick={handleSaveNewArea}
              disabled={creating || !activePolygon}
              className="w-full rounded bg-[#A7D66D] py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#080B09] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {creating ? 'Saving Area...' : 'Confirm & Monitor Area'}
            </button>
          </div>
        )}

        {tab === 'activity' && (
          <div className="space-y-2 p-1">
            {activity.map((entry) => (
              <div
                key={entry.id}
                className="rounded border border-[#F5EFE2]/10 bg-[#080B09]/45 p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] text-[#9BA69B]">
                  <span className="flex items-center gap-1.5 font-medium text-[#F5EFE2]/85">
                    <Activity className="h-3 w-3 text-[#A7D66D]" />
                    {entry.areaName}
                  </span>
                  <span className="font-mono-tech">{entry.timestamp.slice(0, 10)}</span>
                </div>
                <p className="mt-1 text-xs text-[#9BA69B] leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
