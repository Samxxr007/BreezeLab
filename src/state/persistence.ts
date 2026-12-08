// BreezeLab 2.0 – Persistence Layer & Georeferenced Presets
//
// Manages saving, loading, duplicating, renaming, and deleting scenarios in LocalStorage,
// plus built-in georeferenced demonstration presets (explicitly marked as hypothetical).

import type { SavedScenario, ScenarioPreset, SimulationParams, TimeSeriesPoint } from '../simulation/simulationTypes';
import { buildGeoreferencedGrid } from '../geospatial/projection';
import { meteorologicalToCartesian } from '../simulation/windFields';

const STORAGE_KEY = 'breezelab_saved_scenarios_v2';
const PREFS_KEY = 'breezelab_user_preferences';

export interface UserPreferences {
  theme: 'dark' | 'light';
  defaultGridNx: number;
  defaultGridNy: number;
  autoStabilitySubstep: boolean;
  showParticles: boolean;
  showVectorField: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  defaultGridNx: 60,
  defaultGridNy: 60,
  autoStabilitySubstep: true,
  showParticles: true,
  showVectorField: true,
};

export function loadSavedScenarios(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultScenarios();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getDefaultScenarios();
  } catch {
    return getDefaultScenarios();
  }
}

export function saveScenarios(scenarios: SavedScenario[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  } catch (err) {
    console.error('Failed to save scenarios to localStorage:', err);
  }
}

export function saveScenario(
  name: string,
  params: SimulationParams,
  history: TimeSeriesPoint[],
  peakConc: number,
  totalMass: number
): SavedScenario {
  const scenarios = loadSavedScenarios();
  const newScenario: SavedScenario = {
    id: 'scen_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    name: name.trim() || `Scenario ${scenarios.length + 1}`,
    createdAt: new Date().toISOString(),
    params: JSON.parse(JSON.stringify(params)),
    snapshot: history.slice(-60),
    peakConc,
    totalMass,
  };
  scenarios.unshift(newScenario);
  saveScenarios(scenarios);
  return newScenario;
}

export function deleteScenario(id: string): SavedScenario[] {
  const scenarios = loadSavedScenarios().filter((s) => s.id !== id);
  saveScenarios(scenarios);
  return scenarios;
}

export function renameScenario(id: string, newName: string): SavedScenario[] {
  const scenarios = loadSavedScenarios().map((s) =>
    s.id === id ? { ...s, name: newName.trim() || s.name } : s
  );
  saveScenarios(scenarios);
  return scenarios;
}

export function duplicateScenario(id: string): SavedScenario[] {
  const scenarios = loadSavedScenarios();
  const target = scenarios.find((s) => s.id === id);
  if (!target) return scenarios;

  const copy: SavedScenario = {
    ...target,
    id: 'scen_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    name: `${target.name} (Copy)`,
    createdAt: new Date().toISOString(),
  };
  scenarios.unshift(copy);
  saveScenarios(scenarios);
  return scenarios;
}

export function loadUserPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveUserPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (err) {
    console.error('Failed to save user preferences:', err);
  }
}

function makePresetParams(
  lat: number,
  lng: number,
  widthM: number,
  label: string,
  windSpeed: number,
  windFromDeg: number,
  diffusion: number,
  sources: SimulationParams['sources'],
  windPreset: SimulationParams['wind']['preset'] = 'uniform'
): SimulationParams {
  const grid = buildGeoreferencedGrid(lat, lng, widthM, widthM, 60, 60, label);
  const { ux, uy } = meteorologicalToCartesian(windSpeed, windFromDeg);
  return {
    grid,
    wind: {
      ux,
      uy,
      speed: windSpeed,
      directionDeg: windFromDeg,
      preset: windPreset,
    },
    diffusion,
    decayRate: 0.0005,
    boundaryType: 'open',
    dt: 2.0,
    sources,
    duration: 300,
    animationSpeed: 2,
    modelMode: 'eulerian',
    pollutant: 'PM2.5',
    stabilityClass: 'D',
    weather: {
      mode: 'manual',
      sourceLabel: 'Guided Preset Atmospheric Profile (Hypothetical)',
      timestamp: new Date().toISOString(),
      windSpeedMs: windSpeed,
      windFromDeg,
      resolutionNote: 'Hypothetical demonstration conditions for modelling.',
    },
  };
}

export const GUIDED_PRESETS: ScenarioPreset[] = [
  {
    id: 'preset-chennai-industrial',
    label: 'Chennai Industrial Stack Dispersion',
    description: 'Single elevated industrial stack in North Chennai (hypothetical emission rate).',
    locationName: 'Manali Industrial Belt, Chennai',
    centerLat: 13.165,
    centerLng: 80.265,
    params: makePresetParams(13.165, 80.265, 2400, 'Manali Industrial Belt, Chennai', 3.5, 135, 18, [
      {
        id: 'src-manali-1',
        x: 36,
        y: 22,
        lat: 13.161,
        lng: 80.269,
        rate: 220000,
        label: 'Manali Refinery Stack (Assumed)',
        kind: 'point',
        pollutant: 'PM2.5',
        stackHeightM: 35,
        dataOrigin: 'assumed',
      },
    ]),
  },
  {
    id: 'preset-traffic-junction',
    label: 'Urban Traffic Intersection',
    description: 'Concentrated vehicle emissions at a major urban arterial junction (hypothetical).',
    locationName: 'Guindy Kathipara Junction, Chennai',
    centerLat: 13.007,
    centerLng: 80.205,
    params: makePresetParams(13.007, 80.205, 1600, 'Guindy Junction, Chennai', 2.4, 240, 12, [
      {
        id: 'src-guindy-1',
        x: 28,
        y: 30,
        lat: 13.007,
        lng: 80.205,
        rate: 145000,
        label: 'Arterial Junction (Assumed)',
        kind: 'point',
        pollutant: 'NO2',
        dataOrigin: 'assumed',
      },
    ]),
  },
  {
    id: 'preset-highway-corridor',
    label: 'Highway Pollution Corridor',
    description: 'Continuous line-source emissions along an urban highway segment (hypothetical).',
    locationName: 'OMR Expressway Corridor, Chennai',
    centerLat: 12.935,
    centerLng: 80.235,
    params: makePresetParams(12.935, 80.235, 2400, 'OMR Corridor, Chennai', 3.1, 110, 14, [
      {
        id: 'src-omr-line',
        x: 30,
        y: 30,
        lat: 12.935,
        lng: 80.235,
        rate: 260000,
        label: 'OMR Highway Line Source (Assumed)',
        kind: 'line',
        pollutant: 'PM10',
        trafficVolumePerHr: 4200,
        avgVehicleSpeedKmh: 48,
        dataOrigin: 'assumed',
        lineCoords: [
          { lat: 12.928, lng: 80.232, x: 24, y: 12 },
          { lat: 12.935, lng: 80.235, x: 30, y: 30 },
          { lat: 12.942, lng: 80.238, x: 36, y: 48 },
        ],
      },
    ]),
  },
  {
    id: 'preset-multi-factory',
    label: 'Multi-Factory Industrial Estate',
    description: 'Combined area and multi-stack plumes across an industrial estate (hypothetical).',
    locationName: 'Ambattur Industrial Estate, Chennai',
    centerLat: 13.095,
    centerLng: 80.165,
    params: makePresetParams(13.095, 80.165, 2600, 'Ambattur Industrial Estate', 2.8, 225, 16, [
      {
        id: 'src-amb-1',
        x: 20,
        y: 22,
        lat: 13.091,
        lng: 80.160,
        rate: 160000,
        label: 'Foundry Unit A (Assumed)',
        kind: 'point',
        pollutant: 'PM2.5',
        dataOrigin: 'assumed',
      },
      {
        id: 'src-amb-2',
        x: 28,
        y: 34,
        lat: 13.097,
        lng: 80.164,
        rate: 140000,
        label: 'Chemical Plant B (Assumed)',
        kind: 'point',
        pollutant: 'SO2',
        dataOrigin: 'assumed',
      },
      {
        id: 'src-amb-area',
        x: 24,
        y: 26,
        lat: 13.093,
        lng: 80.162,
        rate: 120000,
        label: 'Construction & Yard Dust Zone',
        kind: 'area',
        pollutant: 'PM10',
        dataOrigin: 'assumed',
        polygonCoords: [
          { lat: 13.092, lng: 80.160, x: 18, y: 20 },
          { lat: 13.092, lng: 80.164, x: 26, y: 20 },
          { lat: 13.095, lng: 80.164, x: 26, y: 28 },
          { lat: 13.095, lng: 80.160, x: 18, y: 28 },
        ],
      },
    ]),
  },
  {
    id: 'preset-calm-inversion',
    label: 'Calm Atmospheric Conditions',
    description: 'Low wind speed (0.6 m/s) causing localized pollutant accumulation near sources.',
    locationName: 'Central Chennai Basin',
    centerLat: 13.0827,
    centerLng: 80.2707,
    params: makePresetParams(13.0827, 80.2707, 2000, 'Central Chennai Basin', 0.6, 180, 22, [
      {
        id: 'src-calm-1',
        x: 30,
        y: 30,
        lat: 13.0827,
        lng: 80.2707,
        rate: 200000,
        label: 'Basin Stack (Assumed)',
        kind: 'point',
        pollutant: 'PM2.5',
        dataOrigin: 'assumed',
      },
    ]),
  },
  {
    id: 'preset-high-wind',
    label: 'High-Wind Dispersion',
    description: 'Strong sea-breeze advection (7.5 m/s) elongating the plume rapidly downwind.',
    locationName: 'Ennore Coast, Chennai',
    centerLat: 13.215,
    centerLng: 80.320,
    params: makePresetParams(13.215, 80.320, 3000, 'Ennore Coast, Chennai', 7.5, 115, 15, [
      {
        id: 'src-ennore-1',
        x: 42,
        y: 26,
        lat: 13.213,
        lng: 80.326,
        rate: 320000,
        label: 'Coastal Power Stack (Assumed)',
        kind: 'point',
        pollutant: 'SO2',
        dataOrigin: 'assumed',
      },
    ]),
  },
  {
    id: 'preset-rotational-wind',
    label: 'Synthetic Rotational Wind Demonstration',
    description: 'Educational non-uniform vortex wind field (∇×u ≠ 0) for Vector Calculus Lab.',
    locationName: 'Synthetic Calculus Domain',
    centerLat: 13.0827,
    centerLng: 80.2707,
    params: makePresetParams(
      13.0827,
      80.2707,
      2000,
      'Synthetic Vortex Field',
      3.0,
      270,
      10,
      [
        {
          id: 'src-vortex-1',
          x: 20,
          y: 30,
          lat: 13.0827,
          lng: 80.267,
          rate: 180000,
          label: 'Vortex Tracer Source',
          kind: 'point',
          pollutant: 'TRACER',
          dataOrigin: 'assumed',
        },
      ],
      'rotational'
    ),
  },
];

export function getDefaultScenarios(): SavedScenario[] {
  return GUIDED_PRESETS.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.label,
    createdAt: '2026-12-01T09:00:00Z',
    params: p.params as SimulationParams,
    snapshot: [],
    peakConc: 0,
    totalMass: 0,
    notes: p.description,
  }));
}
