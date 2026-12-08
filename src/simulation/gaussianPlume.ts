// BreezeLab 2.0 – Steady-State Gaussian Plume Dispersion Model (Mode 2)
//
// Analytical steady-state approximation for continuous point sources:
//   C(x, y, z=0) = (Q / (π · u · σ_y · σ_z)) · exp(-y² / (2σ_y²)) · exp(-H_e² / (2σ_z²))
//
// Vertically integrated / ground-level concentration projected onto the 2-D grid.
// Explicitly documents calm-wind singularity (u < 0.5 m/s) and steady-state assumptions.

import type { SimulationParams } from './simulationTypes';
import { idx } from './grid';

type StabilityClass = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

// Briggs (rural/urban blended) dispersion coefficients: σ = a * x / (1 + b*x)^c
const BRIGGS_COEFFS: Record<StabilityClass, { ay: number; by: number; az: number; bz: number; cz: number }> = {
  A: { ay: 0.22, by: 0.0001, az: 0.20, bz: 0.0, cz: 0.0 },
  B: { ay: 0.16, by: 0.0001, az: 0.12, bz: 0.0, cz: 0.0 },
  C: { ay: 0.11, by: 0.0001, az: 0.08, bz: 0.0002, cz: -0.5 },
  D: { ay: 0.08, by: 0.0001, az: 0.06, bz: 0.0015, cz: -0.5 },
  E: { ay: 0.06, by: 0.0001, az: 0.03, bz: 0.0003, cz: -1.0 },
  F: { ay: 0.04, by: 0.0001, az: 0.016, bz: 0.0003, cz: -1.0 },
};

export interface GaussianPlumeResult {
  field: Float64Array;
  warning?: string;
}

export function computeGaussianPlumeField(params: SimulationParams): GaussianPlumeResult {
  const { grid, wind, sources } = params;
  const { nx, ny, dx, dy } = grid;
  const field = new Float64Array(nx * ny);

  const uMag = Math.hypot(wind.ux, wind.uy);
  if (uMag < 0.5) {
    return {
      field,
      warning:
        'Gaussian plume model is invalid under calm winds (|u| < 0.5 m/s) because C ∝ 1/u diverges. Switch to Eulerian Advection–Diffusion for low-wind dispersion.',
    };
  }

  const cls: StabilityClass = params.stabilityClass ?? 'D';
  const coeff = BRIGGS_COEFFS[cls];
  const uxUnit = wind.ux / uMag;
  const uyUnit = wind.uy / uMag;

  // Mixing layer scaling (m) to express 2-D areal density (µg/m²) consistently
  const mixingHeightM = 100;

  for (const src of sources) {
    if (src.enabled === false || src.rate <= 0) continue;
    const sx = (src.x + 0.5) * dx;
    const sy = (src.y + 0.5) * dy;
    const he = Math.max(0, src.stackHeightM ?? 15);

    for (let row = 0; row < ny; row++) {
      const py = (row + 0.5) * dy;
      for (let col = 0; col < nx; col++) {
        const px = (col + 0.5) * dx;
        const rx = px - sx;
        const ry = py - sy;

        // Downwind distance x_d and crosswind offset y_c
        const xd = rx * uxUnit + ry * uyUnit;
        if (xd <= 1.0) continue; // strictly downwind

        const yc = -rx * uyUnit + ry * uxUnit;
        const sigmaY = Math.max(1.0, (coeff.ay * xd) / Math.sqrt(1 + coeff.by * xd));
        const sigmaZ = Math.max(1.0, coeff.az * xd * Math.pow(1 + coeff.bz * xd, coeff.cz));

        const groundVolumetric =
          (src.rate / (Math.PI * uMag * sigmaY * sigmaZ)) *
          Math.exp(-(yc * yc) / (2 * sigmaY * sigmaY)) *
          Math.exp(-(he * he) / (2 * sigmaZ * sigmaZ));

        // Convert volumetric (µg/m³) × effective vertical mixing depth -> µg/m²
        field[idx(col, row, nx)] += groundVolumetric * Math.min(mixingHeightM, 2 * sigmaZ);
      }
    }
  }

  return { field };
}
