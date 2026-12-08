// BreezeLab 2.0 – Pollution Hotspot & Sensitive Receptor Analysis
//
// Computes all hotspot and receptor metrics strictly from the numerical
// concentration field C(x,y,t) and projected grid geometry. Never fabricates
// health-risk predictions or measured exposure levels.

import type {
  GridConfig,
  SensitiveReceptor,
  SimulationParams,
  TimeSeriesPoint,
} from '../simulation/simulationTypes';
import { idx } from '../simulation/grid';
import { gridCoordsToLatLng, latLngToGridCoords } from '../geospatial/projection';

export interface HotspotSummary {
  maxConcUgM2: number;
  peakCol: number;
  peakRow: number;
  peakLat: number;
  peakLng: number;
  timeOfPeakS: number;
  avgConcUgM2: number;
  timeIntegratedMaxUgSM2: number;
  plumeTravelBearingDeg: number;
  plumeSpreadRadiusM: number;
  exceedanceAreaM2: number;
  exceedanceFractionPct: number;
  hotspotCells: Array<{ col: number; row: number; lat: number; lng: number; conc: number }>;
}

export function analyzeHotspots(
  C: Float64Array,
  params: SimulationParams,
  history: TimeSeriesPoint[],
  thresholdUgM2: number
): HotspotSummary {
  const { grid, wind, sources } = params;
  const { nx, ny, dx, dy } = grid;
  const cellArea = dx * dy;

  let maxConc = -1;
  let peakCol = Math.floor(nx / 2);
  let peakRow = Math.floor(ny / 2);
  let sumConc = 0;
  let exceedCount = 0;

  // Mass-weighted centroid for plume spread radius
  let weightSum = 0;
  let cxSum = 0;
  let cySum = 0;

  const hotspotCells: Array<{ col: number; row: number; lat: number; lng: number; conc: number }> = [];

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const val = C[idx(c, r, nx)];
      sumConc += val;
      if (val > maxConc) {
        maxConc = val;
        peakCol = c;
        peakRow = r;
      }
      if (val >= thresholdUgM2 && thresholdUgM2 > 0) {
        exceedCount++;
        const geo = gridCoordsToLatLng(c, r, grid);
        hotspotCells.push({ col: c, row: r, lat: geo.lat, lng: geo.lng, conc: val });
      }
      if (val > 1e-6) {
        weightSum += val;
        cxSum += val * (c + 0.5) * dx;
        cySum += val * (r + 0.5) * dy;
      }
    }
  }

  let spreadVar = 0;
  if (weightSum > 0) {
    const xBar = cxSum / weightSum;
    const yBar = cySum / weightSum;
    for (let r = 0; r < ny; r++) {
      for (let c = 0; c < nx; c++) {
        const val = C[idx(c, r, nx)];
        if (val > 1e-6) {
          const px = (c + 0.5) * dx;
          const py = (r + 0.5) * dy;
          spreadVar += val * ((px - xBar) ** 2 + (py - yBar) ** 2);
        }
      }
    }
    spreadVar /= weightSum;
  }

  // Time of peak and trapezoidal time-integrated max
  let timeOfPeakS = 0;
  let peakHistMax = -1;
  let timeIntegratedMax = 0;
  for (let i = 0; i < history.length; i++) {
    const h = history[i];
    if (h.maxConc > peakHistMax) {
      peakHistMax = h.maxConc;
      timeOfPeakS = h.t;
    }
    if (i > 0) {
      const dt = Math.max(0, h.t - history[i - 1].t);
      timeIntegratedMax += 0.5 * (h.maxConc + history[i - 1].maxConc) * dt;
    }
  }

  // Plume travel bearing clockwise from North (where wind blows TOWARD)
  let travelBearing = 0;
  if (Math.hypot(wind.ux, wind.uy) > 1e-6) {
    travelBearing = ((Math.atan2(wind.ux, wind.uy) * 180) / Math.PI + 360) % 360;
  } else if (sources.length > 0 && weightSum > 0) {
    const sx = (sources[0].x + 0.5) * dx;
    const sy = (sources[0].y + 0.5) * dy;
    travelBearing = ((Math.atan2(cxSum / weightSum - sx, cySum / weightSum - sy) * 180) / Math.PI + 360) % 360;
  }

  const peakGeo = gridCoordsToLatLng(peakCol, peakRow, grid);
  hotspotCells.sort((a, b) => b.conc - a.conc);

  return {
    maxConcUgM2: Math.max(0, maxConc),
    peakCol,
    peakRow,
    peakLat: peakGeo.lat,
    peakLng: peakGeo.lng,
    timeOfPeakS,
    avgConcUgM2: sumConc / (nx * ny),
    timeIntegratedMaxUgSM2: timeIntegratedMax,
    plumeTravelBearingDeg: travelBearing,
    plumeSpreadRadiusM: Math.sqrt(spreadVar),
    exceedanceAreaM2: exceedCount * cellArea,
    exceedanceFractionPct: (exceedCount / (nx * ny)) * 100,
    hotspotCells: hotspotCells.slice(0, 30),
  };
}

/**
 * Sample current concentration at each sensitive receptor on the grid.
 */
export function evaluateReceptors(
  C: Float64Array,
  grid: GridConfig,
  receptors: SensitiveReceptor[]
): SensitiveReceptor[] {
  const { nx, ny } = grid;
  return receptors.map((rec) => {
    const coords = latLngToGridCoords(rec.lat, rec.lng, grid);
    if (!coords.inside) {
      return { ...rec, currentConc: 0, peakConc: rec.peakConc ?? 0 };
    }
    const col = Math.max(0, Math.min(nx - 1, Math.round(coords.x)));
    const row = Math.max(0, Math.min(ny - 1, Math.round(coords.y)));
    const val = C[idx(col, row, nx)];
    return {
      ...rec,
      col,
      row,
      currentConc: val,
      peakConc: Math.max(rec.peakConc ?? 0, val),
    };
  });
}
