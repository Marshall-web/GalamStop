import { ChevronDown, ChevronUp, Compass, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnomalyDetailDrawer } from './components/AnomalyDetailDrawer';
import { BottomRightControls } from './components/BottomRightControls';
import { DashboardOverlay } from './components/DashboardOverlay';
import { DiscoverOverlay } from './components/DiscoverOverlay';
import { EarthObservationMap } from './components/EarthObservationMap';
import { HeaderNav } from './components/HeaderNav';
import { HeroLanding } from './components/HeroLanding';
import { IntelligencePanel } from './components/IntelligencePanel';
import { InvestigationModal } from './components/InvestigationModal';
import { MonitoringSidebar } from './components/MonitoringSidebar';
import { ReportsOverlay } from './components/ReportsOverlay';
import type {
  AnomalyRecord,
  GeoPolygon,
  InvestigationStatus,
  MapLayerId,
  MonitoringCategory,
  NavSection,
  ProcessingJob,
  SatelliteSource,
  WorkspaceSnapshot,
} from './types/terrascope';

const INITIAL_OPERATOR = {
  name: 'Marshall N.',
  role: 'Lead Earth Observation Analyst',
  organization: 'TerraScope Environmental Observatory',
};

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [minLoaderElapsed, setMinLoaderElapsed] = useState(false);
  const [interfaceRevealed, setInterfaceRevealed] = useState(false);
  const [stacStatus, setStacStatus] = useState<'connected' | 'checking' | 'limited'>('checking');

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>('area-pra-corridor');
  const [selectedAnomalyId, setSelectedAnomalyId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | MonitoringCategory>('all');

  const [activeLayer, setActiveLayer] = useState<MapLayerId>('satellite');
  const [showHydroOverlay, setShowHydroOverlay] = useState(true);
  const [showPlaceLabels, setShowPlaceLabels] = useState(true);

  const [cursorCoords, setCursorCoords] = useState<[number, number]>([-1.622, 5.442]);
  const [mapZoom, setMapZoom] = useState(11.4);
  const [flyToTarget, setFlyToTarget] = useState<{
    center?: [number, number];
    bbox?: [number, number, number, number];
    zoom?: number;
    seq: number;
  } | null>(null);

  const [isDrawingArea, setIsDrawingArea] = useState(false);
  const [drawingPoints, setDrawingPoints] = useState<[number, number][]>([]);

  const [activeJobs, setActiveJobs] = useState<Record<string, ProcessingJob>>({});
  const pollingTimersRef = useRef<Record<string, number>>({});

  // Investigation / Comparison Modal state
  const [modalState, setModalState] = useState<{
    open: boolean;
    anomalyId: string | null;
    initialTab: 'evidence' | 'compare' | 'notes';
  }>({ open: false, anomalyId: null, initialTab: 'evidence' });

  // Mobile bottom sheet state (<= 820px)
  const [mobileSheet, setMobileSheet] = useState<'collapsed' | 'monitoring' | 'intelligence' | 'detail'>(
    'collapsed',
  );

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await fetch('/api/workspace');
      if (!res.ok) throw new Error('Workspace load error');
      const data = (await res.json()) as WorkspaceSnapshot;
      setWorkspace(data);
      setStacStatus('connected');
    } catch {
      setStacStatus('limited');
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();

    const minTimer = window.setTimeout(() => setMinLoaderElapsed(true), 650);
    // Hard safety timeout so loading veil never blocks indefinitely if tiles stall
    const failsafeTimer = window.setTimeout(() => {
      setMapReady(true);
      setMinLoaderElapsed(true);
    }, 2400);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(failsafeTimer);
      Object.values(pollingTimersRef.current).forEach((t) => window.clearInterval(t));
    };
  }, [loadWorkspace]);

  const isLoading = !(mapReady && minLoaderElapsed);

  useEffect(() => {
    if (!isLoading) {
      const t = window.setTimeout(() => setInterfaceRevealed(true), 60);
      return () => window.clearTimeout(t);
    }
  }, [isLoading]);

  const triggerFlyTo = useCallback(
    (target: { center?: [number, number]; bbox?: [number, number, number, number]; zoom?: number }) => {
      setFlyToTarget({ ...target, seq: Date.now() + Math.random() });
    },
    [],
  );

  const areas = workspace?.areas ?? [];
  const anomalies = workspace?.anomalies ?? [];
  const observations = workspace?.observations ?? [];
  const activity = workspace?.activity ?? [];
  const discovery = workspace?.discovery ?? [];

  const visibleAnomalies = useMemo(() => {
    return anomalies.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [anomalies, categoryFilter]);

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === selectedAreaId) ?? null,
    [areas, selectedAreaId],
  );

  const selectedAnomaly = useMemo(
    () => anomalies.find((a) => a.id === selectedAnomalyId) ?? null,
    [anomalies, selectedAnomalyId],
  );

  const modalAnomaly = useMemo(
    () => anomalies.find((a) => a.id === modalState.anomalyId) ?? null,
    [anomalies, modalState.anomalyId],
  );

  const handleSelectArea = useCallback(
    (areaId: string) => {
      setSelectedAreaId(areaId);
      setSelectedAnomalyId(null);
      const target = areas.find((a) => a.id === areaId);
      if (target) {
        triggerFlyTo({ bbox: target.bbox });
      }
      if (window.innerWidth <= 820) {
        setMobileSheet('intelligence');
      }
    },
    [areas, triggerFlyTo],
  );

  const handleSelectAnomaly = useCallback(
    (anomalyId: string) => {
      const hit = anomalies.find((a) => a.id === anomalyId);
      if (hit) {
        setSelectedAreaId(hit.areaId);
        setSelectedAnomalyId(anomalyId);
        if (activeSection === 'overview') {
          setActiveSection('monitor');
        }
        if (window.innerWidth <= 820) {
          setMobileSheet('detail');
        }
      }
    },
    [anomalies, activeSection],
  );

  const handleRenameArea = async (areaId: string, name: string) => {
    const res = await fetch(`/api/areas/${encodeURIComponent(areaId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.ok) await loadWorkspace();
  };

  const handleToggleAreaStatus = async (areaId: string, status: 'active' | 'paused') => {
    const res = await fetch(`/api/areas/${encodeURIComponent(areaId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await loadWorkspace();
  };

  const handleToggleAreaSaved = async (areaId: string, saved: boolean) => {
    const res = await fetch(`/api/areas/${encodeURIComponent(areaId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saved }),
    });
    if (res.ok) await loadWorkspace();
  };

  const handleDeleteArea = async (areaId: string) => {
    const res = await fetch(`/api/areas/${encodeURIComponent(areaId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      if (selectedAreaId === areaId) setSelectedAreaId(null);
      if (selectedAnomaly?.areaId === areaId) setSelectedAnomalyId(null);
      await loadWorkspace();
    }
  };

  const handleRunAnalysis = async (areaId: string) => {
    const res = await fetch(`/api/areas/${encodeURIComponent(areaId)}/analyze`, {
      method: 'POST',
    });
    if (!res.ok) return;
    const job = (await res.json()) as ProcessingJob;
    setActiveJobs((prev) => ({ ...prev, [areaId]: job }));

    if (pollingTimersRef.current[areaId]) {
      window.clearInterval(pollingTimersRef.current[areaId]);
    }

    pollingTimersRef.current[areaId] = window.setInterval(async () => {
      try {
        const pollRes = await fetch(`/api/jobs/${encodeURIComponent(job.id)}`);
        if (!pollRes.ok) return;
        const latest = (await pollRes.json()) as ProcessingJob;
        setActiveJobs((prev) => ({ ...prev, [areaId]: latest }));
        if (latest.stage === 'Analysis complete' || latest.stage === 'Failed') {
          window.clearInterval(pollingTimersRef.current[areaId]);
          delete pollingTimersRef.current[areaId];
          await loadWorkspace();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 550);
  };

  const handleCreateArea = async (payload: {
    name: string;
    locationLabel: string;
    country: string;
    region: string;
    primarySource: SatelliteSource;
    geometry: GeoPolygon;
  }) => {
    const res = await fetch('/api/areas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { id?: string; bbox?: [number, number, number, number]; error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Failed to save monitored area.');
    }
    await loadWorkspace();
    if (data.id) {
      setSelectedAreaId(data.id);
      if (data.bbox) triggerFlyTo({ bbox: data.bbox });
      void handleRunAnalysis(data.id);
    }
  };

  const handleUpdateAnomalyStatus = async (
    anomalyId: string,
    patch: {
      status?: InvestigationStatus;
      fieldVerificationStatus?: AnomalyRecord['fieldVerificationStatus'];
    },
  ) => {
    const res = await fetch(`/api/anomalies/${encodeURIComponent(anomalyId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) await loadWorkspace();
  };

  const handleAddNote = async (
    anomalyId: string,
    payload: { text: string; fieldVerificationResult?: string },
  ) => {
    const res = await fetch(`/api/anomalies/${encodeURIComponent(anomalyId)}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author: workspace?.operator.name ?? INITIAL_OPERATOR.name,
        ...payload,
      }),
    });
    if (res.ok) await loadWorkspace();
  };

  const handleAddAttachment = async (
    anomalyId: string,
    payload: {
      name: string;
      type: 'photograph' | 'document' | 'field_log';
      notes: string;
      dataUrl?: string;
    },
  ) => {
    const res = await fetch(`/api/anomalies/${encodeURIComponent(anomalyId)}/attachments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await loadWorkspace();
  };

  const isHeroMode = activeSection === 'overview';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#080B09] text-[#F5EFE2]">
      {/* Foundation: Full-Viewport Interactive Earth Observation Map */}
      <EarthObservationMap
        areas={areas}
        anomalies={visibleAnomalies}
        selectedAreaId={selectedAreaId}
        selectedAnomalyId={selectedAnomalyId}
        activeLayer={activeLayer}
        showHydroOverlay={showHydroOverlay}
        showPlaceLabels={showPlaceLabels}
        flyToTarget={flyToTarget}
        isDrawingArea={isDrawingArea}
        drawingPoints={drawingPoints}
        onAddDrawingPoint={(pt) => setDrawingPoints((prev) => [...prev, pt])}
        onSelectArea={handleSelectArea}
        onSelectAnomaly={handleSelectAnomaly}
        onCursorMove={(coords, z) => {
          setCursorCoords(coords);
          setMapZoom(z);
        }}
        onMapReady={() => setMapReady(true)}
        isHeroMode={isHeroMode}
      />

      {/* Loading Experience Overlay */}
      <div
        aria-hidden={!isLoading}
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080B09] transition-opacity duration-700 ${
          isLoading ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative flex items-center justify-center">
          <span className="ts-anomaly-pulse absolute h-8 w-8 rounded-full border border-[#A7D66D]/60 bg-[#A7D66D]/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#A7D66D]" />
        </div>
        <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.26em] text-[#9BA69B]">
          INITIALIZING EARTH OBSERVATION
        </p>
      </div>

      {/* Main Interface Shell (1.4s smooth opacity reveal) */}
      <div
        className={`pointer-events-none fixed inset-0 z-10 transition-opacity duration-[1500ms] ease-out ${
          interfaceRevealed ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <HeaderNav
          activeSection={activeSection}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            if (sec !== 'monitor') {
              setIsDrawingArea(false);
            }
          }}
          operator={workspace?.operator ?? INITIAL_OPERATOR}
          stacStatus={stacStatus}
        />

        {/* Hero Landing State */}
        {isHeroMode && (
          <HeroLanding
            visible={interfaceRevealed}
            onExplore={() => {
              setActiveSection('monitor');
              if (selectedArea) {
                triggerFlyTo({ bbox: selectedArea.bbox });
              }
            }}
          />
        )}

        {/* Desktop Monitoring Workspace (> 820px) */}
        {activeSection === 'monitor' && (
          <div className="hidden min-[821px]:block">
            {/* Left Floating Panel: MONITORING */}
            <div className="pointer-events-none fixed left-[calc(28*var(--u))] top-[calc(86*var(--u))] bottom-[calc(28*var(--u))] z-20 w-[315px] lg:w-[332px]">
              <MonitoringSidebar
                areas={areas}
                anomalies={anomalies}
                activity={activity}
                activeJobs={activeJobs}
                selectedAreaId={selectedAreaId}
                onSelectArea={handleSelectArea}
                onRenameArea={handleRenameArea}
                onToggleAreaStatus={handleToggleAreaStatus}
                onToggleAreaSaved={handleToggleAreaSaved}
                onDeleteArea={handleDeleteArea}
                onRunAnalysis={handleRunAnalysis}
                onCreateArea={handleCreateArea}
                onFlyTo={triggerFlyTo}
                isDrawingArea={isDrawingArea}
                onSetDrawingMode={setIsDrawingArea}
                drawingPoints={drawingPoints}
                onUndoDrawingPoint={() => setDrawingPoints((p) => p.slice(0, -1))}
                onClearDrawingPoints={() => setDrawingPoints([])}
              />
            </div>

            {/* Selected Anomaly Floating Investigation Summary */}
            {selectedAnomaly && (
              <div className="pointer-events-none fixed right-[364px] lg:right-[386px] top-[calc(86*var(--u))] z-20 w-[310px] lg:w-[330px]">
                <AnomalyDetailDrawer
                  anomaly={selectedAnomaly}
                  onClose={() => setSelectedAnomalyId(null)}
                  onViewOnMap={(a) => triggerFlyTo({ center: a.coordinates, zoom: 13.4 })}
                  onOpenInvestigation={(a) =>
                    setModalState({ open: true, anomalyId: a.id, initialTab: 'evidence' })
                  }
                />
              </div>
            )}

            {/* Right Floating Panel: ENVIRONMENTAL INTELLIGENCE */}
            <div className="pointer-events-none fixed right-[calc(28*var(--u))] top-[calc(86*var(--u))] bottom-[calc(84*var(--u))] z-20 w-[320px] lg:w-[342px]">
              <IntelligencePanel
                selectedArea={selectedArea}
                areas={areas}
                anomalies={anomalies}
                observations={observations}
                selectedAnomalyId={selectedAnomalyId}
                categoryFilter={categoryFilter}
                onCategoryFilterChange={setCategoryFilter}
                onSelectAnomaly={handleSelectAnomaly}
                onOpenComparison={() =>
                  setModalState({
                    open: true,
                    anomalyId: selectedAnomaly?.id ?? null,
                    initialTab: 'compare',
                  })
                }
              />
            </div>
          </div>
        )}

        {/* Mobile & Tablet Monitoring Bottom Sheet (<= 820px) */}
        {activeSection === 'monitor' && (
          <div className="min-[821px]:hidden">
            {/* Bottom switcher bar */}
            <div className="pointer-events-auto fixed inset-x-3 bottom-3 z-30 flex flex-col gap-2">
              {mobileSheet !== 'collapsed' && (
                <div className="h-[58vh] w-full overflow-hidden rounded-xl shadow-2xl">
                  {mobileSheet === 'monitoring' && (
                    <MonitoringSidebar
                      areas={areas}
                      anomalies={anomalies}
                      activity={activity}
                      activeJobs={activeJobs}
                      selectedAreaId={selectedAreaId}
                      onSelectArea={handleSelectArea}
                      onRenameArea={handleRenameArea}
                      onToggleAreaStatus={handleToggleAreaStatus}
                      onToggleAreaSaved={handleToggleAreaSaved}
                      onDeleteArea={handleDeleteArea}
                      onRunAnalysis={handleRunAnalysis}
                      onCreateArea={handleCreateArea}
                      onFlyTo={triggerFlyTo}
                      isDrawingArea={isDrawingArea}
                      onSetDrawingMode={setIsDrawingArea}
                      drawingPoints={drawingPoints}
                      onUndoDrawingPoint={() => setDrawingPoints((p) => p.slice(0, -1))}
                      onClearDrawingPoints={() => setDrawingPoints([])}
                    />
                  )}
                  {mobileSheet === 'intelligence' && (
                    <IntelligencePanel
                      selectedArea={selectedArea}
                      areas={areas}
                      anomalies={anomalies}
                      observations={observations}
                      selectedAnomalyId={selectedAnomalyId}
                      categoryFilter={categoryFilter}
                      onCategoryFilterChange={setCategoryFilter}
                      onSelectAnomaly={handleSelectAnomaly}
                      onOpenComparison={() =>
                        setModalState({
                          open: true,
                          anomalyId: selectedAnomaly?.id ?? null,
                          initialTab: 'compare',
                        })
                      }
                    />
                  )}
                  {mobileSheet === 'detail' && selectedAnomaly && (
                    <AnomalyDetailDrawer
                      anomaly={selectedAnomaly}
                      onClose={() => {
                        setSelectedAnomalyId(null);
                        setMobileSheet('intelligence');
                      }}
                      onViewOnMap={(a) => {
                        triggerFlyTo({ center: a.coordinates, zoom: 13.4 });
                        setMobileSheet('collapsed');
                      }}
                      onOpenInvestigation={(a) =>
                        setModalState({ open: true, anomalyId: a.id, initialTab: 'evidence' })
                      }
                    />
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F5EFE2]/15 bg-[#111713]/92 p-1.5 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheet((s) => (s === 'monitoring' ? 'collapsed' : 'monitoring'))
                  }
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 text-xs font-medium ${
                    mobileSheet === 'monitoring'
                      ? 'bg-[#A7D66D] text-[#080B09] font-semibold'
                      : 'text-[#F5EFE2]'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5" />
                  Monitoring
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheet((s) => (s === 'intelligence' ? 'collapsed' : 'intelligence'))
                  }
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 text-xs font-medium ${
                    mobileSheet === 'intelligence' || mobileSheet === 'detail'
                      ? 'bg-[#A7D66D] text-[#080B09] font-semibold'
                      : 'text-[#F5EFE2]'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Intelligence
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheet((s) => (s === 'collapsed' ? 'intelligence' : 'collapsed'))
                  }
                  aria-label="Toggle bottom sheet"
                  className="flex h-10 w-10 items-center justify-center rounded border border-[#F5EFE2]/15 text-[#F5EFE2]"
                >
                  {mobileSheet === 'collapsed' ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard Overlay */}
        {activeSection === 'dashboard' && (
          <DashboardOverlay
            areas={areas}
            anomalies={anomalies}
            observations={observations}
            activity={activity}
            activeJobs={activeJobs}
            onSelectAreaOnMap={(areaId) => {
              handleSelectArea(areaId);
              setActiveSection('monitor');
            }}
            onSelectAnomalyOnMap={(anomaly) => {
              handleSelectAnomaly(anomaly.id);
              triggerFlyTo({ center: anomaly.coordinates, zoom: 13.4 });
              setActiveSection('monitor');
            }}
            onOpenInvestigation={(anomaly) =>
              setModalState({ open: true, anomalyId: anomaly.id, initialTab: 'evidence' })
            }
            onRunAnalysis={handleRunAnalysis}
            onRefreshWorkspace={loadWorkspace}
            onClose={() => setActiveSection('monitor')}
          />
        )}

        {/* Discover Overlay */}
        {activeSection === 'discover' && (
          <DiscoverOverlay
            discovery={discovery}
            areas={areas}
            onFlyToLocation={(center, zoom) => {
              triggerFlyTo({ center, zoom });
              setActiveSection('monitor');
            }}
            onAddAreaFromDiscovery={async (payload) => {
              await handleCreateArea(payload);
              setActiveSection('monitor');
            }}
            onClose={() => setActiveSection('monitor')}
          />
        )}

        {/* Reports Archive Overlay */}
        {activeSection === 'reports' && (
          <ReportsOverlay
            areas={areas}
            anomalies={anomalies}
            onOpenInvestigation={(anomaly) =>
              setModalState({ open: true, anomalyId: anomaly.id, initialTab: 'evidence' })
            }
            onClose={() => setActiveSection('monitor')}
          />
        )}

        {/* Bottom-Right Map & Layer Controls (hidden on mobile monitor to avoid overlapping bottom sheet) */}
        <div className={activeSection === 'monitor' ? 'hidden min-[821px]:block' : 'block'}>
          <BottomRightControls
            activeLayer={activeLayer}
            onSelectLayer={setActiveLayer}
            showHydroOverlay={showHydroOverlay}
            onToggleHydroOverlay={() => setShowHydroOverlay((v) => !v)}
            showPlaceLabels={showPlaceLabels}
            onTogglePlaceLabels={() => setShowPlaceLabels((v) => !v)}
            cursorCoords={cursorCoords}
            mapZoom={mapZoom}
            isHeroMode={isHeroMode}
            onExploreLandClick={() => {
              if (isHeroMode) {
                setActiveSection('monitor');
              } else {
                setActiveLayer((prev) =>
                  prev === 'satellite'
                    ? 'ndvi'
                    : prev === 'ndvi'
                      ? 'water_swir'
                      : prev === 'water_swir'
                        ? 'terrain'
                        : 'satellite',
                );
              }
            }}
          />
        </div>
      </div>

      {/* Full Investigation & Historical Comparison Modal */}
      {modalState.open && (
        <InvestigationModal
          anomaly={modalAnomaly}
          area={
            modalAnomaly
              ? areas.find((a) => a.id === modalAnomaly.areaId) ?? selectedArea
              : selectedArea
          }
          initialTab={modalState.initialTab}
          onClose={() => setModalState((s) => ({ ...s, open: false }))}
          onUpdateStatus={handleUpdateAnomalyStatus}
          onAddNote={handleAddNote}
          onAddAttachment={handleAddAttachment}
        />
      )}
    </div>
  );
}
