// BreezeLab 2.0 – Emission Sources (Point, Line, and Area Discretization)
//
// PHYSICAL UNIT CONVENTION
// ─────────────────────────────────────────────────────────────────────────────
// Concentration Field    | C(x,y,t)| µg / m²               | Areal concentration density
// Emission Source Rate   | S       | µg / s                | Total mass emitted per second
// Time Step              | dt      | s                     | Integration interval
// Grid Cell Area         | ΔA      | m² (= dx · dy)        | Surface footprint
//
// Exact Mass Conservation Guarantee:
//   Each active source injects ΔM = rate · dt (µg) per step.
//   Dividing by cellArea (dx · dy) and distributing with normalized weights (∑ w_k = 1)
//   guarantees ∑ (ΔC_cell · dx · dy) = rate · dt exactly.

import type { EmissionSource } from './simulationTypes';
import { idx } from './grid';

function pointInPolygon(px: number, py: number, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Add source contributions (Point, Line, or Area) to C for one time step dt.
 * Returns the exact total mass (µg) injected during this step.
 */
export function applySourceTerms(
  C: Float64Array,
  sources: EmissionSource[],
  dt: number,
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  currentTimeS = 0
): number {
  const cellArea = dx * dy;
  if (cellArea <= 0) return 0;

  let totalInjectedUg = 0;

  for (const src of sources) {
    if (src.enabled === false) continue;
    if (src.intermittent) {
      const start = src.startTimeS ?? 0;
      const end = src.endTimeS ?? Infinity;
      if (currentTimeS < start || currentTimeS > end) continue;
    }
    if (src.rate <= 0 || !isFinite(src.rate)) continue;

    const kind = src.kind ?? 'point';

    if (kind === 'line' && src.lineCoords && src.lineCoords.length >= 2) {
      // Sample line segments densely onto grid cells and normalize weights so ∑ w = 1
      const cellWeights = new Map<number, number>();
      let weightSum = 0;

      for (let seg = 0; seg < src.lineCoords.length - 1; seg++) {
        const p0 = src.lineCoords[seg];
        const p1 = src.lineCoords[seg + 1];
        const x0 = p0.x ?? src.x;
        const y0 = p0.y ?? src.y;
        const x1 = p1.x ?? src.x;
        const y1 = p1.y ?? src.y;
        const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const cx = Math.max(0, Math.min(nx - 1, Math.round(x0 + u * (x1 - x0))));
          const cy = Math.max(0, Math.min(ny - 1, Math.round(y0 + u * (y1 - y0))));
          const cellIdx = idx(cx, cy, nx);
          cellWeights.set(cellIdx, (cellWeights.get(cellIdx) ?? 0) + 1);
          weightSum += 1;
        }
      }

      if (weightSum > 0) {
        const deltaConc = (src.rate * dt) / cellArea;
        for (const [cellIdx, w] of cellWeights.entries()) {
          C[cellIdx] += (w / weightSum) * deltaConc;
        }
        totalInjectedUg += src.rate * dt;
        continue;
      }
    }

    if (kind === 'area' && src.polygonCoords && src.polygonCoords.length >= 3) {
      const poly = src.polygonCoords.map((p) => ({ x: p.x ?? src.x, y: p.y ?? src.y }));
      const matchingCells: number[] = [];
      for (let r = 0; r < ny; r++) {
        for (let c = 0; c < nx; c++) {
          if (pointInPolygon(c, r, poly)) {
            matchingCells.push(idx(c, r, nx));
          }
        }
      }

      if (matchingCells.length > 0) {
        const deltaConcPerCell = (src.rate * dt) / (matchingCells.length * cellArea);
        for (const cellIdx of matchingCells) {
          C[cellIdx] += deltaConcPerCell;
        }
        totalInjectedUg += src.rate * dt;
        continue;
      }
    }

    // Default: Point source bilinear distribution across up to 4 cells
    const fx = Math.max(0, Math.min(nx - 1, src.x));
    const fy = Math.max(0, Math.min(ny - 1, src.y));
    const col = Math.floor(fx);
    const row = Math.floor(fy);
    const tx = fx - col;
    const ty = fy - row;

    const weights: Array<{ cellIdx: number; w: number }> = [];
    const addWeight = (c: number, r: number, w: number) => {
      if (c >= 0 && c < nx && r >= 0 && r < ny && w > 0) {
        weights.push({ cellIdx: idx(c, r, nx), w });
      }
    };

    addWeight(col, row, (1 - tx) * (1 - ty));
    addWeight(col + 1, row, tx * (1 - ty));
    addWeight(col, row + 1, (1 - tx) * ty);
    addWeight(col + 1, row + 1, tx * ty);

    const wTotal = weights.reduce((acc, item) => acc + item.w, 0);
    if (wTotal > 0) {
      const deltaConc = (src.rate * dt) / cellArea;
      for (const item of weights) {
        C[item.cellIdx] += (item.w / wTotal) * deltaConc;
      }
      totalInjectedUg += src.rate * dt;
    }
  }

  return totalInjectedUg;
}
