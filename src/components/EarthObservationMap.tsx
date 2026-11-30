import areaCalc from '@turf/area';
import * as maplibregl from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AnomalyRecord,
  GeoPolygon,
  MapLayerId,
  MonitoredArea,
} from '../types/terrascope';
import { getSubCategoryLabel } from '../utils/reportExport';

interface EarthObservationMapProps {
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  selectedAreaId: string | null;
  selectedAnomalyId: string | null;
  activeLayer: MapLayerId;
  showHydroOverlay: boolean;
  showPlaceLabels: boolean;
  flyToTarget: {
    center?: [number, number];
    bbox?: [number, number, number, number];
    zoom?: number;
    seq: number;
  } | null;
  isDrawingArea: boolean;
  drawingPoints: [number, number][];
  onAddDrawingPoint: (point: [number, number]) => void;
  onSelectArea: (areaId: string) => void;
  onSelectAnomaly: (anomalyId: string) => void;
  onCursorMove?: (coords: [number, number], zoom: number) => void;
  onMapReady: () => void;
  isHeroMode: boolean;
}

function getAnomalyMarkerColor(anomaly: AnomalyRecord): string {
  if (anomaly.status === 'resolved' || anomaly.status === 'false_positive') {
    return '#5F8A5A';
  }
  if (anomaly.status === 'under_investigation') {
    return '#6BA4D9';
  }
  if (anomaly.severity === 'high') {
    return '#D96B62';
  }
  if (anomaly.severity === 'medium') {
    return '#E7AD4B';
  }
  return '#A7D66D';
}

export function EarthObservationMap({
  areas,
  anomalies,
  selectedAreaId,
  selectedAnomalyId,
  activeLayer,
  showHydroOverlay,
  showPlaceLabels,
  flyToTarget,
  isDrawingArea,
  drawingPoints,
  onAddDrawingPoint,
  onSelectArea,
  onSelectAnomaly,
  onCursorMove,
  onMapReady,
  isHeroMode,
}: EarthObservationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const drawMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredAnomaly, setHoveredAnomaly] = useState<{
    anomaly: AnomalyRecord;
    x: number;
    y: number;
  } | null>(null);

  const isDrawingRef = useRef(isDrawingArea);
  isDrawingRef.current = isDrawingArea;

  const onAddDrawingPointRef = useRef(onAddDrawingPoint);
  onAddDrawingPointRef.current = onAddDrawingPoint;

  const onSelectAreaRef = useRef(onSelectArea);
  onSelectAreaRef.current = onSelectArea;

  const onSelectAnomalyRef = useRef(onSelectAnomaly);
  onSelectAnomalyRef.current = onSelectAnomaly;

  const onCursorMoveRef = useRef(onCursorMove);
  onCursorMoveRef.current = onCursorMove;

  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [-1.622, 5.442],
      zoom: 11.4,
      minZoom: 2,
      maxZoom: 17.5,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          esriSatellite: {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'Esri World Imagery · Earthstar Geographics',
          },
          openTopo: {
            type: 'raster',
            tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 17,
            attribution: 'OpenTopoMap · SRTM',
          },
          nasaNdvi: {
            type: 'raster',
            tiles: [
              'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_NDVI_8Day/default/2026-10-16/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png',
            ],
            tileSize: 256,
            maxzoom: 9,
            attribution: 'NASA GIBS MODIS Terra NDVI',
          },
          nasaSwir: {
            type: 'raster',
            tiles: [
              'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_SurfaceReflectance_Bands721/default/2026-11-18/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
            ],
            tileSize: 256,
            maxzoom: 9,
            attribution: 'NASA GIBS MODIS Bands 7-2-1 SWIR',
          },
          hydroOverlay: {
            type: 'raster',
            tiles: [
              'https://tiles.arcgis.com/tiles/P3ePLMYs2RVChkJx/arcgis/rest/services/Esri_Hydro_Reference_Overlay/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 16,
            attribution: 'Esri Hydro Reference',
          },
          darkLabels: {
            type: 'raster',
            tiles: [
              'https://a.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}@2x.png',
              'https://b.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}@2x.png',
            ],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'CARTO',
          },
        },
        layers: [
          {
            id: 'layer-satellite',
            type: 'raster',
            source: 'esriSatellite',
            paint: {
              'raster-brightness-max': 0.9,
              'raster-contrast': 0.14,
              'raster-saturation': -0.06,
            },
          },
          {
            id: 'layer-terrain',
            type: 'raster',
            source: 'openTopo',
            layout: { visibility: 'none' },
            paint: {
              'raster-brightness-max': 0.72,
              'raster-contrast': 0.18,
              'raster-saturation': -0.25,
            },
          },
          {
            id: 'layer-ndvi',
            type: 'raster',
            source: 'nasaNdvi',
            layout: { visibility: 'none' },
            paint: {
              'raster-opacity': 0.72,
            },
          },
          {
            id: 'layer-water-swir',
            type: 'raster',
            source: 'nasaSwir',
            layout: { visibility: 'none' },
            paint: {
              'raster-opacity': 0.78,
            },
          },
          {
            id: 'layer-hydro',
            type: 'raster',
            source: 'hydroOverlay',
            layout: { visibility: 'visible' },
            paint: {
              'raster-opacity': 0.72,
            },
          },
          {
            id: 'layer-labels',
            type: 'raster',
            source: 'darkLabels',
            layout: { visibility: 'visible' },
            paint: {
              'raster-opacity': 0.88,
            },
          },
        ],
      },
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('load', () => {
      // Add GeoJSON sources for monitored boundaries, disturbance polygons, river lines, and custom drawing
      map.addSource('areas-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'areas-fill',
        type: 'fill',
        source: 'areas-source',
        paint: {
          'fill-color': '#A7D66D',
          'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.12, 0.04],
        },
      });

      map.addLayer({
        id: 'areas-outline',
        type: 'line',
        source: 'areas-source',
        paint: {
          'line-color': '#A7D66D',
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 2.4, 1.3],
          'line-opacity': ['case', ['==', ['get', 'status'], 'paused'], 0.45, 0.92],
        },
      });

      map.addSource('anomalies-polys-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'anomalies-polys-fill',
        type: 'fill',
        source: 'anomalies-polys-source',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.34, 0.2],
        },
      });

      map.addLayer({
        id: 'anomalies-polys-outline',
        type: 'line',
        source: 'anomalies-polys-source',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 2.6, 1.6],
          'line-opacity': 0.95,
        },
      });

      map.addSource('anomalies-lines-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'anomalies-lines-glow',
        type: 'line',
        source: 'anomalies-lines-source',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 11, 8],
          'line-opacity': 0.28,
          'line-blur': 3,
        },
      });

      map.addLayer({
        id: 'anomalies-lines-core',
        type: 'line',
        source: 'anomalies-lines-source',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 3.5, 2.4],
          'line-opacity': 0.96,
        },
      });

      map.addSource('draw-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'draw-fill',
        type: 'fill',
        source: 'draw-source',
        paint: {
          'fill-color': '#A7D66D',
          'fill-opacity': 0.16,
        },
      });

      map.addLayer({
        id: 'draw-line',
        type: 'line',
        source: 'draw-source',
        paint: {
          'line-color': '#A7D66D',
          'line-width': 2,
          'line-dasharray': [2, 2],
        },
      });

      map.on('click', 'areas-fill', (e: maplibregl.MapLayerMouseEvent) => {
        if (isDrawingRef.current) return;
        const feature = e.features?.[0];
        const areaId = feature?.properties?.id;
        if (typeof areaId === 'string') {
          onSelectAreaRef.current(areaId);
        }
      });

      map.on('click', 'anomalies-polys-fill', (e: maplibregl.MapLayerMouseEvent) => {
        if (isDrawingRef.current) return;
        const anomalyId = e.features?.[0]?.properties?.id;
        if (typeof anomalyId === 'string') {
          onSelectAnomalyRef.current(anomalyId);
        }
      });

      map.on('click', 'anomalies-lines-glow', (e: maplibregl.MapLayerMouseEvent) => {
        if (isDrawingRef.current) return;
        const anomalyId = e.features?.[0]?.properties?.id;
        if (typeof anomalyId === 'string') {
          onSelectAnomalyRef.current(anomalyId);
        }
      });

      map.on('mouseenter', 'anomalies-polys-fill', () => {
        if (!isDrawingRef.current) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'anomalies-polys-fill', () => {
        map.getCanvas().style.cursor = isDrawingRef.current ? 'crosshair' : 'grab';
      });

      map.on('click', (e: maplibregl.MapMouseEvent) => {
        if (!isDrawingRef.current) return;
        onAddDrawingPointRef.current([
          Math.round(e.lngLat.lng * 100000) / 100000,
          Math.round(e.lngLat.lat * 100000) / 100000,
        ]);
      });

      map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
        onCursorMoveRef.current?.([e.lngLat.lng, e.lngLat.lat], map.getZoom());
      });

      map.on('zoomend', () => {
        const c = map.getCenter();
        onCursorMoveRef.current?.([c.lng, c.lat], map.getZoom());
      });

      setMapLoaded(true);
      onMapReadyRef.current();
    });

    map.on('error', () => {
      // Ensure loading state still resolves even if an individual tile request fails
      onMapReadyRef.current();
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current.clear();
      drawMarkersRef.current.forEach((m) => m.remove());
      drawMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Cursor state when drawing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = isDrawingArea ? 'crosshair' : 'grab';
  }, [isDrawingArea]);

  // Toggle satellite / terrain / NDVI / SWIR / hydrology / labels layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const setVis = (id: string, visible: boolean) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      }
    };

    setVis('layer-satellite', activeLayer !== 'terrain');
    setVis('layer-terrain', activeLayer === 'terrain');
    setVis('layer-ndvi', activeLayer === 'ndvi');
    setVis('layer-water-swir', activeLayer === 'water_swir');
    setVis('layer-hydro', showHydroOverlay || activeLayer === 'hydrology');
    setVis('layer-labels', showPlaceLabels && !isHeroMode);
  }, [activeLayer, showHydroOverlay, showPlaceLabels, isHeroMode, mapLoaded]);

  // Sync monitored area boundaries
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const src = map.getSource('areas-source') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    src.setData({
      type: 'FeatureCollection',
      features: areas.map((area) => ({
        type: 'Feature',
        properties: {
          id: area.id,
          name: area.name,
          status: area.status,
          selected: area.id === selectedAreaId,
        },
        geometry: area.geometry,
      })),
    });
  }, [areas, selectedAreaId, mapLoaded]);

  // Sync anomaly polygon & river line overlays
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const polySrc = map.getSource('anomalies-polys-source') as maplibregl.GeoJSONSource | undefined;
    const lineSrc = map.getSource('anomalies-lines-source') as maplibregl.GeoJSONSource | undefined;

    if (polySrc) {
      polySrc.setData({
        type: 'FeatureCollection',
        features: anomalies
          .filter((a) => a.geometry.type === 'Polygon')
          .map((a) => ({
            type: 'Feature',
            properties: {
              id: a.id,
              color: getAnomalyMarkerColor(a),
              selected: a.id === selectedAnomalyId,
            },
            geometry: a.geometry,
          })),
      });
    }

    if (lineSrc) {
      lineSrc.setData({
        type: 'FeatureCollection',
        features: anomalies
          .filter((a) => a.geometry.type === 'LineString')
          .map((a) => ({
            type: 'Feature',
            properties: {
              id: a.id,
              color: getAnomalyMarkerColor(a),
              selected: a.id === selectedAnomalyId,
            },
            geometry: a.geometry,
          })),
      });
    }
  }, [anomalies, selectedAnomalyId, mapLoaded]);

  // Sync interactive anomaly DOM markers (large touch targets + pulsing newly detected markers)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    // Clear removed markers
    const activeIds = new Set(anomalies.map((a) => a.id));
    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    for (const anomaly of anomalies) {
      const existing = markersRef.current.get(anomaly.id);
      if (existing) {
        existing.remove();
        markersRef.current.delete(anomaly.id);
      }

      if (isHeroMode) continue;

      const color = getAnomalyMarkerColor(anomaly);
      const isSelected = anomaly.id === selectedAnomalyId;

      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${anomaly.id} ${anomaly.title}`);
      el.className =
        'group relative flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE2]';

      if (anomaly.isNewlyDetected && anomaly.status !== 'resolved') {
        const pulse = document.createElement('span');
        pulse.className = 'ts-anomaly-pulse absolute h-7 w-7 rounded-full border';
        pulse.style.borderColor = color;
        pulse.style.backgroundColor = `${color}22`;
        el.appendChild(pulse);
      }

      const ring = document.createElement('span');
      ring.className = 'relative flex items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110';
      ring.style.width = isSelected ? '20px' : '15px';
      ring.style.height = isSelected ? '20px' : '15px';
      ring.style.backgroundColor = 'rgba(8, 11, 9, 0.85)';
      ring.style.border = `2px solid ${color}`;
      ring.style.boxShadow = isSelected ? `0 0 0 4px ${color}33` : '0 2px 8px rgba(0,0,0,0.6)';

      const dot = document.createElement('span');
      dot.className = 'rounded-full';
      dot.style.width = isSelected ? '7px' : '5px';
      dot.style.height = isSelected ? '7px' : '5px';
      dot.style.backgroundColor = color;
      ring.appendChild(dot);

      el.appendChild(ring);

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectAnomalyRef.current(anomaly.id);
      });

      el.addEventListener('mouseenter', () => {
        const projected = map.project(anomaly.coordinates);
        setHoveredAnomaly({ anomaly, x: projected.x, y: projected.y });
      });

      el.addEventListener('mouseleave', () => {
        setHoveredAnomaly((prev) => (prev?.anomaly.id === anomaly.id ? null : prev));
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(anomaly.coordinates)
        .addTo(map);

      markersRef.current.set(anomaly.id, marker);
    }
  }, [anomalies, selectedAnomalyId, isHeroMode, mapLoaded]);

  // Sync polygon drawing preview
  const drawnAreaKm2 = useMemo(() => {
    if (drawingPoints.length < 3) return 0;
    const poly: GeoPolygon = {
      type: 'Polygon',
      coordinates: [[...drawingPoints, drawingPoints[0]]],
    };
    return Math.round((areaCalc(poly) / 1_000_000) * 100) / 100;
  }, [drawingPoints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const src = map.getSource('draw-source') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    drawMarkersRef.current.forEach((m) => m.remove());
    drawMarkersRef.current = [];

    if (!isDrawingArea || drawingPoints.length === 0) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const features: GeoJSON.Feature[] = [];
    if (drawingPoints.length >= 2) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates:
            drawingPoints.length >= 3 ? [...drawingPoints, drawingPoints[0]] : drawingPoints,
        },
      });
    }
    if (drawingPoints.length >= 3) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[...drawingPoints, drawingPoints[0]]],
        },
      });
    }

    src.setData({ type: 'FeatureCollection', features });

    for (const pt of drawingPoints) {
      const dot = document.createElement('div');
      dot.className = 'h-3 w-3 rounded-full border-2 border-[#080B09] bg-[#A7D66D] shadow';
      drawMarkersRef.current.push(
        new maplibregl.Marker({ element: dot, anchor: 'center' }).setLngLat(pt).addTo(map),
      );
    }
  }, [isDrawingArea, drawingPoints, mapLoaded]);

  // Smooth flyTo / fitBounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget || !mapLoaded) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReduced ? 0 : 1200;

    if (flyToTarget.bbox) {
      map.fitBounds(
        [
          [flyToTarget.bbox[0], flyToTarget.bbox[1]],
          [flyToTarget.bbox[2], flyToTarget.bbox[3]],
        ],
        {
          padding: window.innerWidth <= 820 ? 50 : 140,
          duration,
          maxZoom: 13.5,
        },
      );
    } else if (flyToTarget.center) {
      map.flyTo({
        center: flyToTarget.center,
        zoom: flyToTarget.zoom ?? 12.2,
        duration,
        essential: true,
      });
    }
  }, [flyToTarget, mapLoaded]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#080B09]">
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive Earth observation satellite map" />

      {/* Subtle dark atmospheric gradient scrim for legibility without obscuring the landscape */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isHeroMode
            ? 'bg-[radial-gradient(ellipse_at_center,rgba(8,11,9,0.52)_0%,rgba(8,11,9,0.72)_70%,rgba(8,11,9,0.88)_100%)]'
            : 'bg-gradient-to-b from-[#080B09]/55 via-transparent to-[#080B09]/65'
        }`}
      />

      {/* Drawing mode live telemetry bar */}
      {isDrawingArea && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2 rounded-md border border-[#A7D66D]/45 bg-[#111713]/92 px-4 py-2 text-center backdrop-blur-md">
          <p className="text-xs font-medium text-[#F5EFE2]">
            Click on the satellite map to place boundary vertices
          </p>
          <p className="font-mono-tech mt-0.5 text-[11px] text-[#A7D66D]">
            {drawingPoints.length} vertices · {drawnAreaKm2.toFixed(2)} km²
          </p>
        </div>
      )}

      {/* Hover preview tooltip */}
      {hoveredAnomaly && !isHeroMode && (
        <div
          className="pointer-events-none fixed z-30 w-64 -translate-x-1/2 -translate-y-full rounded-md border border-[#F5EFE2]/15 bg-[#111713]/95 p-3 shadow-2xl backdrop-blur-xl"
          style={{ left: hoveredAnomaly.x, top: Math.max(88, hoveredAnomaly.y - 20) }}
        >
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
            <span className="font-mono-tech">{hoveredAnomaly.anomaly.id}</span>
            <span>{hoveredAnomaly.anomaly.severity} severity</span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#F5EFE2] leading-snug">
            {hoveredAnomaly.anomaly.title}
          </p>
          <p className="mt-1 text-[11px] text-[#9BA69B]">
            {getSubCategoryLabel(hoveredAnomaly.anomaly)} · {hoveredAnomaly.anomaly.confidencePct}% confidence
          </p>
        </div>
      )}
    </div>
  );
}
