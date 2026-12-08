// BreezeLab 2.0 – Open-Meteo Weather & Air Quality Service
//
// Integrates:
//   1. Open-Meteo Weather Forecast API (/v1/forecast)
//   2. Open-Meteo Historical Archive API (/v1/archive)
//   3. Open-Meteo Air Quality API (/v1/air-quality)
//
// Never fabricates live readings when the API is unavailable; falls back
// gracefully to clearly labeled cached data or manual experimental mode.

import type { WeatherSnapshot } from '../simulation/simulationTypes';

export interface AirQualityObservation {
  provider: 'Open-Meteo Air Quality';
  timestamp: string;
  pm25?: number;
  pm10?: number;
  no2?: number;
  so2?: number;
  co?: number;
  europeanAqi?: number;
  error?: string;
}

const WEATHER_CACHE_KEY = 'breezelab_weather_cache';

export async function fetchLiveWeather(lat: number, lng: number): Promise<WeatherSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&wind_speed_unit=ms&timezone=auto`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo Weather HTTP ${res.status}`);
    const data = await res.json();
    const cur = data.current;
    if (!cur) throw new Error('Missing current weather payload');

    const snapshot: WeatherSnapshot = {
      mode: 'live',
      sourceLabel: 'Open-Meteo Forecast API (10m model grid)',
      timestamp: cur.time || new Date().toISOString(),
      windSpeedMs: Number(cur.wind_speed_10m ?? 2.5),
      windFromDeg: Number(cur.wind_direction_10m ?? 240),
      temperatureC: cur.temperature_2m,
      humidityPct: cur.relative_humidity_2m,
      pressureHpa: cur.surface_pressure,
      precipitationMm: cur.precipitation,
      resolutionNote: 'Coarse ~11 km meteorological model grid (not site-level anemometer).',
    };

    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage errors
    }
    return snapshot;
  } catch (err: unknown) {
    const cached = getCachedWeather();
    if (cached) {
      return {
        ...cached,
        isCachedFallback: true,
        errorNote: `Live API unavailable (${err instanceof Error ? err.message : 'network error'}). Showing cached observation.`,
      };
    }
    return {
      mode: 'manual',
      sourceLabel: 'Manual Experimental Weather (Offline Fallback)',
      timestamp: new Date().toISOString(),
      windSpeedMs: 3.2,
      windFromDeg: 245,
      errorNote: `Open-Meteo unreachable (${err instanceof Error ? err.message : 'network error'}). Using manual parameters.`,
    };
  }
}

export async function fetchHistoricalWeather(
  lat: number,
  lng: number,
  dateIso: string
): Promise<WeatherSnapshot> {
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&start_date=${dateIso}&end_date=${dateIso}` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&wind_speed_unit=ms&timezone=auto`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo Archive HTTP ${res.status}`);
    const data = await res.json();
    const h = data.hourly;
    if (!h || !h.time || h.time.length === 0) throw new Error('No historical hourly data');

    // Pick midday (index 12 or middle available)
    const idx = Math.min(12, h.time.length - 1);
    return {
      mode: 'historical',
      sourceLabel: 'Open-Meteo ERA5 Historical Archive',
      timestamp: h.time[idx],
      windSpeedMs: Number(h.wind_speed_10m?.[idx] ?? 2.5),
      windFromDeg: Number(h.wind_direction_10m?.[idx] ?? 240),
      temperatureC: h.temperature_2m?.[idx],
      humidityPct: h.relative_humidity_2m?.[idx],
      pressureHpa: h.surface_pressure?.[idx],
      precipitationMm: h.precipitation?.[idx],
      resolutionNote: 'ERA5 reanalysis grid (~25 km); historical boundary condition.',
    };
  } catch (err: unknown) {
    return {
      mode: 'manual',
      sourceLabel: 'Manual Experimental Weather (Archive Unavailable)',
      timestamp: new Date().toISOString(),
      windSpeedMs: 3.0,
      windFromDeg: 225,
      errorNote: err instanceof Error ? err.message : 'Historical archive fetch failed',
    };
  }
}

export async function fetchOpenMeteoAirQuality(
  lat: number,
  lng: number
): Promise<AirQualityObservation> {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,european_aqi`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo AQ HTTP ${res.status}`);
    const data = await res.json();
    const c = data.current ?? {};
    return {
      provider: 'Open-Meteo Air Quality',
      timestamp: c.time || new Date().toISOString(),
      pm25: c.pm2_5,
      pm10: c.pm10,
      co: c.carbon_monoxide,
      no2: c.nitrogen_dioxide,
      so2: c.sulphur_dioxide,
      europeanAqi: c.european_aqi,
    };
  } catch (err: unknown) {
    return {
      provider: 'Open-Meteo Air Quality',
      timestamp: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Air quality API unreachable',
    };
  }
}

function getCachedWeather(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as WeatherSnapshot) : null;
  } catch {
    return null;
  }
}
