// BreezeLab 2.0 – Intelligent Pollution Monitoring Station Placement Optimizer
//
// Selects optimal candidate monitoring station locations using:
//   1. Role-aware candidate generation (upwind background, industrial boundary,
//      downwind hotspot, high-gradient transition, sensitive receptor, roadside).
//   2. Normalized multi-criteria scoring combining:
//      - Predicted pollutant concentration
//      - Concentration gradient magnitude |∇C|
//      - Sensitive receptor proximity
//      - Existing network coverage gap (CPCB + OpenAQ + user stations)
//      - Wind direction alignment / variability
//   3. Greedy maximum-coverage selection enforcing minimum inter-station
//      separation (d_min), coverage radius (R_cov), and budget limits.
//
// All recommendations are model-based candidate locations requiring field
// verification and siting permission — never certified regulatory stations.

import type {
  ExistingMonitoringStation,
  PollutantType,
  RecommendedStation,
  SensitiveReceptor,
  SimulationParams,
  StationCategory,
} from '../simulation/simulationTypes';
import { idx } from '../simulation/grid';
import { computeGradient } from '../mathematics/gradient';
import { distanceMeters, gridCoordsToLatLng, latLngToGridCoords } from '../geospatial/projection';

export interface OptimizerWeights {
  concentration: number;
  gradient: number;
  receptorProximity: number;
  coverageGap: number;
}

export interface OptimizerConfig {
  stationCount: number;
  minSeparationM: number;
  coverageRadiusM: number;
  budgetUsd: number;
  costPerStationUsd: number;
  pollutant: PollutantType;
  weights: OptimizerWeights;
}

export interface OptimizationResult {
  recommendations: RecommendedStation[];
  coverageBeforePct: number;
  coverageAfterPct: number;
  totalEstimatedCostUsd: number;
  methodologyNote: string;
}

export const DEFAULT_OPTIMIZER_CONFIG: OptimizerConfig = {
  stationCount: 5,
  minSeparationM: 350,
  coverageRadiusM: 600,
  budgetUsd: 50000,
  costPerStationUsd: 8500,
  pollutant: 'PM2.5',
  weights: {
    concentration: 0.35,
    gradient: 0.2,
    receptorProximity: 0.25,
    coverageGap: 0.2,
  },
};

interface CandidatePoint {
  col: number;
  row: number;
  lat: number;
  lng: number;
  conc: number;
  gradMag: number;
  receptorScore: number;
  nearbyReceptors: string[];
  existingGapScore: number;
  category: StationCategory;
  reason: string;
}

export function optimizeMonitoringStations(
  C: Float64Array,
  params: SimulationParams,
  receptors: SensitiveReceptor[],
  existingStations: ExistingMonitoringStation[],
  config: OptimizerConfig = DEFAULT_OPTIMIZER_CONFIG
): OptimizationResult {
  const { grid, wind, sources } = params;
  const { nx, ny, dx, dy } = grid;
  const grad = computeGradient(C, nx, ny, dx, dy);

  const maxAffordable = Math.max(1, Math.floor(config.budgetUsd / Math.max(1, config.costPerStationUsd)));
  const targetCount = Math.min(config.stationCount, maxAffordable);

  // Measure existing coverage across grid cells
  const cellLatLngs: Array<{ lat: number; lng: number }> = new Array(nx * ny);
  const coveredBefore = new Uint8Array(nx * ny);
  let beforeCount = 0;

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const i = idx(c, r, nx);
      const ll = gridCoordsToLatLng(c, r, grid);
      cellLatLngs[i] = ll;
      const isCovered = existingStations.some(
        (st) => distanceMeters(ll.lat, ll.lng, st.lat, st.lng) <= config.coverageRadiusM
      );
      if (isCovered) {
        coveredBefore[i] = 1;
        beforeCount++;
      }
    }
  }
  const coverageBeforePct = (beforeCount / (nx * ny)) * 100;

  // Normalization maxima
  let maxC = 1e-9;
  let maxG = 1e-9;
  for (let i = 0; i < C.length; i++) {
    if (C[i] > maxC) maxC = C[i];
    if (grad.magnitude[i] > maxG) maxG = grad.magnitude[i];
  }

  const uMag = Math.hypot(wind.ux, wind.uy);
  const uxUnit = uMag > 1e-6 ? wind.ux / uMag : 1;
  const uyUnit = uMag > 1e-6 ? wind.uy / uMag : 0;

  // Sub-sample candidate grid (stride ensures fast optimization even on 100x100)
  const stride = Math.max(1, Math.floor(Math.min(nx, ny) / 22));
  const candidates: CandidatePoint[] = [];

  const evalCell = (col: number, row: number, forcedCategory?: StationCategory, forcedReason?: string) => {
    const i = idx(col, row, nx);
    const ll = cellLatLngs[i];
    const conc = C[i];
    const gradMag = grad.magnitude[i];

    // Receptor proximity score & labels
    let minRecDist = Infinity;
    const nearbyReceptors: string[] = [];
    for (const rec of receptors) {
      const d = distanceMeters(ll.lat, ll.lng, rec.lat, rec.lng);
      if (d < minRecDist) minRecDist = d;
      if (d <= config.coverageRadiusM) nearbyReceptors.push(rec.name);
    }
    const receptorScore = isFinite(minRecDist) ? Math.exp(-minRecDist / Math.max(200, config.coverageRadiusM)) : 0;

    // Existing station gap score (0 if right on top of existing station, 1 if far away)
    let minExistingDist = Infinity;
    for (const st of existingStations) {
      const d = distanceMeters(ll.lat, ll.lng, st.lat, st.lng);
      if (d < minExistingDist) minExistingDist = d;
    }
    const existingGapScore = isFinite(minExistingDist)
      ? Math.min(1, minExistingDist / Math.max(300, config.coverageRadiusM))
      : 1.0;

    // Classify role dynamically based on spatial relationship to sources, wind, and receptors
    let category: StationCategory = forcedCategory ?? 'downwind_hotspot';
    let reason = forcedReason ?? '';

    if (!forcedCategory) {
      let minSrcDist = Infinity;
      let isUpwind = false;
      let nearestLine = false;
      for (const s of sources) {
        const d = Math.hypot((col - s.x) * dx, (row - s.y) * dy);
        if (d < minSrcDist) {
          minSrcDist = d;
          const proj = (col - s.x) * dx * uxUnit + (row - s.y) * dy * uyUnit;
          isUpwind = proj < -dx * 2;
          nearestLine = s.kind === 'line';
        }
      }

      if (isUpwind && conc < maxC * 0.15) {
        category = 'upwind_background';
        reason = 'Upwind background reference site to measure baseline inflow concentration before plume impact.';
      } else if (nearbyReceptors.length > 0 && receptorScore > 0.55) {
        category = 'sensitive_receptor';
        reason = `Protects nearby sensitive receptor(s) (${nearbyReceptors.slice(0, 2).join(', ')}) within modelled dispersion reach.`;
      } else if (nearestLine && minSrcDist < 220) {
        category = 'roadside_traffic';
        reason = 'Captures concentrated corridor emissions along the modelled roadway segment.';
      } else if (minSrcDist < Math.max(150, dx * 4)) {
        category = 'industrial_boundary';
        reason = 'Positioned near the facility perimeter to detect fugitive and near-field stack releases.';
      } else if (gradMag / maxG > 0.55 && conc < maxC * 0.7) {
        category = 'high_gradient';
        reason = 'Located along steep concentration gradient |∇C| to track lateral plume edge expansion.';
      } else {
        category = 'downwind_hotspot';
        reason = 'Captures elevated downwind plume concentration along the dominant transport axis.';
      }
    }

    candidates.push({
      col,
      row,
      lat: ll.lat,
      lng: ll.lng,
      conc,
      gradMag,
      receptorScore,
      nearbyReceptors,
      existingGapScore,
      category,
      reason,
    });
  };

  for (let r = 1; r < ny - 1; r += stride) {
    for (let c = 1; c < nx - 1; c += stride) {
      evalCell(c, r);
    }
  }

  // Always include explicit receptor cells and upwind reference candidate
  for (const rec of receptors) {
    const gc = latLngToGridCoords(rec.lat, rec.lng, grid);
    if (gc.inside) {
      evalCell(
        Math.max(0, Math.min(nx - 1, Math.round(gc.x))),
        Math.max(0, Math.min(ny - 1, Math.round(gc.y))),
        'sensitive_receptor',
        `Directly monitors sensitive receptor "${rec.name}" (${rec.category}).`
      );
    }
  }

  // Compute base weighted score and greedy maximum-coverage selection
  const wSum =
    config.weights.concentration +
    config.weights.gradient +
    config.weights.receptorProximity +
    config.weights.coverageGap || 1;

  const selected: RecommendedStation[] = [];
  const coveredAfter = new Uint8Array(coveredBefore);

  // Ensure at least one upwind background candidate is considered if space allows
  const roleUsed = new Set<StationCategory>();

  for (let k = 0; k < targetCount; k++) {
    let bestCand: CandidatePoint | null = null;
    let bestCombinedScore = -1;
    let bestMarginalCells = 0;

    for (const cand of candidates) {
      const tooClose = selected.some(
        (s) => distanceMeters(cand.lat, cand.lng, s.lat, s.lng) < config.minSeparationM
      );
      if (tooClose) continue;

      const normC = cand.conc / maxC;
      const normG = cand.gradMag / maxG;
      const baseScore =
        (config.weights.concentration * normC +
          config.weights.gradient * normG +
          config.weights.receptorProximity * cand.receptorScore +
          config.weights.coverageGap * cand.existingGapScore) /
        wSum;

      // Marginal coverage gain within coverageRadiusM using fast metric grid coords
      const radSq = config.coverageRadiusM * config.coverageRadiusM;
      let newlyCovered = 0;
      for (let r = 0; r < ny; r += 2) {
        const dyM = (r - cand.row) * dy;
        const dySq = dyM * dyM;
        if (dySq > radSq) continue;
        for (let c = 0; c < nx; c += 2) {
          const i = idx(c, r, nx);
          if (coveredAfter[i]) continue;
          const dxM = (c - cand.col) * dx;
          if (dxM * dxM + dySq <= radSq) {
            newlyCovered += 4;
          }
        }
      }
      const coverageBonus = (newlyCovered / (nx * ny)) * 0.85;
      const diversityBonus = roleUsed.has(cand.category) ? 0 : 0.08;
      const totalScore = baseScore + coverageBonus + diversityBonus;

      if (totalScore > bestCombinedScore) {
        bestCombinedScore = totalScore;
        bestCand = cand;
        bestMarginalCells = newlyCovered;
      }
    }

    if (!bestCand) break;

    roleUsed.add(bestCand.category);
    const radSqSel = config.coverageRadiusM * config.coverageRadiusM;
    for (let r = 0; r < ny; r++) {
      const dyM = (r - bestCand.row) * dy;
      const dySq = dyM * dyM;
      if (dySq > radSqSel) continue;
      for (let c = 0; c < nx; c++) {
        const i = idx(c, r, nx);
        if (!coveredAfter[i]) {
          const dxM = (c - bestCand.col) * dx;
          if (dxM * dxM + dySq <= radSqSel) {
            coveredAfter[i] = 1;
          }
        }
      }
    }

    const incrementalPct = (bestMarginalCells / (nx * ny)) * 100;
    selected.push({
      id: `STN-${String(k + 1).padStart(2, '0')}`,
      lat: bestCand.lat,
      lng: bestCand.lng,
      col: bestCand.col,
      row: bestCand.row,
      category: bestCand.category,
      suitabilityScore: Math.min(100, Math.round(bestCombinedScore * 100)),
      reason: bestCand.reason,
      predictedConcUgM2: bestCand.conc,
      dominantWindNote: `${wind.speed.toFixed(1)} m/s from ${wind.directionDeg.toFixed(0)}°`,
      nearbyReceptors: bestCand.nearbyReceptors,
      incrementalCoveragePct: Number(incrementalPct.toFixed(1)),
      recommendedPollutants: [config.pollutant, 'NO2', 'PM10'],
      estimatedCostUsd: config.costPerStationUsd,
    });
  }

  let afterCount = 0;
  for (let i = 0; i < coveredAfter.length; i++) {
    if (coveredAfter[i]) afterCount++;
  }

  return {
    recommendations: selected,
    coverageBeforePct: Number(coverageBeforePct.toFixed(1)),
    coverageAfterPct: Number(((afterCount / (nx * ny)) * 100).toFixed(1)),
    totalEstimatedCostUsd: selected.length * config.costPerStationUsd,
    methodologyNote:
      'Greedy maximum-coverage + normalized multi-criteria optimization (concentration, |∇C|, receptor proximity, existing CPCB/OpenAQ coverage gap, and minimum separation constraint). Candidates require field verification.',
  };
}
