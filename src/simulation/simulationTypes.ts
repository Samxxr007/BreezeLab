// BreezeLab 2.0 – Shared TypeScript Types
// Preserves all 1.0 solver/UI contracts while extending to geospatial domains,
// point/line/area sources, weather provenance, mass balance, hotspots, receptors,
// and monitoring station placement optimization.

export type PollutantType = 'PM2.5' | 'PM10' | 'CO' | 'NO2' | 'SO2' | 'TRACER';
export type ModelMode = 'eulerian' | 'gaussian' | 'particles';
export type BoundaryConditionType = 'open' | 'zero-gradient' | 'fixed' | 'no-flux';
export type WindFieldPreset = 'uniform' | 'rotational' | 'divergent' | 'convergent' | 'shear';

export interface GeoOrigin {
  lat: number;
  lng: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  projString: string;
}

export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
  centerLat: number;
  centerLng: number;
  label?: string;
}

export interface GridConfig {
  nx: number;         // number of columns
  ny: number;         // number of rows
  dx: number;         // cell width in metres
  dy: number;         // cell height in metres
  width: number;      // domain width in metres  (= nx * dx)
  height: number;     // domain height in metres (= ny * dy)
  origin?: GeoOrigin; // optional local UTM projection origin
  bounds?: GeoBounds; // geographic bounding box
}

export interface WindField {
  ux: number;           // x-component (m/s), positive = eastward
  uy: number;           // y-component (m/s), positive = northward
  speed: number;        // magnitude (m/s)
  directionDeg: number; // meteorological: degrees clockwise from North (wind FROM direction)
  vectorBearingDeg?: number; // direction wind blows TOWARD, clockwise from North
  preset?: WindFieldPreset;  // 'uniform' for real/manual wind, or synthetic math field
  shearStrength?: number;    // intensity for synthetic non-uniform fields (s^-1)
}

export type SourceKind = 'point' | 'line' | 'area';

export interface EmissionSource {
  id: string;
  x: number;          // fractional column index in [0, nx-1]
  y: number;          // fractional row index  in [0, ny-1]
  lat?: number;       // geographic latitude
  lng?: number;       // geographic longitude
  rate: number;       // emission rate (µg / s)
  label: string;
  color?: string;
  kind?: SourceKind;
  enabled?: boolean;
  pollutant?: PollutantType;
  dataOrigin?: 'assumed' | 'user' | 'estimated';
  // Point metadata
  stackHeightM?: number;
  stackDiameterM?: number;
  exhaustTempC?: number;
  exhaustVelocityMs?: number;
  startTimeS?: number;
  endTimeS?: number;
  intermittent?: boolean;
  // Line source metadata (road/highway)
  lineCoords?: Array<{ lat: number; lng: number; x?: number; y?: number }>;
  trafficVolumePerHr?: number;
  avgVehicleSpeedKmh?: number;
  // Area source metadata (industrial zone / construction)
  polygonCoords?: Array<{ lat: number; lng: number; x?: number; y?: number }>;
  areaDensityUgM2S?: number;
}

export interface WeatherSnapshot {
  mode: 'live' | 'historical' | 'manual';
  sourceLabel: string;
  timestamp: string;
  windSpeedMs: number;
  windFromDeg: number;
  temperatureC?: number;
  humidityPct?: number;
  pressureHpa?: number;
  precipitationMm?: number;
  resolutionNote?: string;
  isCachedFallback?: boolean;
  errorNote?: string;
}

export interface MassBalanceStats {
  initialMassUg: number;
  cumulativeInjectedUg: number;
  domainMassUg: number;
  boundaryOutflowUg: number;
  decayedMassUg: number;
  residualUg: number;
}

export interface SimulationParams {
  grid: GridConfig;
  wind: WindField;
  diffusion: number;       // D (m² / s)
  decayRate?: number;      // λ (s⁻¹) first-order removal
  boundaryType?: BoundaryConditionType;
  fixedBoundaryValue?: number;
  dt: number;              // requested time step (s)
  sources: EmissionSource[];
  duration: number;        // total simulation duration (s)
  animationSpeed: number;  // steps rendered per animation frame
  modelMode?: ModelMode;
  pollutant?: PollutantType;
  stabilityClass?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'; // Gaussian plume Pasquill-Gifford
  weather?: WeatherSnapshot;
}

export interface StabilityCheck {
  stable: boolean;
  combinedNumber: number;  // must be ≤ 1 for stability
  maxSafeDt: number;       // largest dt satisfying the combined constraint
  recommendedDt: number;
  message?: string;
}

export interface SimulationState {
  C: Float64Array;          // concentration field (µg/m²), row-major [ny × nx]
  t: number;                // current simulation time (s)
  step: number;             // step count
  params: SimulationParams;
  history: TimeSeriesPoint[];
  massBalance?: MassBalanceStats;
  isRunning: boolean;
  isComplete: boolean;
  selectedPoint: GridPoint | null;
  warningMessage?: string;
}

export interface TimeSeriesPoint {
  t: number;
  totalMass: number;    // ΣΣ C·dx·dy (µg)
  avgConc: number;      // mean concentration (µg/m²)
  maxConc: number;      // peak concentration (µg/m²)
  selectedConc: number; // concentration at user-selected point (µg/m²)
}

export interface GridPoint {
  col: number;
  row: number;
}

export interface SensitiveReceptor {
  id: string;
  name: string;
  category: 'school' | 'hospital' | 'residential' | 'commercial' | 'park' | 'road';
  lat: number;
  lng: number;
  col?: number;
  row?: number;
  currentConc?: number;
  peakConc?: number;
  timeSeries?: Array<{ t: number; conc: number }>;
  source: 'osm' | 'user';
}

export interface ExistingMonitoringStation {
  id: string;
  name: string;
  provider: 'CPCB' | 'OpenAQ' | 'UserCSV' | 'Manual';
  state?: string;
  city?: string;
  lat: number;
  lng: number;
  pollutantId?: string;
  minValue?: number;
  maxValue?: number;
  avgValue?: number;
  unit?: string;
  lastUpdated?: string;
}

export type StationCategory =
  | 'upwind_background'
  | 'industrial_boundary'
  | 'downwind_hotspot'
  | 'high_gradient'
  | 'sensitive_receptor'
  | 'roadside_traffic';

export interface RecommendedStation {
  id: string;
  lat: number;
  lng: number;
  col: number;
  row: number;
  category: StationCategory;
  suitabilityScore: number; // 0-100 normalized
  reason: string;
  predictedConcUgM2: number;
  dominantWindNote: string;
  nearbyReceptors: string[];
  incrementalCoveragePct: number;
  recommendedPollutants: PollutantType[];
  estimatedCostUsd: number;
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  params: SimulationParams;
  snapshot: TimeSeriesPoint[];
  peakConc: number;
  totalMass: number;
  notes?: string;
}

export type SimulationStatus = 'idle' | 'running' | 'paused' | 'complete' | 'error';

export interface ScenarioPreset {
  id: string;
  label: string;
  description: string;
  locationName: string;
  centerLat: number;
  centerLng: number;
  params: Partial<SimulationParams>;
}
