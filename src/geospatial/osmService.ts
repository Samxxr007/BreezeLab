// BreezeLab 2.0 – OpenStreetMap Nominatim & Overpass Service
//
// Provides real geographic location search and candidate industrial/road/receptor
// discovery from OpenStreetMap. Never assumes every mapped industrial building is
// an active emitter — all discovered features require explicit user confirmation.

import type { GeoBounds, SensitiveReceptor } from '../simulation/simulationTypes';

export interface GeocodingResult {
  displayName: string;
  lat: number;
  lng: number;
  type: string;
}

export interface CandidateOsmEmitter {
  id: string;
  name: string;
  kind: 'point' | 'line' | 'area';
  category: 'industrial' | 'highway' | 'traffic_junction' | 'construction';
  lat: number;
  lng: number;
  coords?: Array<{ lat: number; lng: number }>;
  suggestedRateUgS: number;
  assumptionNote: string;
}

export interface OsmDiscoveryResult {
  emitters: CandidateOsmEmitter[];
  receptors: SensitiveReceptor[];
  fetchedAt: string;
  fromFallback: boolean;
  error?: string;
}

export async function searchLocations(query: string): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&q=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Nominatim search failed (${res.status})`);
  }
  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
    type?: string;
  }>;

  return data.map((item) => ({
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    type: item.type ?? 'place',
  }));
}

export async function fetchOsmFeatures(bounds: GeoBounds): Promise<OsmDiscoveryResult> {
  const bbox = `${bounds.south.toFixed(5)},${bounds.west.toFixed(5)},${bounds.north.toFixed(5)},${bounds.east.toFixed(5)}`;
  const query = `
    [out:json][timeout:12];
    (
      way["landuse"="industrial"](${bbox});
      node["man_made"="works"](${bbox});
      way["man_made"="works"](${bbox});
      way["highway"~"motorway|trunk|primary"](${bbox});
      node["amenity"~"school|hospital|clinic"](${bbox});
      way["amenity"~"school|hospital|clinic"](${bbox});
      way["landuse"="residential"](${bbox});
    );
    out center 60;
  `;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) {
      throw new Error(`Overpass API returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      elements: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const emitters: CandidateOsmEmitter[] = [];
    const receptors: SensitiveReceptor[] = [];

    for (const el of json.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat === undefined || lng === undefined) continue;
      const tags = el.tags ?? {};

      if (tags.landuse === 'industrial' || tags.man_made === 'works') {
        emitters.push({
          id: `osm-ind-${el.id}`,
          name: tags.name || `Industrial Facility #${el.id}`,
          kind: 'point',
          category: 'industrial',
          lat,
          lng,
          suggestedRateUgS: 120000,
          assumptionNote: 'OSM industrial feature — emission rate is user-confirmed/hypothetical.',
        });
      } else if (tags.highway) {
        emitters.push({
          id: `osm-road-${el.id}`,
          name: tags.name || `${tags.highway.toUpperCase()} Corridor #${el.id}`,
          kind: 'line',
          category: 'highway',
          lat,
          lng,
          suggestedRateUgS: 65000,
          assumptionNote: 'OSM road feature — traffic emission factor must be confirmed by user.',
        });
      } else if (tags.amenity === 'school' || tags.amenity === 'hospital' || tags.amenity === 'clinic') {
        receptors.push({
          id: `osm-rec-${el.id}`,
          name: tags.name || `${tags.amenity} #${el.id}`,
          category: tags.amenity === 'school' ? 'school' : 'hospital',
          lat,
          lng,
          source: 'osm',
        });
      } else if (tags.landuse === 'residential') {
        receptors.push({
          id: `osm-res-${el.id}`,
          name: tags.name || `Residential Zone #${el.id}`,
          category: 'residential',
          lat,
          lng,
          source: 'osm',
        });
      }
    }

    return {
      emitters: emitters.slice(0, 20),
      receptors: receptors.slice(0, 25),
      fetchedAt: new Date().toISOString(),
      fromFallback: false,
    };
  } catch (err: unknown) {
    return {
      emitters: [],
      receptors: [],
      fetchedAt: new Date().toISOString(),
      fromFallback: true,
      error: err instanceof Error ? err.message : 'Overpass API unreachable',
    };
  }
}
