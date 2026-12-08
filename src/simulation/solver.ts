// BreezeLab 2.0 – Generalized Conservative Numerical Solver
//
// Solves the 2-D advection–diffusion–decay equation:
//   ∂C/∂t + ∇·(uC) = ∇·(D∇C) + S(x,y,t) − λC
//
// Physical Units:
//   C       : µg / m²        (areal concentration density)
//   ux, uy  : m / s          (wind velocity components, uniform or spatially varying)
//   D       : m² / s         (turbulent diffusion coefficient)
//   λ       : s⁻¹            (optional first-order removal coefficient)
//   S       : µg / (m² · s)  (source mass rate per unit area)
//   dt      : s              (time step)
//   dx, dy  : m              (cell spacing)

import type { BoundaryConditionType, SimulationParams, StabilityCheck } from './simulationTypes';
import { idx, cloneGrid, sanitiseGrid } from './grid';
import { applySourceTerms } from './sources';
import { generateSpatialWindField, type SpatialWindField } from './windFields';

export interface SolverStepResult {
  nextC: Float64Array;
  injectedMassUg: number;
  boundaryOutflowUg: number;
  decayedMassUg: number;
}

export function checkStability(params: SimulationParams): StabilityCheck {
  const { grid, wind, diffusion, dt } = params;
  const { dx, dy } = grid;
  const decay = params.decayRate ?? 0;

  let maxUx = Math.abs(wind.ux);
  let maxUy = Math.abs(wind.uy);

  if (wind.preset && wind.preset !== 'uniform') {
    const field = generateSpatialWindField(grid, wind);
    maxUx = field.maxAbsUx;
    maxUy = field.maxAbsUy;
  }

  const advTerm = maxUx / dx + maxUy / dy;
  const diffTerm = 2 * diffusion * (1 / (dx * dx) + 1 / (dy * dy));
  const rhs = advTerm + diffTerm + Math.max(0, decay);

  const maxSafeDt = rhs > 0 ? 1 / rhs : Infinity;
  const recommendedDt = maxSafeDt * 0.45;
  const combinedNumber = dt * rhs;
  const stable = combinedNumber <= 1.0 + 1e-10;

  let message: string | undefined;
  if (!stable) {
    message =
      `Requested dt=${dt.toFixed(4)} s gives stability number ν=${combinedNumber.toFixed(3)} > 1. ` +
      `Solver will auto-subdivide into sub-steps of ≤${maxSafeDt.toFixed(4)} s.`;
  }

  return { stable, combinedNumber, maxSafeDt, recommendedDt, message };
}

function computeSubsteps(params: SimulationParams): number {
  const check = checkStability(params);
  if (check.stable) return 1;
  const n = Math.ceil(params.dt / (check.maxSafeDt * 0.9));
  return Math.max(1, n);
}

/**
 * Backwards-compatible solver step returning the updated concentration array.
 */
export function stepSolver(C: Float64Array, params: SimulationParams): Float64Array {
  return stepSolverWithStats(C, params, 0).nextC;
}

/**
 * Advance the concentration field by one effective time step dt with full mass-balance accounting.
 */
export function stepSolverWithStats(
  C: Float64Array,
  params: SimulationParams,
  currentTimeS = 0
): SolverStepResult {
  validateParams(params);

  const nSub = computeSubsteps(params);
  const dtSub = params.dt / nSub;
  const subParams: SimulationParams = { ...params, dt: dtSub };
  const spatialWind = generateSpatialWindField(params.grid, params.wind);

  let current = cloneGrid(C);
  let injectedMassUg = 0;
  let boundaryOutflowUg = 0;
  let decayedMassUg = 0;

  for (let s = 0; s < nSub; s++) {
    const res = singleConservativeStep(current, subParams, spatialWind, currentTimeS + s * dtSub);
    current = res.nextC;
    injectedMassUg += res.injectedMassUg;
    boundaryOutflowUg += res.boundaryOutflowUg;
    decayedMassUg += res.decayedMassUg;
  }

  return { nextC: current, injectedMassUg, boundaryOutflowUg, decayedMassUg };
}

function singleConservativeStep(
  C: Float64Array,
  params: SimulationParams,
  spatialWind: SpatialWindField,
  currentTimeS: number
): SolverStepResult {
  const { grid, diffusion, dt, sources } = params;
  const { nx, ny, dx, dy } = grid;
  const decay = params.decayRate ?? 0;
  const bc: BoundaryConditionType = params.boundaryType ?? 'open';
  const fixedVal = params.fixedBoundaryValue ?? 0;
  const cellArea = dx * dy;

  const { uxField, uyField } = spatialWind;
  const next = new Float64Array(nx * ny);

  const invDx = 1 / dx;
  const invDy = 1 / dy;
  const invDx2 = 1 / (dx * dx);
  const invDy2 = 1 / (dy * dy);

  let boundaryOutflowUg = 0;
  let decayedMassUg = 0;

  // Conservative face-flux formulation for ∇·(uC) + diffusive flux with exact accounting
  for (let row = 0; row < ny; row++) {
    for (let col = 0; col < nx; col++) {
      const i = idx(col, row, nx);
      const c = C[i];

      const uxC = uxField[i];
      const uyC = uyField[i];

      // Face velocities (arithmetic average at cell faces)
      const uEast = col < nx - 1 ? 0.5 * (uxC + uxField[idx(col + 1, row, nx)]) : uxC;
      const uWest = col > 0 ? 0.5 * (uxField[idx(col - 1, row, nx)] + uxC) : uxC;
      const vNorth = row < ny - 1 ? 0.5 * (uyC + uyField[idx(col, row + 1, nx)]) : uyC;
      const vSouth = row > 0 ? 0.5 * (uyField[idx(col, row - 1, nx)] + uyC) : uyC;

      const cE = col < nx - 1 ? C[idx(col + 1, row, nx)] : (bc === 'fixed' ? fixedVal : c);
      const cW = col > 0 ? C[idx(col - 1, row, nx)] : (bc === 'fixed' ? fixedVal : c);
      const cN = row < ny - 1 ? C[idx(col, row + 1, nx)] : (bc === 'fixed' ? fixedVal : c);
      const cS = row > 0 ? C[idx(col, row - 1, nx)] : (bc === 'fixed' ? fixedVal : c);

      // Upwind advective fluxes at the 4 cell faces (positive = leaving or entering consistently)
      let fluxE = 0;
      if (col < nx - 1) {
        fluxE = uEast >= 0 ? uEast * c : uEast * cE;
      } else if (bc === 'no-flux') {
        fluxE = 0;
      } else if (bc === 'fixed') {
        fluxE = uEast >= 0 ? uEast * c : uEast * fixedVal;
      } else {
        // open / zero-gradient: outflow carries c, inflow carries 0 (or c for zero-gradient)
        fluxE = uEast >= 0 ? uEast * c : (bc === 'zero-gradient' ? uEast * c : 0);
        boundaryOutflowUg += fluxE * dy * dt;
      }

      let fluxW = 0;
      if (col > 0) {
        fluxW = uWest >= 0 ? uWest * cW : uWest * c;
      } else if (bc === 'no-flux') {
        fluxW = 0;
      } else if (bc === 'fixed') {
        fluxW = uWest >= 0 ? uWest * fixedVal : uWest * c;
      } else {
        fluxW = uWest >= 0 ? (bc === 'zero-gradient' ? uWest * c : 0) : uWest * c;
        boundaryOutflowUg -= fluxW * dy * dt;
      }

      let fluxN = 0;
      if (row < ny - 1) {
        fluxN = vNorth >= 0 ? vNorth * c : vNorth * cN;
      } else if (bc === 'no-flux') {
        fluxN = 0;
      } else if (bc === 'fixed') {
        fluxN = vNorth >= 0 ? vNorth * c : vNorth * fixedVal;
      } else {
        fluxN = vNorth >= 0 ? vNorth * c : (bc === 'zero-gradient' ? vNorth * c : 0);
        boundaryOutflowUg += fluxN * dx * dt;
      }

      let fluxS = 0;
      if (row > 0) {
        fluxS = vSouth >= 0 ? vSouth * cS : vSouth * c;
      } else if (bc === 'no-flux') {
        fluxS = 0;
      } else if (bc === 'fixed') {
        fluxS = vSouth >= 0 ? vSouth * fixedVal : vSouth * c;
      } else {
        fluxS = vSouth >= 0 ? (bc === 'zero-gradient' ? vSouth * c : 0) : vSouth * c;
        boundaryOutflowUg -= fluxS * dx * dt;
      }

      const divAdv = (fluxE - fluxW) * invDx + (fluxN - fluxS) * invDy;

      // Diffusive fluxes: zero-flux Neumann on boundary unless fixed Dirichlet
      const dE = col < nx - 1 || bc === 'fixed' ? (cE - c) : 0;
      const dW = col > 0 || bc === 'fixed' ? (c - cW) : 0;
      const dN = row < ny - 1 || bc === 'fixed' ? (cN - c) : 0;
      const dS = row > 0 || bc === 'fixed' ? (c - cS) : 0;

      const laplacian = (dE - dW) * invDx2 + (dN - dS) * invDy2;

      if (bc === 'fixed' && (col === 0 || col === nx - 1 || row === 0 || row === ny - 1)) {
        next[i] = fixedVal;
      } else {
        const decayDelta = dt * decay * c;
        decayedMassUg += decayDelta * cellArea;
        next[i] = c - dt * divAdv + dt * diffusion * laplacian - decayDelta;
      }
    }
  }

  const injectedMassUg = applySourceTerms(next, sources, dt, nx, ny, dx, dy, currentTimeS);
  sanitiseGrid(next);

  return { nextC: next, injectedMassUg, boundaryOutflowUg, decayedMassUg };
}

function validateParams(params: SimulationParams): void {
  const { grid, diffusion, dt } = params;
  if (grid.nx < 3 || grid.ny < 3) {
    throw new Error('Grid must have at least 3 cells in each dimension.');
  }
  if (grid.dx <= 0 || grid.dy <= 0) {
    throw new Error('Grid spacing dx and dy must be positive.');
  }
  if (diffusion < 0 || !isFinite(diffusion)) {
    throw new Error('Diffusion coefficient D must be finite and non-negative.');
  }
  if (dt <= 0 || !isFinite(dt)) {
    throw new Error('Time step dt must be finite and positive.');
  }
  if ((params.decayRate ?? 0) < 0) {
    throw new Error('Removal coefficient λ must be non-negative.');
  }
}
