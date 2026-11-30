import { Calendar, Eye, EyeOff, GripVertical, RefreshCw } from 'lucide-react';
import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { AnomalyRecord, MonitoredArea } from '../types/terrascope';

interface StacScene {
  sceneId: string;
  source: string;
  acquisitionDate: string;
  cloudCoverPct: number;
  resolutionMeters: number;
  thumbnailUrl?: string;
}

interface HistoricalComparisonViewProps {
  area: MonitoredArea | null;
  anomaly: AnomalyRecord | null;
}

type ComparisonSpectralMode = 'true_color' | 'ndvi' | 'swir';

function buildGibsTileUrl(date: string, mode: ComparisonSpectralMode): string {
  if (mode === 'ndvi') {
    return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_NDVI_8Day/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png`;
  }
  if (mode === 'swir') {
    return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_SurfaceReflectance_Bands721/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
  }
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
}

const PRESET_OBSERVATION_DATES = [
  '2025-05-15',
  '2025-11-18',
  '2026-04-12',
  '2026-06-14',
  '2026-09-10',
  '2026-10-16',
  '2026-11-18',
  '2026-11-24',
];

export function HistoricalComparisonView({ area, anomaly }: HistoricalComparisonViewProps) {
  const beforeContainerRef = useRef<HTMLDivElement | null>(null);
  const afterContainerRef = useRef<HTMLDivElement | null>(null);
  const beforeMapRef = useRef<maplibregl.Map | null>(null);
  const afterMapRef = useRef<maplibregl.Map | null>(null);
  const splitStageRef = useRef<HTMLDivElement | null>(null);

  const [beforeDate, setBeforeDate] = useState(
    anomaly?.previousObservationDate ?? '2026-06-14',
  );
  const [afterDate, setAfterDate] = useState(
    anomaly?.latestObservationDate ?? area?.lastObservationDate ?? '2026-11-24',
  );
  const [spectralMode, setSpectralMode] = useState<ComparisonSpectralMode>('true_color');
  const [showChangeOverlay, setShowChangeOverlay] = useState(true);
  const [sliderPct, setSliderPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  const [stacScenes, setStacScenes] = useState<StacScene[]>([]);
  const [loadingStac, setLoadingStac] = useState(false);
  const [stacError, setStacError] = useState<string | null>(null);

  const targetCenter: [number, number] =
    anomaly?.coordinates ?? area?.center ?? [-1.622, 5.442];

  // Query real Sentinel-2 & Landsat scenes for this AOI
  const fetchStacTimeline = async () => {
    const bbox = area?.bbox ?? [
      targetCenter[0] - 0.1,
      targetCenter[1] - 0.08,
      targetCenter[0] + 0.1,
      targetCenter[1] + 0.08,
    ];
    setLoadingStac(true);
    setStacError(null);
    try {
      const res = await fetch('/api/stac/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bbox,
          collections: ['sentinel-2-l2a', 'landsat-c2-l2'],
          maxCloudCover: 45,
          limit: 10,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        scenes: StacScene[];
        error?: string;
      };
      if (data.ok && data.scenes.length > 0) {
        setStacScenes(data.scenes);
      } else {
        setStacError(data.error ?? 'No low-cloud STAC scenes returned for current query.');
      }
    } catch {
      setStacError('Unable to reach STAC catalog.');
    } finally {
      setLoadingStac(false);
    }
  };

  useEffect(() => {
    void fetchStacTimeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area?.id, anomaly?.id]);

  // Initialize synchronized Before & After MapLibre instances
  useEffect(() => {
    if (!beforeContainerRef.current || !afterContainerRef.current) return;

    const makeStyle = (date: string, mode: ComparisonSpectralMode): maplibregl.StyleSpecification => ({
      version: 8,
      sources: {
        esriBase: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 18,
        },
        gibsDateLayer: {
          type: 'raster',
          tiles: [buildGibsTileUrl(date, mode)],
          tileSize: 256,
          maxzoom: 9,
        },
      },
      layers: [
        {
          id: 'base-sat',
          type: 'raster',
          source: 'esriBase',
          paint: {
            'raster-brightness-max': 0.88,
            'raster-contrast': 0.12,
          },
        },
        {
          id: 'gibs-overlay',
          type: 'raster',
          source: 'gibsDateLayer',
          paint: {
            'raster-opacity': mode === 'true_color' ? 0.65 : 0.78,
          },
        },
      ],
    });

    const zoomLevel = anomaly ? 11.2 : 9.6;

    const beforeMap = new maplibregl.Map({
      container: beforeContainerRef.current,
      center: targetCenter,
      zoom: zoomLevel,
      minZoom: 4,
      maxZoom: 15,
      attributionControl: false,
      style: makeStyle(beforeDate, spectralMode),
    });

    const afterMap = new maplibregl.Map({
      container: afterContainerRef.current,
      center: targetCenter,
      zoom: zoomLevel,
      minZoom: 4,
      maxZoom: 15,
      attributionControl: false,
      style: makeStyle(afterDate, spectralMode),
    });

    let syncing = false;
    const sync = (src: maplibregl.Map, dst: maplibregl.Map) => {
      if (syncing) return;
      syncing = true;
      dst.jumpTo({
        center: src.getCenter(),
        zoom: src.getZoom(),
        bearing: src.getBearing(),
        pitch: src.getPitch(),
      });
      syncing = false;
    };

    beforeMap.on('move', () => sync(beforeMap, afterMap));
    afterMap.on('move', () => sync(afterMap, beforeMap));

    const addOverlayGeometry = (map: maplibregl.Map) => {
      const features: GeoJSON.Feature[] = [];
      if (area) {
        features.push({ type: 'Feature', properties: { kind: 'area' }, geometry: area.geometry });
      }
      if (anomaly) {
        features.push({ type: 'Feature', properties: { kind: 'anomaly' }, geometry: anomaly.geometry });
      }

      map.addSource('cmp-overlay', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features },
      });

      map.addLayer({
        id: 'cmp-area-line',
        type: 'line',
        source: 'cmp-overlay',
        filter: ['==', ['get', 'kind'], 'area'],
        paint: { 'line-color': '#A7D66D', 'line-width': 1.5, 'line-opacity': 0.8 },
      });

      map.addLayer({
        id: 'cmp-anomaly-line',
        type: 'line',
        source: 'cmp-overlay',
        filter: ['==', ['get', 'kind'], 'anomaly'],
        paint: { 'line-color': '#E7AD4B', 'line-width': 2.5, 'line-opacity': 0.95 },
      });
    };

    beforeMap.on('load', () => addOverlayGeometry(beforeMap));
    afterMap.on('load', () => addOverlayGeometry(afterMap));

    beforeMapRef.current = beforeMap;
    afterMapRef.current = afterMap;

    return () => {
      beforeMap.remove();
      afterMap.remove();
      beforeMapRef.current = null;
      afterMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area?.id, anomaly?.id]);

  // Update date / spectral layer dynamically
  useEffect(() => {
    const updateLayer = (map: maplibregl.Map | null, date: string) => {
      if (!map || !map.isStyleLoaded()) return;
      const src = map.getSource('gibsDateLayer') as maplibregl.RasterTileSource | undefined;
      if (src && typeof src.setTiles === 'function') {
        src.setTiles([buildGibsTileUrl(date, spectralMode)]);
      }
      if (map.getLayer('gibs-overlay')) {
        map.setPaintProperty(
          'gibs-overlay',
          'raster-opacity',
          spectralMode === 'true_color' ? 0.65 : 0.78,
        );
      }
    };
    updateLayer(beforeMapRef.current, beforeDate);
    updateLayer(afterMapRef.current, afterDate);
  }, [beforeDate, afterDate, spectralMode]);

  // Toggle change highlight overlay
  useEffect(() => {
    for (const map of [beforeMapRef.current, afterMapRef.current]) {
      if (!map || !map.isStyleLoaded()) continue;
      if (map.getLayer('cmp-anomaly-line')) {
        map.setLayoutProperty(
          'cmp-anomaly-line',
          'visibility',
          showChangeOverlay ? 'visible' : 'none',
        );
      }
    }
  }, [showChangeOverlay]);

  const updateSliderFromClientX = (clientX: number) => {
    if (!splitStageRef.current) return;
    const rect = splitStageRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPct(Math.max(5, Math.min(95, pct)));
  };

  return (
    <div className="space-y-4">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#F5EFE2]/12 bg-[#080B09]/70 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[#9BA69B]">
            <Calendar className="h-3.5 w-3.5 text-[#A7D66D]" />
            <span>Before:</span>
            <input
              type="date"
              value={beforeDate}
              onChange={(e) => setBeforeDate(e.target.value)}
              className="rounded border border-[#F5EFE2]/15 bg-[#111713] px-2 py-1 font-mono-tech text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-[#9BA69B]">
            <span>After:</span>
            <input
              type="date"
              value={afterDate}
              onChange={(e) => setAfterDate(e.target.value)}
              className="rounded border border-[#F5EFE2]/15 bg-[#111713] px-2 py-1 font-mono-tech text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded bg-[#111713] p-0.5 text-[11px]">
            {(
              [
                { id: 'true_color', label: 'True Color' },
                { id: 'ndvi', label: 'NDVI' },
                { id: 'swir', label: 'SWIR 7-2-1' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSpectralMode(m.id)}
                className={`rounded px-2.5 py-1 transition-colors ${
                  spectralMode === m.id
                    ? 'bg-[#A7D66D] text-[#080B09] font-semibold'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowChangeOverlay((v) => !v)}
            className="flex items-center gap-1.5 rounded border border-[#F5EFE2]/15 bg-[#111713] px-2.5 py-1.5 text-[11px] text-[#F5EFE2] hover:border-[#A7D66D]/60"
          >
            {showChangeOverlay ? <Eye className="h-3.5 w-3.5 text-[#E7AD4B]" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showChangeOverlay ? 'Overlay On' : 'Overlay Off'}
          </button>
        </div>
      </div>

      {/* Split-screen satellite comparison viewport */}
      <div
        ref={splitStageRef}
        onPointerMove={(e) => {
          if (dragging) updateSliderFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
        className="relative h-[320px] sm:h-[400px] w-full overflow-hidden rounded-lg border border-[#F5EFE2]/15 bg-[#080B09] select-none"
      >
        {/* After Layer (Right / Base) */}
        <div ref={afterContainerRef} className="absolute inset-0 h-full w-full" />

        {/* Before Layer (Left / Clipped) */}
        <div
          className="absolute inset-0 h-full w-full"
          style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
        >
          <div ref={beforeContainerRef} className="h-full w-full" />
        </div>

        {/* Date & Sensor Attributions */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 rounded bg-[#080B09]/85 px-2.5 py-1.5 backdrop-blur-md border border-[#F5EFE2]/12">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">Before Observation</p>
          <p className="font-mono-tech text-xs font-semibold text-[#F5EFE2]">{beforeDate}</p>
          <p className="text-[10px] text-[#9BA69B]">
            NASA MODIS Terra · {anomaly?.previousObservationSceneId.slice(0, 22) ?? 'Historical Pass'}
          </p>
        </div>

        <div className="pointer-events-none absolute right-3 top-3 z-10 rounded bg-[#080B09]/85 px-2.5 py-1.5 text-right backdrop-blur-md border border-[#F5EFE2]/12">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#A7D66D]">After Observation</p>
          <p className="font-mono-tech text-xs font-semibold text-[#F5EFE2]">{afterDate}</p>
          <p className="text-[10px] text-[#9BA69B]">
            NASA MODIS Terra · {anomaly?.latestObservationSceneId.slice(0, 22) ?? 'Current Pass'}
          </p>
        </div>

        {/* Draggable Divider */}
        <div
          role="slider"
          aria-label="Comparison split slider"
          aria-valuemin={5}
          aria-valuemax={95}
          aria-valuenow={Math.round(sliderPct)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSliderPct((v) => Math.max(5, v - 3));
            if (e.key === 'ArrowRight') setSliderPct((v) => Math.min(95, v + 3));
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            setDragging(true);
            updateSliderFromClientX(e.clientX);
          }}
          style={{ left: `${sliderPct}%`, touchAction: 'none' }}
          className="absolute inset-y-0 z-20 -ml-0.5 w-1 cursor-ew-resize bg-[#F5EFE2]"
        >
          <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#080B09] bg-[#F5EFE2] text-[#080B09] shadow-xl">
            <GripVertical className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Historical Observation Timeline */}
      <div className="rounded-md border border-[#F5EFE2]/12 bg-[#080B09]/60 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA69B]">
            Observation Timeline (Click to assign Before / After)
          </p>
          <button
            type="button"
            onClick={() => void fetchStacTimeline()}
            disabled={loadingStac}
            className="flex items-center gap-1 text-[11px] text-[#A7D66D] hover:text-[#F5EFE2]"
          >
            <RefreshCw className={`h-3 w-3 ${loadingStac ? 'animate-spin' : ''}`} />
            Query STAC Scenes
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PRESET_OBSERVATION_DATES.map((d) => {
            const isBefore = beforeDate === d;
            const isAfter = afterDate === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  if (d < afterDate) setBeforeDate(d);
                  else setAfterDate(d);
                }}
                className={`rounded border px-2.5 py-1 font-mono-tech text-[11px] transition-colors ${
                  isBefore
                    ? 'border-[#E7AD4B] bg-[#E7AD4B]/15 text-[#E7AD4B]'
                    : isAfter
                      ? 'border-[#A7D66D] bg-[#A7D66D]/15 text-[#A7D66D]'
                      : 'border-[#F5EFE2]/12 bg-[#111713] text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                {d} {isBefore ? '(Before)' : isAfter ? '(After)' : ''}
              </button>
            );
          })}
        </div>

        {/* Real STAC Catalog Scenes returned by Earth Search */}
        <div className="mt-3 border-t border-[#F5EFE2]/10 pt-2.5">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
            Real Sentinel-2 L2A & Landsat C2L2 Catalog Acquisitions (Element84 Earth Search)
          </p>
          {stacError && <p className="mt-1 text-[11px] text-[#E7AD4B]">{stacError}</p>}
          {stacScenes.length > 0 && (
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {stacScenes.slice(0, 6).map((scene) => (
                <div
                  key={scene.sceneId}
                  className="flex items-center gap-2.5 rounded border border-[#F5EFE2]/10 bg-[#111713]/80 p-2"
                >
                  {scene.thumbnailUrl && (
                    <img
                      src={scene.thumbnailUrl}
                      alt={`Satellite preview ${scene.sceneId}`}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded object-cover bg-[#080B09]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-mono-tech text-[11px] font-medium text-[#F5EFE2]">
                      {scene.acquisitionDate}
                    </p>
                    <p className="truncate text-[10px] text-[#9BA69B]">{scene.source}</p>
                    <p className="font-mono-tech text-[10px] text-[#A7D66D]">
                      Cloud: {scene.cloudCoverPct}% · {scene.resolutionMeters}m
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
