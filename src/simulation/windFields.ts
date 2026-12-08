// BreezeLab 2.0 – Wind Field Utilities & Synthetic Vector Fields
//
// Meteorological Convention:
//   windFromDeg is clockwise from North (0° = blowing FROM North -> South;
//   90° = blowing FROM East -> West; 180° = South -> North; 270° = West -> East).
//   Therefore the air parcel velocity vector (toward direction) is:
//     ux = -speed * sin(windFromDeg * π / 180)
//     uy = -speed * cos(windFromDeg * π / 180)
//
// Synthetic Mathematical Fields (for Vector Calculus Lab & non-uniform experiments):
//   'uniform'    : constant (ux, uy) everywhere -> div = 0, curl = 0
//   'rotational' : solid-body vortex u = (-ω·(y-yc), ω·(x-xc)) -> div = 0, curl = 2ω
//   'divergent'  : radial outflow u = k·(x-xc, y-yc) -> div = 2k, curl = 0
//   'convergent' : radial inflow  u = -k·(x-xc, y-yc) -> div = -2k, curl = 0
//   'shear'      : Couette-like shear u = (ux0 + k·(y-yc), uy0) -> div = 0, curl = -k

import type { GridConfig, WindField, WindFieldPreset } from './simulationTypes';
import { idx } from './grid';

/**
 * Convert meteorological "wind FROM" angle (deg clockwise from North)
 * to Cartesian velocity components (ux eastward, uy northward) in m/s.
 */
export function meteorologicalToCartesian(speed: number, windFromDeg: number): { ux: number; uy: number } {
  const rad = (windFromDeg * Math.PI) / 180;
  return {
    ux: -speed * Math.sin(rad),
    uy: -speed * Math.cos(rad),
  };
}

/**
 * Convert Cartesian velocity (ux, uy) to meteorological "wind FROM" degrees [0, 360).
 */
export function cartesianToMeteorologicalDeg(ux: number, uy: number): number {
  if (Math.abs(ux) < 1e-12 && Math.abs(uy) < 1e-12) return 0;
  // Direction blowing toward, clockwise from North: atan2(ux, uy)
  // Direction blowing FROM is +180 deg
  const fromRad = Math.atan2(-ux, -uy);
  return ((fromRad * 180) / Math.PI + 360) % 360;
}

export interface SpatialWindField {
  uxField: Float64Array;
  uyField: Float64Array;
  maxAbsUx: number;
  maxAbsUy: number;
}

/**
 * Generate 2-D wind velocity arrays on the grid for either uniform or synthetic fields.
 */
export function generateSpatialWindField(grid: GridConfig, wind: WindField): SpatialWindField {
  const { nx, ny, dx, dy } = grid;
  const n = nx * ny;
  const uxField = new Float64Array(n);
  const uyField = new Float64Array(n);
  const preset: WindFieldPreset = wind.preset ?? 'uniform';

  if (preset === 'uniform') {
    uxField.fill(wind.ux);
    uyField.fill(wind.uy);
    return {
      uxField,
      uyField,
      maxAbsUx: Math.abs(wind.ux),
      maxAbsUy: Math.abs(wind.uy),
    };
  }

  const xc = (nx * dx) / 2;
  const yc = (ny * dy) / 2;
  const halfSpan = Math.max(1, Math.min(xc, yc));
  // Scale strength so edge velocity is bounded & comparable to wind.speed
  const baseSpeed = Math.max(0.5, wind.speed || 2.0);
  const k = wind.shearStrength ?? baseSpeed / halfSpan;

  let maxAbsUx = 0;
  let maxAbsUy = 0;

  for (let r = 0; r < ny; r++) {
    const y = (r + 0.5) * dy - yc;
    for (let c = 0; c < nx; c++) {
      const x = (c + 0.5) * dx - xc;
      let vx = wind.ux;
      let vy = wind.uy;

      switch (preset) {
        case 'rotational':
          vx = -k * y;
          vy = k * x;
          break;
        case 'divergent':
          vx = k * x;
          vy = k * y;
          break;
        case 'convergent':
          vx = -k * x;
          vy = -k * y;
          break;
        case 'shear':
          vx = wind.ux + k * y;
          vy = wind.uy;
          break;
      }

      const i = idx(c, r, nx);
      uxField[i] = vx;
      uyField[i] = vy;
      if (Math.abs(vx) > maxAbsUx) maxAbsUx = Math.abs(vx);
      if (Math.abs(vy) > maxAbsUy) maxAbsUy = Math.abs(vy);
    }
  }

  return { uxField, uyField, maxAbsUx, maxAbsUy };
}
