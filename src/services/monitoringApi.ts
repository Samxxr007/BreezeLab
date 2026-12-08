// BreezeLab 2.0 – External Monitoring Station Service (CPCB + OpenAQ + User CSV)
//
// Calls the FastAPI backend proxy endpoints so DATA_GOV_API_KEY and OPENAQ_API_KEY
// remain strictly server-side and are never bundled into frontend JavaScript.
// Gracefully handles backend offline states without fabricating telemetry.

import type { ExistingMonitoringStation } from '../simulation/simulationTypes';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000';

export interface MonitoringFetchResponse {
  stations: ExistingMonitoringStation[];
  provider: string;
  fetchedAt: string;
  available: boolean;
  error?: string;
}

export async function fetchCpcbStations(params: {
  state?: string;
  city?: string;
  limit?: number;
}): Promise<MonitoringFetchResponse> {
  const qs = new URLSearchParams();
  if (params.state) qs.set('state', params.state);
  if (params.city) qs.set('city', params.city);
  qs.set('limit', String(params.limit ?? 50));

  try {
    const res = await fetch(`${API_BASE}/api/v1/monitoring/cpcb?${qs.toString()}`);
    if (!res.ok) throw new Error(`Backend CPCB proxy HTTP ${res.status}`);
    const data = await res.json();
    return {
      stations: data.stations ?? [],
      provider: 'CPCB (data.gov.in resource 3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69)',
      fetchedAt: data.fetched_at || new Date().toISOString(),
      available: true,
    };
  } catch (err: unknown) {
    return {
      stations: [],
      provider: 'CPCB (data.gov.in)',
      fetchedAt: new Date().toISOString(),
      available: false,
      error:
        err instanceof Error
          ? `${err.message}. Start FastAPI backend with DATA_GOV_API_KEY in backend/.env to load live CPCB stations.`
          : 'CPCB proxy unavailable',
    };
  }
}

export async function fetchOpenAqStations(params: {
  lat: number;
  lng: number;
  radiusM?: number;
}): Promise<MonitoringFetchResponse> {
  const qs = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    radius_m: String(params.radiusM ?? 25000),
  });

  try {
    const res = await fetch(`${API_BASE}/api/v1/monitoring/openaq?${qs.toString()}`);
    if (!res.ok) throw new Error(`Backend OpenAQ proxy HTTP ${res.status}`);
    const data = await res.json();
    return {
      stations: data.stations ?? [],
      provider: 'OpenAQ v3',
      fetchedAt: data.fetched_at || new Date().toISOString(),
      available: true,
    };
  } catch (err: unknown) {
    return {
      stations: [],
      provider: 'OpenAQ v3',
      fetchedAt: new Date().toISOString(),
      available: false,
      error:
        err instanceof Error
          ? `${err.message}. Start FastAPI backend with OPENAQ_API_KEY in backend/.env to load OpenAQ stations.`
          : 'OpenAQ proxy unavailable',
    };
  }
}

/**
 * Parse user-uploaded CSV monitoring stations (columns: name,lat,lng,pollutant,avg_value).
 */
export function parseStationCsv(csvText: string): ExistingMonitoringStation[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  if (lines.length < 2) return [];

  const stations: ExistingMonitoringStation[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 3) continue;
    const name = cols[0] || `CSV Station ${i}`;
    const lat = parseFloat(cols[1]);
    const lng = parseFloat(cols[2]);
    if (!isFinite(lat) || !isFinite(lng)) continue;

    stations.push({
      id: `csv-st-${i}-${Date.now()}`,
      name,
      provider: 'UserCSV',
      lat,
      lng,
      pollutantId: cols[3] || 'PM2.5',
      avgValue: cols[4] ? parseFloat(cols[4]) : undefined,
      lastUpdated: new Date().toISOString(),
    });
  }
  return stations;
}
