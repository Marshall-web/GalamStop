import { Compass, Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import type {
  DiscoveryLocation,
  GeoPolygon,
  GeocodeResult,
  MonitoredArea,
  SatelliteSource,
} from '../types/terrascope';

interface DiscoverOverlayProps {
  discovery: DiscoveryLocation[];
  areas: MonitoredArea[];
  onFlyToLocation: (center: [number, number], zoom?: number) => void;
  onAddAreaFromDiscovery: (payload: {
    name: string;
    locationLabel: string;
    country: string;
    region: string;
    primarySource: SatelliteSource;
    geometry: GeoPolygon;
  }) => Promise<void>;
  onClose: () => void;
}

export function DiscoverOverlay({
  discovery,
  areas,
  onFlyToLocation,
  onAddAreaFromDiscovery,
  onClose,
}: DiscoverOverlayProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`);
      const data = (await res.json()) as { results?: GeocodeResult[] };
      setResults(data.results ?? []);
    } finally {
      setSearching(false);
    }
  };

  const existingCenters = new Set(
    areas.map((a) => `${a.center[0].toFixed(2)},${a.center[1].toFixed(2)}`),
  );

  return (
    <section
      aria-label="Global Geographical Discovery"
      className="pointer-events-auto fixed inset-x-4 top-16 bottom-16 z-30 mx-auto flex max-w-4xl flex-col rounded-xl border border-[#F5EFE2]/15 bg-[#111713]/92 backdrop-blur-xl shadow-2xl overflow-hidden md:top-20 md:bottom-20"
    >
      <div className="flex items-center justify-between border-b border-[#F5EFE2]/10 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A7D66D]">
            Global Search & Discovery
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-[#F5EFE2]">
            Explore Watersheds, Forest Corridors & Coordinates
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
          aria-label="Close discovery panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Global Search Input */}
      <div className="border-b border-[#F5EFE2]/10 px-5 py-3.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSearch();
            }}
            placeholder="Search by country, region, district, community, river name, or coordinates (lat, lng)..."
            className="flex-1 rounded-md border border-[#F5EFE2]/16 bg-[#080B09]/80 px-3.5 py-2.5 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/65 focus:border-[#A7D66D] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            className="flex items-center gap-2 rounded-md bg-[#A7D66D] px-4 py-2 text-xs font-semibold text-[#080B09] hover:opacity-90 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>

        {results.length > 0 && (
          <div className="mt-3 max-h-48 overflow-y-auto rounded-md border border-[#F5EFE2]/12 bg-[#080B09]/90 divide-y divide-[#F5EFE2]/8">
            {results.map((hit) => (
              <div
                key={hit.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F5EFE2]/5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5EFE2]">{hit.name}</p>
                  <p className="truncate text-[11px] text-[#9BA69B]">{hit.displayName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onFlyToLocation(hit.center, 11.4);
                    onClose();
                  }}
                  className="shrink-0 rounded border border-[#A7D66D]/50 px-3 py-1.5 text-[11px] font-medium text-[#A7D66D] hover:bg-[#A7D66D]/15"
                >
                  Fly Viewer
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Curated Environmental Biomes & Watersheds */}
      <div className="ts-scroll flex-1 overflow-y-auto p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9BA69B]">
          Reference Earth Observation Regions
        </p>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {discovery.map((loc) => {
            const alreadyMonitored = existingCenters.has(
              `${loc.center[0].toFixed(2)},${loc.center[1].toFixed(2)}`,
            );

            return (
              <div
                key={loc.id}
                className="flex flex-col justify-between rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#9BA69B]">
                    <span>
                      {loc.country} · {loc.region}
                    </span>
                    <span className="font-mono-tech text-[#A7D66D]">
                      {loc.center[1].toFixed(2)}°, {loc.center[0].toFixed(2)}°
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-[#F5EFE2]">{loc.name}</h3>
                  <p className="mt-0.5 text-[11px] text-[#9BA69B]">{loc.biome}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#F5EFE2]/85">{loc.summary}</p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[#F5EFE2]/8 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onFlyToLocation(loc.center, loc.zoom);
                      onClose();
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded border border-[#F5EFE2]/18 py-2 text-[11px] font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Inspect Satellite View
                  </button>

                  {!alreadyMonitored && (
                    <button
                      type="button"
                      disabled={addingId === loc.id}
                      onClick={async () => {
                        setAddingId(loc.id);
                        try {
                          await onAddAreaFromDiscovery({
                            name: loc.name,
                            locationLabel: `${loc.region}, ${loc.country}`,
                            country: loc.country,
                            region: loc.region,
                            primarySource: 'Sentinel-2 L2A',
                            geometry: loc.recommendedPolygon,
                          });
                        } finally {
                          setAddingId(null);
                        }
                      }}
                      className="flex items-center justify-center gap-1 rounded bg-[#A7D66D] px-3 py-2 text-[11px] font-semibold text-[#080B09] hover:opacity-90 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {addingId === loc.id ? 'Adding...' : 'Monitor'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
