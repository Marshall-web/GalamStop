import { Layers, MapPin } from 'lucide-react';
import { useState } from 'react';
import type { MapLayerId } from '../types/terrascope';

interface BottomRightControlsProps {
  activeLayer: MapLayerId;
  onSelectLayer: (layer: MapLayerId) => void;
  showHydroOverlay: boolean;
  onToggleHydroOverlay: () => void;
  showPlaceLabels: boolean;
  onTogglePlaceLabels: () => void;
  cursorCoords: [number, number];
  mapZoom: number;
  isHeroMode: boolean;
  onExploreLandClick: () => void;
}

const LAYER_OPTIONS: Array<{ id: MapLayerId; label: string; source: string }> = [
  { id: 'satellite', label: 'True Color Satellite', source: 'Esri World Imagery' },
  { id: 'terrain', label: 'Topographic Terrain', source: 'OpenTopoMap SRTM' },
  { id: 'ndvi', label: 'Vegetation Index (NDVI)', source: 'NASA MODIS Terra 8-Day' },
  { id: 'water_swir', label: 'Water & Soil (SWIR 7-2-1)', source: 'NASA MODIS Reflectance' },
];

export function BottomRightControls({
  activeLayer,
  onSelectLayer,
  showHydroOverlay,
  onToggleHydroOverlay,
  showPlaceLabels,
  onTogglePlaceLabels,
  cursorCoords,
  mapZoom,
  isHeroMode,
  onExploreLandClick,
}: BottomRightControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);

  return (
    <div
      className={`pointer-events-none fixed z-30 right-4 bottom-4 md:right-[calc(44*var(--u))] md:bottom-[calc(44*var(--u))] flex flex-col items-end gap-2`}
    >
      {layersOpen && (
        <div className="pointer-events-auto w-72 rounded-lg border border-[#F5EFE2]/15 bg-[#111713]/95 p-3.5 text-left shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-[#F5EFE2]/10 pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5EFE2]">
              Earth Observation Layers
            </span>
            <button
              type="button"
              onClick={() => setLayersOpen(false)}
              className="text-[11px] text-[#9BA69B] hover:text-[#F5EFE2]"
            >
              Close
            </button>
          </div>

          <div className="mt-2.5 space-y-1">
            {LAYER_OPTIONS.map((layer) => {
              const selected = activeLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[#A7D66D]/15 text-[#F5EFE2]'
                      : 'text-[#9BA69B] hover:bg-[#F5EFE2]/5 hover:text-[#F5EFE2]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-medium">{layer.label}</p>
                    <p className="text-[10px] text-[#9BA69B]">{layer.source}</p>
                  </div>
                  {selected && (
                    <span className="h-2 w-2 rounded-full bg-[#A7D66D]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2 border-t border-[#F5EFE2]/10 pt-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs text-[#F5EFE2]/90">
              <span>Hydrology & River Network</span>
              <input
                type="checkbox"
                checked={showHydroOverlay}
                onChange={onToggleHydroOverlay}
                className="h-3.5 w-3.5 accent-[#A7D66D]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-xs text-[#F5EFE2]/90">
              <span>Geographical Labels</span>
              <input
                type="checkbox"
                checked={showPlaceLabels}
                onChange={onTogglePlaceLabels}
                className="h-3.5 w-3.5 accent-[#A7D66D]"
              />
            </label>
          </div>
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-3 rounded-md border border-[#F5EFE2]/12 bg-[#111713]/80 px-3.5 py-2 backdrop-blur-md">
        <button
          type="button"
          onClick={onExploreLandClick}
          className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#F5EFE2]/90 transition-colors hover:text-[#A7D66D] whitespace-nowrap"
        >
          {isHeroMode ? 'EXPLORE THE LAND' : 'LAYER VIEW'}
        </button>

        <span className="h-3.5 w-px bg-[#F5EFE2]/20" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setLayersOpen((v) => !v)}
          aria-label="Toggle satellite and environmental map layers"
          aria-expanded={layersOpen}
          className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
            layersOpen
              ? 'bg-[#A7D66D]/20 text-[#A7D66D]'
              : 'text-[#F5EFE2]/80 hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
        </button>

        <span className="h-3.5 w-px bg-[#F5EFE2]/20 hidden sm:inline-block" aria-hidden="true" />

        <div className="hidden sm:flex items-center gap-1.5 font-mono-tech text-[11px] text-[#9BA69B] whitespace-nowrap">
          <MapPin className="h-3 w-3 text-[#A7D66D]" aria-hidden="true" />
          <span>
            {cursorCoords[1].toFixed(3)}°, {cursorCoords[0].toFixed(3)}°
          </span>
          <span className="text-[#F5EFE2]/30">·</span>
          <span>Z{mapZoom.toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
}
