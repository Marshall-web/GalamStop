import type { GeocodeResult } from '../src/types/terrascope.ts';
import { readWorkspace } from './store.ts';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

function tryParseCoordinates(query: string): GeocodeResult | null {
  const cleaned = query.trim();
  const match = cleaned.match(
    /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,\s;]+\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
  );
  if (!match) return null;

  const first = Number(match[1]);
  const second = Number(match[2]);
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null;

  // Standard geographic entry is lat, lng
  if (Math.abs(first) <= 90 && Math.abs(second) <= 180) {
    return {
      id: `coord-${first.toFixed(4)}-${second.toFixed(4)}`,
      name: `${first.toFixed(4)}°, ${second.toFixed(4)}°`,
      displayName: `Geographic Coordinates (${first.toFixed(4)}° lat, ${second.toFixed(4)}° lng)`,
      center: [second, first],
      bbox: [second - 0.12, first - 0.09, second + 0.12, first + 0.09],
      source: 'coordinates',
    };
  }
  return null;
}

export async function geocodeQuery(rawQuery: string): Promise<GeocodeResult[]> {
  const query = rawQuery.trim();
  if (!query || query.length > 160) return [];

  const coordHit = tryParseCoordinates(query);
  if (coordHit) {
    return [coordHit];
  }

  const workspace = await readWorkspace();
  const qLower = query.toLowerCase();
  const localDiscoveryHits: GeocodeResult[] = workspace.discovery
    .filter(
      (d) =>
        d.name.toLowerCase().includes(qLower) ||
        d.country.toLowerCase().includes(qLower) ||
        d.region.toLowerCase().includes(qLower) ||
        d.biome.toLowerCase().includes(qLower),
    )
    .map((d) => ({
      id: `disc-${d.id}`,
      name: d.name,
      displayName: `${d.name} · ${d.region}, ${d.country}`,
      country: d.country,
      center: d.center,
      source: 'discovery' as const,
    }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const url = new URL(NOMINATIM_URL);
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '6');
    url.searchParams.set('addressdetails', '1');

    const res = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TerraScope-EarthObservation/1.0',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return localDiscoveryHits;
    }

    const items = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      boundingbox?: [string, string, string, string];
      address?: { country?: string };
    }>;

    const remoteHits: GeocodeResult[] = items
      .map((item): GeocodeResult | null => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        let bbox: [number, number, number, number] | undefined;
        if (Array.isArray(item.boundingbox) && item.boundingbox.length === 4) {
          const [s, n, w, e] = item.boundingbox.map(Number);
          if ([s, n, w, e].every(Number.isFinite)) {
            bbox = [w, s, e, n];
          }
        }
        return {
          id: `nom-${item.place_id}`,
          name: item.name || item.display_name.split(',')[0],
          displayName: item.display_name,
          country: item.address?.country,
          center: [lon, lat],
          bbox,
          source: 'nominatim',
        };
      })
      .filter((x): x is GeocodeResult => x !== null);

    // Deduplicate discovery hits + nominatim results
    return [...localDiscoveryHits, ...remoteHits].slice(0, 8);
  } catch {
    return localDiscoveryHits;
  } finally {
    clearTimeout(timeout);
  }
}
