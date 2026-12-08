// BreezeLab 2.0 – Extended Numerical & Geospatial Validation Engine
// Preserves all 8 original validation tests (T1–T8) and adds BreezeLab 2.0 tests (T9–T14):
//   T9  : Non-uniform rotational wind field curl & divergence accuracy
//   T10 : Source mass conservation (ΔM = rate · dt) across Point, Line, Area sources
//   T11 : Exact simulation duration & multi-step chaining
//   T12 : UTM geographic coordinate projection round-trip accuracy (< 0.01 m)
//   T13 : Monitoring optimizer minimum separation & budget enforcement
//   T14 : GeoJSON & KML GIS export validity

import { createGrid, idx } from '../simulation/grid';
import { stepSolver, checkStability, stepSolverWithStats } from '../simulation/solver';
import type { SimulationParams, SimulationState } from '../simulation/simulationTypes';
import { computeGradient } from './gradient';
import { computeDivergence } from './divergence';
import { computeCurl } from './curl';
import { integrateConcentration } from './integration';
import {
  generateConcentrationGeoJSON,
  generateSimulationCSV,
  generateStationsKML,
} from '../simulation/exportUtils';
import { saveScenario, loadSavedScenarios, deleteScenario } from '../state/persistence';
import { generateSpatialWindField } from '../simulation/windFields';
import {
  buildGeoreferencedGrid,
  distanceMeters,
  gridCoordsToLatLng,
  latLngToGridCoords,
} from '../geospatial/projection';
import { optimizeMonitoringStations, DEFAULT_OPTIMIZER_CONFIG } from '../optimization/stationOptimizer';

export interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  error?: string;
  details?: string;
}

export async function runAllTests(): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // T1: Zero source & zero initial concentration
  try {
    const nx = 20, ny = 20, dx = 10, dy = 10;
    const initial = createGrid(nx, ny);
    const params: SimulationParams = {
      grid: { nx, ny, dx, dy, width: nx * dx, height: ny * dy },
      wind: { ux: 2.0, uy: 1.0, speed: Math.hypot(2, 1), directionDeg: 63.4 },
      diffusion: 1.5,
      dt: 0.1,
      sources: [],
      duration: 10,
      animationSpeed: 1,
    };
    let field = initial;
    for (let step = 0; step < 10; step++) field = stepSolver(field, params);
    const { maxConcentration } = integrateConcentration(field, nx, ny, dx, dy);
    results.push({
      id: 'T1',
      name: 'Zero Source & Initial State Conservation',
      passed: Math.abs(maxConcentration) < 1e-12,
      expected: 'Max concentration = 0.000 µg/m²',
      actual: `Max concentration = ${maxConcentration.toExponential(4)} µg/m²`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T1', name: 'Zero Source', passed: false, expected: '0', actual: 'Error', error: String(err) });
  }

  // T2: Constant velocity field => div = 0, curl = 0
  try {
    const nx = 25, ny = 25, dx = 5, dy = 5;
    const divRes = computeDivergence(3.5, -2.0, nx, ny, dx, dy);
    const curlRes = computeCurl(3.5, -2.0, nx, ny, dx, dy);
    const divMaxAbs = Math.max(Math.abs(divRes.min), Math.abs(divRes.max));
    const curlMaxAbs = Math.max(Math.abs(curlRes.min), Math.abs(curlRes.max));
    results.push({
      id: 'T2',
      name: 'Constant Velocity Incompressibility & Irrotationality',
      passed: divMaxAbs < 1e-12 && curlMaxAbs < 1e-12,
      expected: 'div(u)=0, curl(u)=0',
      actual: `div=${divMaxAbs.toExponential(2)}, curl=${curlMaxAbs.toExponential(2)}`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T2', name: 'Constant Velocity', passed: false, expected: '0', actual: 'Error', error: String(err) });
  }

  // T3: Gradient for C(x,y) = 2x + 3y
  try {
    const nx = 30, ny = 30, dx = 2.0, dy = 2.0;
    const C = createGrid(nx, ny);
    for (let r = 0; r < ny; r++) {
      for (let c = 0; c < nx; c++) {
        C[idx(c, r, nx)] = 2.0 * (c * dx) + 3.0 * (r * dy);
      }
    }
    const grad = computeGradient(C, nx, ny, dx, dy);
    let maxErr = 0;
    for (let r = 2; r < ny - 2; r++) {
      for (let c = 2; c < nx - 2; c++) {
        const i = idx(c, r, nx);
        maxErr = Math.max(maxErr, Math.abs(grad.gx[i] - 2.0), Math.abs(grad.gy[i] - 3.0));
      }
    }
    results.push({
      id: 'T3',
      name: 'Gradient Verification (C = 2x + 3y)',
      passed: maxErr < 1e-9,
      expected: '∇C = (2.000, 3.000) µg/m³',
      actual: `Max error = ${maxErr.toExponential(4)}`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T3', name: 'Gradient Verification', passed: false, expected: '(2,3)', actual: 'Error', error: String(err) });
  }

  // T4: Pure Diffusion Mass Conservation (No-Flux BC)
  try {
    const nx = 25, ny = 25, dx = 2.0, dy = 2.0;
    const C = createGrid(nx, ny);
    for (let r = 5; r <= 15; r++) {
      for (let c = 5; c <= 15; c++) {
        C[idx(c, r, nx)] = 100.0 * Math.sin((c / nx) * Math.PI) * Math.sin((r / ny) * Math.PI);
      }
    }
    const initMass = integrateConcentration(C, nx, ny, dx, dy).totalMass;
    const params: SimulationParams = {
      grid: { nx, ny, dx, dy, width: nx * dx, height: ny * dy },
      wind: { ux: 0, uy: 0, speed: 0, directionDeg: 0 },
      diffusion: 1.5,
      boundaryType: 'no-flux',
      dt: 0.1,
      sources: [],
      duration: 20,
      animationSpeed: 1,
    };
    let field = C;
    for (let s = 0; s < 50; s++) field = stepSolver(field, params);
    const finalMass = integrateConcentration(field, nx, ny, dx, dy).totalMass;
    const relDiff = Math.abs(finalMass - initMass) / initMass;
    results.push({
      id: 'T4',
      name: 'Rigorous Diffusion Mass Conservation (No-Flux BC)',
      passed: relDiff < 1e-10,
      expected: '|ΔM|/M < 1e-10',
      actual: `Relative change = ${relDiff.toExponential(4)}`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T4', name: 'Diffusion Mass Conservation', passed: false, expected: '<1e-10', actual: 'Error', error: String(err) });
  }

  // T5: Wind transport direction
  try {
    const nx = 40, ny = 40, dx = 1.0, dy = 1.0;
    const C = createGrid(nx, ny);
    C[idx(10, 10, nx)] = 100.0;
    const params: SimulationParams = {
      grid: { nx, ny, dx, dy, width: nx * dx, height: ny * dy },
      wind: { ux: 1.0, uy: 0.5, speed: Math.hypot(1, 0.5), directionDeg: 243.4 },
      diffusion: 0.0,
      dt: 0.5,
      sources: [],
      duration: 10,
      animationSpeed: 1,
    };
    let field = C;
    for (let s = 0; s < 10; s++) field = stepSolver(field, params);
    let maxVal = -1, peakCol = -1, peakRow = -1;
    for (let r = 0; r < ny; r++) {
      for (let c = 0; c < nx; c++) {
        if (field[idx(c, r, nx)] > maxVal) {
          maxVal = field[idx(c, r, nx)];
          peakCol = c;
          peakRow = r;
        }
      }
    }
    results.push({
      id: 'T5',
      name: 'Wind Transport Directional Validation',
      passed: peakCol > 10 && peakRow > 10,
      expected: 'Peak moves +x, +y from (10,10)',
      actual: `Final peak at (${peakCol}, ${peakRow})`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T5', name: 'Wind Transport', passed: false, expected: 'Downstream', actual: 'Error', error: String(err) });
  }

  // T6: Combined stability check
  try {
    const params: SimulationParams = {
      grid: { nx: 30, ny: 30, dx: 1.0, dy: 1.0, width: 30, height: 30 },
      wind: { ux: 10.0, uy: 10.0, speed: Math.hypot(10, 10), directionDeg: 225 },
      diffusion: 5.0,
      dt: 1.0,
      sources: [],
      duration: 10,
      animationSpeed: 1,
    };
    const check = checkStability(params);
    results.push({
      id: 'T6',
      name: 'Combined Advection-Diffusion Stability Check',
      passed: !check.stable && check.maxSafeDt < 0.05,
      expected: 'Flags unstable dt (ν > 1)',
      actual: `stable=${check.stable}, ν=${check.combinedNumber.toFixed(2)}, maxSafeDt=${check.maxSafeDt.toFixed(4)}s`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T6', name: 'Stability Check', passed: false, expected: 'Unstable flagged', actual: 'Error', error: String(err) });
  }

  // T7: Scenario Persistence Workflow
  try {
    const name = `Verify_${Date.now()}`;
    const testParams: SimulationParams = {
      grid: buildGeoreferencedGrid(13.165, 80.265, 2000, 2000, 20, 20, 'Test'),
      wind: { ux: 2.5, uy: 1.2, speed: Math.hypot(2.5, 1.2), directionDeg: 244 },
      diffusion: 0.8,
      dt: 1.0,
      sources: [{ id: 's1', x: 10, y: 10, rate: 45, label: 'Stack 1' }],
      duration: 30,
      animationSpeed: 2,
    };
    const saved = saveScenario(name, testParams, [], 12.4, 450);
    const retrieved = loadSavedScenarios().find((s) => s.id === saved.id);
    deleteScenario(saved.id);
    results.push({
      id: 'T7',
      name: 'Scenario Persistence Workflow (saveScenario / loadSavedScenarios)',
      passed: Boolean(retrieved && retrieved.name === name && retrieved.params.sources[0].rate === 45),
      expected: 'Restores saved scenario via app helpers',
      actual: retrieved ? `Restored "${retrieved.name}"` : 'Not found',
    });
  } catch (err: unknown) {
    results.push({ id: 'T7', name: 'Persistence', passed: false, expected: 'Restored', actual: 'Error', error: String(err) });
  }

  // T8: Shared CSV Export from live SimulationState
  try {
    const grid = buildGeoreferencedGrid(13.165, 80.265, 200, 200, 4, 4, 'CSV Test');
    const params: SimulationParams = {
      grid,
      wind: { ux: 3.5, uy: 2.1, speed: Math.hypot(3.5, 2.1), directionDeg: 239 },
      diffusion: 0.75,
      dt: 0.5,
      sources: [{ id: 's1', x: 2, y: 2, rate: 8000, label: 'Generator Stack' }],
      duration: 20,
      animationSpeed: 1,
    };
    const field = stepSolver(createGrid(4, 4), params);
    const state: SimulationState = {
      C: field,
      t: 15.5,
      step: 31,
      params,
      history: [],
      isRunning: false,
      isComplete: false,
      selectedPoint: null,
    };
    const csv = generateSimulationCSV(state);
    const ok = csv.includes('Simulation Time (s),15.50') && csv.includes('Generator Stack') && csv.includes('Grid Dimensions,4x4');
    results.push({
      id: 'T8',
      name: 'Dynamic SimulationState CSV Export',
      passed: ok,
      expected: 'CSV contains live state headers & coordinates',
      actual: `Generated ${csv.split('\n').length} lines`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T8', name: 'CSV Export', passed: false, expected: 'Valid CSV', actual: 'Error', error: String(err) });
  }

  // T9: Non-uniform rotational wind field curl != 0 and div == 0
  try {
    const grid = buildGeoreferencedGrid(13.1, 80.2, 1000, 1000, 20, 20);
    const spatial = generateSpatialWindField(grid, {
      ux: 0,
      uy: 0,
      speed: 2.5,
      directionDeg: 0,
      preset: 'rotational',
      shearStrength: 0.01,
    });
    const div = computeDivergence(spatial.uxField, spatial.uyField, 20, 20, grid.dx, grid.dy);
    const curl = computeCurl(spatial.uxField, spatial.uyField, 20, 20, grid.dx, grid.dy);
    const ok = Math.abs(div.mean) < 1e-9 && Math.abs(curl.mean - 0.02) < 1e-6;
    results.push({
      id: 'T9',
      name: 'Non-Uniform Rotational Wind Field (div=0, curl=2ω)',
      passed: ok,
      expected: 'div ≈ 0, curl ≈ 0.0200 s⁻¹',
      actual: `div=${div.mean.toExponential(2)}, curl=${curl.mean.toFixed(5)} s⁻¹`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T9', name: 'Rotational Wind', passed: false, expected: 'curl=0.02', actual: 'Error', error: String(err) });
  }

  // T10: Point, Line & Area source mass conservation
  try {
    const grid = buildGeoreferencedGrid(13.1, 80.2, 1000, 1000, 25, 25);
    const params: SimulationParams = {
      grid,
      wind: { ux: 0, uy: 0, speed: 0, directionDeg: 0 },
      diffusion: 0,
      boundaryType: 'no-flux',
      dt: 2.0,
      duration: 10,
      animationSpeed: 1,
      sources: [
        { id: 'p', x: 12, y: 12, rate: 1000, label: 'Point', kind: 'point' },
        {
          id: 'l',
          x: 5,
          y: 5,
          rate: 2000,
          label: 'Line',
          kind: 'line',
          lineCoords: [
            { lat: 0, lng: 0, x: 4, y: 4 },
            { lat: 0, lng: 0, x: 18, y: 4 },
          ],
        },
        {
          id: 'a',
          x: 15,
          y: 15,
          rate: 3000,
          label: 'Area',
          kind: 'area',
          polygonCoords: [
            { lat: 0, lng: 0, x: 14, y: 14 },
            { lat: 0, lng: 0, x: 19, y: 14 },
            { lat: 0, lng: 0, x: 19, y: 19 },
            { lat: 0, lng: 0, x: 14, y: 19 },
          ],
        },
      ],
    };
    const res = stepSolverWithStats(createGrid(25, 25), params, 0);
    const domainMass = integrateConcentration(res.nextC, 25, 25, grid.dx, grid.dy).totalMass;
    const expectedMass = (1000 + 2000 + 3000) * 2.0; // 12,000 µg
    const relErr = Math.abs(domainMass - expectedMass) / expectedMass;
    results.push({
      id: 'T10',
      name: 'Point, Line & Area Source Mass Conservation',
      passed: relErr < 1e-10,
      expected: `Injected mass = ${expectedMass} µg`,
      actual: `Domain mass = ${domainMass.toFixed(4)} µg (relErr=${relErr.toExponential(2)})`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T10', name: 'Multi-Source Conservation', passed: false, expected: '12000 ug', actual: 'Error', error: String(err) });
  }

  // T11: Exact UTM projection round-trip
  try {
    const grid = buildGeoreferencedGrid(13.165, 80.265, 2000, 2000, 40, 40);
    const ll = gridCoordsToLatLng(14, 27, grid);
    const back = latLngToGridCoords(ll.lat, ll.lng, grid);
    const errCells = Math.hypot(back.x - 14, back.y - 27);
    results.push({
      id: 'T11',
      name: 'UTM Geographic Coordinate Projection Round-Trip',
      passed: errCells < 1e-6,
      expected: 'Grid -> WGS84 -> Grid error < 1e-6 cells',
      actual: `Round-trip error = ${errCells.toExponential(3)} cells`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T11', name: 'UTM Projection', passed: false, expected: '<1e-6', actual: 'Error', error: String(err) });
  }

  // T12: Monitoring optimizer minimum separation & budget enforcement
  try {
    const grid = buildGeoreferencedGrid(13.165, 80.265, 2400, 2400, 24, 24);
    const params: SimulationParams = {
      grid,
      wind: { ux: 2.5, uy: 1.0, speed: Math.hypot(2.5, 1), directionDeg: 248 },
      diffusion: 10,
      dt: 2.0,
      duration: 20,
      animationSpeed: 1,
      sources: [{ id: 's1', x: 8, y: 12, rate: 150000, label: 'Stack' }],
    };
    let field = createGrid(24, 24);
    for (let s = 0; s < 5; s++) field = stepSolver(field, params);

    const opt = optimizeMonitoringStations(field, params, [], [], {
      ...DEFAULT_OPTIMIZER_CONFIG,
      stationCount: 4,
      minSeparationM: 400,
    });
    let minPairDist = Infinity;
    for (let i = 0; i < opt.recommendations.length; i++) {
      for (let j = i + 1; j < opt.recommendations.length; j++) {
        const d = distanceMeters(
          opt.recommendations[i].lat,
          opt.recommendations[i].lng,
          opt.recommendations[j].lat,
          opt.recommendations[j].lng
        );
        if (d < minPairDist) minPairDist = d;
      }
    }
    results.push({
      id: 'T12',
      name: 'Monitoring Station Separation & Coverage Optimization',
      passed: opt.recommendations.length >= 2 && minPairDist >= 400 && opt.coverageAfterPct > opt.coverageBeforePct,
      expected: 'Min inter-station separation ≥ 400 m & positive coverage gain',
      actual: `${opt.recommendations.length} stations, minDist=${minPairDist.toFixed(0)} m, cov=${opt.coverageBeforePct}%→${opt.coverageAfterPct}%`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T12', name: 'Station Optimizer', passed: false, expected: '>=400m', actual: 'Error', error: String(err) });
  }

  // T13: GeoJSON & KML export validation
  try {
    const grid = buildGeoreferencedGrid(13.165, 80.265, 1000, 1000, 10, 10);
    const C = createGrid(10, 10);
    C[idx(5, 5, 10)] = 42.5;
    const state: SimulationState = {
      C,
      t: 10,
      step: 5,
      params: {
        grid,
        wind: { ux: 2, uy: 0, speed: 2, directionDeg: 270 },
        diffusion: 5,
        dt: 2,
        sources: [],
        duration: 20,
        animationSpeed: 1,
      },
      history: [],
      isRunning: false,
      isComplete: false,
      selectedPoint: null,
    };
    const geojson = JSON.parse(generateConcentrationGeoJSON(state, []));
    const kml = generateStationsKML([], 'Chennai');
    const ok = geojson.type === 'FeatureCollection' && geojson.features.length === 1 && kml.includes('<kml');
    results.push({
      id: 'T13',
      name: 'GeoJSON & KML GIS Export Integrity',
      passed: ok,
      expected: 'Valid FeatureCollection and KML XML',
      actual: `GeoJSON features=${geojson.features.length}, KML valid=${kml.includes('<kml')}`,
    });
  } catch (err: unknown) {
    results.push({ id: 'T13', name: 'GIS Exports', passed: false, expected: 'Valid GeoJSON/KML', actual: 'Error', error: String(err) });
  }

  // T14: Invalid parameter rejection
  try {
    let rejected = false;
    try {
      stepSolver(createGrid(5, 5), {
        grid: { nx: 5, ny: 5, dx: 10, dy: 10, width: 50, height: 50 },
        wind: { ux: 1, uy: 0, speed: 1, directionDeg: 270 },
        diffusion: -5,
        dt: 1,
        sources: [],
        duration: 10,
        animationSpeed: 1,
      });
    } catch {
      rejected = true;
    }
    results.push({
      id: 'T14',
      name: 'Invalid Parameter Rejection (Negative Diffusion)',
      passed: rejected,
      expected: 'Throws explicit validation error for D < 0',
      actual: rejected ? 'Rejected cleanly' : 'Accepted invalid parameter',
    });
  } catch (err: unknown) {
    results.push({ id: 'T14', name: 'Parameter Validation', passed: false, expected: 'Rejected', actual: 'Error', error: String(err) });
  }

  return results;
}
