// BreezeLab 2.0 – Global Simulation Context & State Store
//
// Fixes the 1.0 multi-step animation bug by chaining numerical steps sequentially
// inside a single batch, tracks exact mass balance, stores timeline frames for
// scrubbing, and integrates geospatial domain, weather, receptors, and monitoring optimization.

import React, { createContext, useContext, useReducer, useEffect, useRef, useState } from 'react';
import type {
  EmissionSource,
  ExistingMonitoringStation,
  GridPoint,
  MassBalanceStats,
  RecommendedStation,
  SensitiveReceptor,
  SimulationParams,
  SimulationState,
  TimeSeriesPoint,
  WeatherSnapshot,
} from '../simulation/simulationTypes';
import { createGrid, idx } from '../simulation/grid';
import { checkStability, stepSolverWithStats } from '../simulation/solver';
import { computeGaussianPlumeField } from '../simulation/gaussianPlume';
import { integrateConcentration } from '../mathematics/integration';
import { GUIDED_PRESETS, loadSavedScenarios, saveScenario } from './persistence';
import { buildGeoreferencedGrid, gridCoordsToLatLng, latLngToGridCoords } from '../geospatial/projection';
import { meteorologicalToCartesian } from '../simulation/windFields';
import { evaluateReceptors } from '../analysis/hotspotReceptor';
import {
  DEFAULT_OPTIMIZER_CONFIG,
  optimizeMonitoringStations,
  type OptimizationResult,
  type OptimizerConfig,
} from '../optimization/stationOptimizer';

export interface TimelineFrame {
  t: number;
  C: Float64Array;
  step: number;
  history: TimeSeriesPoint[];
  massBalance?: MassBalanceStats;
}

interface SimulationContextType {
  state: SimulationState;
  timelineFrames: TimelineFrame[];
  seekTimeline: (t: number) => void;
  receptors: SensitiveReceptor[];
  setReceptors: (recs: SensitiveReceptor[]) => void;
  existingStations: ExistingMonitoringStation[];
  setExistingStations: (stations: ExistingMonitoringStation[]) => void;
  optimizationResult: OptimizationResult | null;
  optimizerConfig: OptimizerConfig;
  setOptimizerConfig: (cfg: OptimizerConfig) => void;
  runStationOptimization: () => void;
  selectedStation: RecommendedStation | null;
  setSelectedStation: (st: RecommendedStation | null) => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  stopSimulation: () => void;
  resetSimulation: () => void;
  stepSimulationOnce: () => void;
  updateParams: (params: Partial<SimulationParams>) => void;
  updateWind: (speed: number, windFromDeg: number) => void;
  applyWeatherSnapshot: (weather: WeatherSnapshot) => void;
  setGeographicDomain: (centerLat: number, centerLng: number, sizeM: number, label?: string) => void;
  addSource: (x: number, y: number, rate?: number, label?: string, extra?: Partial<EmissionSource>) => void;
  addGeoSource: (lat: number, lng: number, rate: number, label: string, extra?: Partial<EmissionSource>) => void;
  updateSource: (id: string, updates: Partial<EmissionSource>) => void;
  removeSource: (id: string) => void;
  clearSources: () => void;
  setSelectedPoint: (pt: GridPoint | null) => void;
  loadScenarioById: (id: string) => void;
  loadPresetById: (id: string) => void;
  saveCurrentScenario: (name: string) => void;
}

const DEFAULT_PARAMS: SimulationParams = GUIDED_PRESETS[0].params as SimulationParams;

const INITIAL_MASS_BALANCE: MassBalanceStats = {
  initialMassUg: 0,
  cumulativeInjectedUg: 0,
  domainMassUg: 0,
  boundaryOutflowUg: 0,
  decayedMassUg: 0,
  residualUg: 0,
};

function initSimulationState(): SimulationState {
  const { nx, ny } = DEFAULT_PARAMS.grid;
  return {
    C: createGrid(nx, ny),
    t: 0,
    step: 0,
    params: DEFAULT_PARAMS,
    history: [{ t: 0, totalMass: 0, avgConc: 0, maxConc: 0, selectedConc: 0 }],
    massBalance: INITIAL_MASS_BALANCE,
    isRunning: false,
    isComplete: false,
    selectedPoint: { col: 30, row: 30 },
  };
}

type SimulationAction =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'STOP' }
  | { type: 'RESET' }
  | {
      type: 'BATCH_STEP';
      newC: Float64Array;
      newT: number;
      stepsExecuted: number;
      newHistoryPoints: TimeSeriesPoint[];
      injectedUg: number;
      outflowUg: number;
      decayedUg: number;
    }
  | { type: 'SEEK'; frame: TimelineFrame }
  | { type: 'UPDATE_PARAMS'; updates: Partial<SimulationParams> }
  | { type: 'SET_SELECTED_POINT'; pt: GridPoint | null }
  | { type: 'LOAD_PARAMS'; params: SimulationParams }
  | { type: 'SET_WARNING'; msg?: string };

function simulationReducer(state: SimulationState, action: SimulationAction): SimulationState {
  switch (action.type) {
    case 'START':
      return { ...state, isRunning: true, isComplete: false };
    case 'PAUSE':
      return { ...state, isRunning: false };
    case 'STOP':
      return { ...state, isRunning: false, isComplete: true };
    case 'RESET': {
      const { nx, ny } = state.params.grid;
      return {
        ...state,
        C: createGrid(nx, ny),
        t: 0,
        step: 0,
        isRunning: false,
        isComplete: false,
        history: [{ t: 0, totalMass: 0, avgConc: 0, maxConc: 0, selectedConc: 0 }],
        massBalance: INITIAL_MASS_BALANCE,
        warningMessage: undefined,
      };
    }
    case 'BATCH_STEP': {
      const isComplete = action.newT >= state.params.duration;
      const history = [...state.history, ...action.newHistoryPoints];
      while (history.length > 240) history.shift();

      const { nx, ny, dx, dy } = state.params.grid;
      const domainMassUg = integrateConcentration(action.newC, nx, ny, dx, dy).totalMass;
      const prevMb = state.massBalance ?? INITIAL_MASS_BALANCE;
      const cumulativeInjectedUg = prevMb.cumulativeInjectedUg + action.injectedUg;
      const boundaryOutflowUg = prevMb.boundaryOutflowUg + action.outflowUg;
      const decayedMassUg = prevMb.decayedMassUg + action.decayedUg;
      const expectedDomain =
        prevMb.initialMassUg + cumulativeInjectedUg - boundaryOutflowUg - decayedMassUg;
      const residualUg = domainMassUg - expectedDomain;

      return {
        ...state,
        C: action.newC,
        t: action.newT,
        step: state.step + action.stepsExecuted,
        history,
        massBalance: {
          initialMassUg: prevMb.initialMassUg,
          cumulativeInjectedUg,
          domainMassUg,
          boundaryOutflowUg,
          decayedMassUg,
          residualUg,
        },
        isRunning: isComplete ? false : state.isRunning,
        isComplete,
      };
    }
    case 'SEEK':
      return { ...state, C: new Float64Array(action.frame.C), t: action.frame.t, step: action.frame.step, history: action.frame.history, massBalance: action.frame.massBalance, isComplete: action.frame.t >= state.params.duration, isRunning: false };
    case 'UPDATE_PARAMS': {
      const newParams = { ...state.params, ...action.updates };
      const stab = checkStability(newParams);
      const gridChanged =
        newParams.grid.nx !== state.params.grid.nx || newParams.grid.ny !== state.params.grid.ny;
      if (gridChanged) return simulationReducer(state, { type: 'LOAD_PARAMS', params: newParams });
      const C = state.C;
      return {
        ...state,
        C,
        params: newParams,
        warningMessage: stab.message,
      };
    }
    case 'SET_SELECTED_POINT':
      return { ...state, selectedPoint: action.pt };
    case 'LOAD_PARAMS': {
      const { nx, ny } = action.params.grid;
      return {
        ...state,
        C: createGrid(nx, ny),
        t: 0,
        step: 0,
        params: action.params,
        selectedPoint: { col: Math.floor(nx / 2), row: Math.floor(ny / 2) },
        isRunning: false,
        isComplete: false,
        history: [{ t: 0, totalMass: 0, avgConc: 0, maxConc: 0, selectedConc: 0 }],
        massBalance: INITIAL_MASS_BALANCE,
        warningMessage: checkStability(action.params).message,
      };
    }
    case 'SET_WARNING':
      return { ...state, warningMessage: action.msg };
    default:
      return state;
  }
}

const SimulationContext = createContext<SimulationContextType | undefined>(undefined);

const DEFAULT_CHENNAI_RECEPTORS: SensitiveReceptor[] = [
  {
    id: 'rec-default-1',
    name: 'Manali Govt High School (Sample)',
    category: 'school',
    lat: 13.168,
    lng: 80.258,
    source: 'user',
  },
  {
    id: 'rec-default-2',
    name: 'Tondiarpet Community Hospital (Sample)',
    category: 'hospital',
    lat: 13.156,
    lng: 80.266,
    source: 'user',
  },
  {
    id: 'rec-default-3',
    name: 'Madhavaram Residential Sector (Sample)',
    category: 'residential',
    lat: 13.160,
    lng: 80.254,
    source: 'user',
  },
];

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(simulationReducer, undefined, initSimulationState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const animFrameRef = useRef<number | null>(null);

  const [timelineFrames, setTimelineFrames] = useState<TimelineFrame[]>([]);
  const [receptors, setReceptors] = useState<SensitiveReceptor[]>(DEFAULT_CHENNAI_RECEPTORS);
  const [existingStations, setExistingStations] = useState<ExistingMonitoringStation[]>([]);
  const [optimizerConfig, setOptimizerConfig] = useState<OptimizerConfig>(DEFAULT_OPTIMIZER_CONFIG);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [selectedStation, setSelectedStation] = useState<RecommendedStation | null>(null);

  // Execute N sequential steps reliably, chaining every C_n -> C_{n+1}
  const executeBatch = (numSteps: number) => {
    const cur = stateRef.current;
    if (cur.isComplete) return;

    if (cur.params.modelMode === 'gaussian') {
      const gRes = computeGaussianPlumeField(cur.params);
      const { nx, ny, dx, dy } = cur.params.grid;
      const summary = integrateConcentration(gRes.field, nx, ny, dx, dy);
      const selVal = cur.selectedPoint
        ? gRes.field[idx(cur.selectedPoint.col, cur.selectedPoint.row, nx)]
        : 0;
      dispatch({
        type: 'BATCH_STEP',
        newC: gRes.field,
        newT: cur.params.duration,
        stepsExecuted: 1,
        newHistoryPoints: [
          {
            t: cur.params.duration,
            totalMass: summary.totalMass,
            avgConc: summary.averageConcentration,
            maxConc: summary.maxConcentration,
            selectedConc: selVal,
          },
        ],
        injectedUg: summary.totalMass,
        outflowUg: 0,
        decayedUg: 0,
      });
      if (gRes.warning) dispatch({ type: 'SET_WARNING', msg: gRes.warning });
      return;
    }

    try {
      let currentC = cur.C;
      let t = cur.t;
      let totalInjected = 0;
      let totalOutflow = 0;
      let totalDecayed = 0;
      let stepsExecuted = 0;
      const newPoints: TimeSeriesPoint[] = [];
      const { nx, ny, dx, dy } = cur.params.grid;

      for (let s = 0; s < numSteps; s++) {
        if (t >= cur.params.duration) break;
        const stepDt = Math.min(cur.params.dt, Number((cur.params.duration - t).toFixed(4)));
        const stepParams = stepDt === cur.params.dt ? cur.params : { ...cur.params, dt: stepDt };
        const res = stepSolverWithStats(currentC, stepParams, t);
        currentC = res.nextC;
        t = Number((t + stepDt).toFixed(4));
        totalInjected += res.injectedMassUg;
        totalOutflow += res.boundaryOutflowUg;
        totalDecayed += res.decayedMassUg;
        stepsExecuted++;

        const summary = integrateConcentration(currentC, nx, ny, dx, dy);
        let selVal = 0;
        if (cur.selectedPoint) {
          const { col, row } = cur.selectedPoint;
          if (col >= 0 && col < nx && row >= 0 && row < ny) {
            selVal = currentC[idx(col, row, nx)];
          }
        }
        newPoints.push({
          t,
          totalMass: summary.totalMass,
          avgConc: summary.averageConcentration,
          maxConc: summary.maxConcentration,
          selectedConc: selVal,
        });
      }

      if (stepsExecuted === 0) return;

      dispatch({
        type: 'BATCH_STEP',
        newC: currentC,
        newT: t,
        stepsExecuted,
        newHistoryPoints: newPoints,
        injectedUg: totalInjected,
        outflowUg: totalOutflow,
        decayedUg: totalDecayed,
      });


    } catch (err: unknown) {
      dispatch({ type: 'PAUSE' });
      dispatch({
        type: 'SET_WARNING',
        msg: `Simulation halted: ${err instanceof Error ? err.message : 'Solver error'}`,
      });
    }
  };

  useEffect(() => {
    if (!state.isRunning) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    let active = true;
    const loop = () => {
      if (!active) return;
      const cur = stateRef.current;
      if (cur.isRunning && !cur.isComplete) {
        const stepsPerFrame = Math.max(1, Math.min(8, cur.params.animationSpeed));
        executeBatch(stepsPerFrame);
      }
      if (stateRef.current.isRunning && !stateRef.current.isComplete) {
        animFrameRef.current = requestAnimationFrame(loop);
      }
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      active = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [state.isRunning]);

  // Capture complete post-reducer snapshots, including cumulative diagnostics.
  useEffect(() => {
    if (state.step === 0) return;
    setTimelineFrames(prev => {
      const duplicate = prev.find(f => f.t === state.t && f.step === state.step);
      if (duplicate && !state.isRunning) return prev;
      const frame = { t: state.t, C: new Float64Array(state.C), step: state.step, history: [...state.history], massBalance: state.massBalance };
      return [...prev.filter(f => f.t < state.t), frame].slice(-60);
    });
  }, [state.step, state.t, state.C]);

  const startSimulation = () => dispatch({ type: 'START' });
  const pauseSimulation = () => dispatch({ type: 'PAUSE' });
  const stopSimulation = () => dispatch({ type: 'STOP' });
  const resetSimulation = () => {
    setTimelineFrames([]);
    setOptimizationResult(null);
    setSelectedStation(null);
    dispatch({ type: 'RESET' });
  };
  const stepSimulationOnce = () => executeBatch(1);

  const seekTimeline = (targetT: number) => {
    if (timelineFrames.length === 0) return;
    let closest = timelineFrames[0];
    let minDiff = Math.abs(closest.t - targetT);
    for (const f of timelineFrames) {
      const d = Math.abs(f.t - targetT);
      if (d < minDiff) {
        minDiff = d;
        closest = f;
      }
    }
    dispatch({ type: 'SEEK', frame: closest });
  };

  const updateParams = (updates: Partial<SimulationParams>) => {
    dispatch({ type: 'UPDATE_PARAMS', updates });
  };

  const updateWind = (speed: number, windFromDeg: number) => {
    const { ux, uy } = meteorologicalToCartesian(speed, windFromDeg);
    dispatch({
      type: 'UPDATE_PARAMS',
      updates: {
        weather: { mode: "manual", sourceLabel: "Manual wind override", timestamp: new Date().toISOString(), windSpeedMs: speed, windFromDeg },
        wind: {
          ...stateRef.current.params.wind,
          speed,
          directionDeg: windFromDeg,
          ux,
          uy,
        },
      },
    });
  };

  const applyWeatherSnapshot = (weather: WeatherSnapshot) => {
    const { ux, uy } = meteorologicalToCartesian(weather.windSpeedMs, weather.windFromDeg);
    dispatch({
      type: 'UPDATE_PARAMS',
      updates: {
        weather,
        wind: {
          ...stateRef.current.params.wind,
          speed: weather.windSpeedMs,
          directionDeg: weather.windFromDeg,
          ux,
          uy,
        },
      },
    });
  };

  const setGeographicDomain = (centerLat: number, centerLng: number, sizeM: number, label?: string) => {
    const cur = stateRef.current;
    const newGrid = buildGeoreferencedGrid(
      centerLat,
      centerLng,
      sizeM,
      sizeM,
      cur.params.grid.nx,
      cur.params.grid.ny,
      label
    );
    // Reproject existing sources if they have lat/lng, otherwise keep centered
    const remappedSources = cur.params.sources.map((s) => {
      if (s.lat !== undefined && s.lng !== undefined) {
        const gc = latLngToGridCoords(s.lat, s.lng, newGrid);
        return { ...s, x: gc.x, y: gc.y, enabled: gc.inside ? s.enabled : false,
          lineCoords: s.lineCoords?.map(pt => ({ ...pt, ...latLngToGridCoords(pt.lat, pt.lng, newGrid) })),
          polygonCoords: s.polygonCoords?.map(pt => ({ ...pt, ...latLngToGridCoords(pt.lat, pt.lng, newGrid) })) };
      }
      const ll = gridCoordsToLatLng(s.x, s.y, newGrid);
      return { ...s, lat: ll.lat, lng: ll.lng };
    });

    setTimelineFrames([]);
    setReceptors([]);
    setExistingStations([]);
    setOptimizationResult(null);
    setSelectedStation(null);
    dispatch({
      type: 'LOAD_PARAMS',
      params: { ...cur.params, grid: newGrid, sources: remappedSources },
    });
  };

  const addSource = (
    x: number,
    y: number,
    rate = 150000,
    label = 'Emission Source',
    extra?: Partial<EmissionSource>
  ) => {
    const ll = gridCoordsToLatLng(x, y, stateRef.current.params.grid);
    const newSrc: EmissionSource = {
      id: 'src_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      x,
      y,
      lat: ll.lat,
      lng: ll.lng,
      rate,
      label,
      color: '#FFFFFF',
      kind: 'point',
      enabled: true,
      pollutant: stateRef.current.params.pollutant ?? 'PM2.5',
      dataOrigin: 'user',
      ...extra,
    };
    dispatch({
      type: 'UPDATE_PARAMS',
      updates: { sources: [...stateRef.current.params.sources, newSrc] },
    });
  };

  const addGeoSource = (
    lat: number,
    lng: number,
    rate: number,
    label: string,
    extra?: Partial<EmissionSource>
  ) => {
    const gc = latLngToGridCoords(lat, lng, stateRef.current.params.grid);
    const lineCoords = extra?.lineCoords?.map((pt) => {
      const lgc = latLngToGridCoords(pt.lat, pt.lng, stateRef.current.params.grid);
      return { ...pt, x: lgc.x, y: lgc.y };
    });
    const polygonCoords = extra?.polygonCoords?.map((pt) => {
      const pgc = latLngToGridCoords(pt.lat, pt.lng, stateRef.current.params.grid);
      return { ...pt, x: pgc.x, y: pgc.y };
    });

    const newSrc: EmissionSource = {
      id: 'src_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      x: gc.x,
      y: gc.y,
      lat,
      lng,
      rate,
      label,
      color: '#FFFFFF',
      kind: extra?.kind ?? 'point',
      enabled: true,
      pollutant: stateRef.current.params.pollutant ?? 'PM2.5',
      dataOrigin: 'user',
      ...extra,
      lineCoords,
      polygonCoords,
    };
    dispatch({
      type: 'UPDATE_PARAMS',
      updates: { sources: [...stateRef.current.params.sources, newSrc] },
    });
  };

  const updateSource = (id: string, updates: Partial<EmissionSource>) => {
    const updated = stateRef.current.params.sources.map((s) => (s.id === id ? { ...s, ...updates } : s));
    dispatch({ type: 'UPDATE_PARAMS', updates: { sources: updated } });
  };

  const removeSource = (id: string) => {
    dispatch({
      type: 'UPDATE_PARAMS',
      updates: { sources: stateRef.current.params.sources.filter((s) => s.id !== id) },
    });
  };

  const clearSources = () => {
    dispatch({ type: 'UPDATE_PARAMS', updates: { sources: [] } });
  };

  const setSelectedPoint = (pt: GridPoint | null) => {
    dispatch({ type: 'SET_SELECTED_POINT', pt });
  };

  const loadScenarioById = (id: string) => {
    const scenarios = loadSavedScenarios();
    const found = scenarios.find((s) => s.id === id);
    if (found) {
      setTimelineFrames([]);
      setOptimizationResult(null);
      setSelectedStation(null);
      setReceptors([]);
      setExistingStations([]);
      dispatch({ type: 'LOAD_PARAMS', params: found.params });
    }
  };

  const loadPresetById = (id: string) => {
    const preset = GUIDED_PRESETS.find((p) => p.id === id);
    if (preset) {
      setTimelineFrames([]);
      setOptimizationResult(null);
      setSelectedStation(null);
      setReceptors([]);
      setExistingStations([]);
      dispatch({ type: 'LOAD_PARAMS', params: preset.params as SimulationParams });
    }
  };

  const saveCurrentScenario = (name: string) => {
    const cur = stateRef.current;
    const { nx, ny, dx, dy } = cur.params.grid;
    const summary = integrateConcentration(cur.C, nx, ny, dx, dy);
    saveScenario(name, cur.params, cur.history, summary.maxConcentration, summary.totalMass);
  };

  const runStationOptimization = () => {
    const cur = stateRef.current;
    const evaluatedRecs = evaluateReceptors(cur.C, cur.params.grid, receptors);
    setReceptors(evaluatedRecs);
    const res = optimizeMonitoringStations(
      cur.C,
      cur.params,
      evaluatedRecs,
      existingStations,
      optimizerConfig
    );
    setOptimizationResult(res);
    setSelectedStation(res.recommendations[0] ?? null);
  };

  return (
    <SimulationContext.Provider
      value={{
        state,
        timelineFrames,
        seekTimeline,
        receptors,
        setReceptors,
        existingStations,
        setExistingStations,
        optimizationResult,
        optimizerConfig,
        setOptimizerConfig,
        runStationOptimization,
        selectedStation,
        setSelectedStation,
        startSimulation,
        pauseSimulation,
        stopSimulation,
        resetSimulation,
        stepSimulationOnce,
        updateParams,
        updateWind,
        applyWeatherSnapshot,
        setGeographicDomain,
        addSource,
        addGeoSource,
        updateSource,
        removeSource,
        clearSources,
        setSelectedPoint,
        loadScenarioById,
        loadPresetById,
        saveCurrentScenario,
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export const useSimulation = (): SimulationContextType => {
  const context = useContext(SimulationContext);
  if (!context) {
    throw new Error('useSimulation must be used within a SimulationProvider');
  }
  return context;
};

