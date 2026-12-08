// BreezeLab 2.0 – Illustrative Wind-Driven Tracer Particles (Mode 3)
//
// IMPORTANT: These Lagrangian tracer particles communicate flow advection and
// turbulent spread visually. They are NOT the quantitative concentration solver.

import type { SimulationParams } from './simulationTypes';
import { generateSpatialWindField } from './windFields';
import { idx } from './grid';

export interface TracerParticle {
  x: number; // grid col float [0, nx]
  y: number; // grid row float [0, ny]
  age: number;
  maxAge: number;
}

export function spawnParticlesFromSources(
  params: SimulationParams,
  countPerSource = 8
): TracerParticle[] {
  const particles: TracerParticle[] = [];
  for (const src of params.sources) {
    if (src.enabled === false) continue;
    for (let i = 0; i < countPerSource; i++) {
      particles.push({
        x: src.x + (Math.random() - 0.5) * 0.8,
        y: src.y + (Math.random() - 0.5) * 0.8,
        age: 0,
        maxAge: 35 + Math.random() * 45,
      });
    }
  }
  return particles;
}

export function advectParticles(
  particles: TracerParticle[],
  params: SimulationParams,
  dt: number
): TracerParticle[] {
  const { grid, wind, diffusion } = params;
  const { nx, ny, dx, dy } = grid;
  const spatial = generateSpatialWindField(grid, wind);
  const sigma = Math.sqrt(2 * Math.max(0.01, diffusion) * dt);

  const next: TracerParticle[] = [];
  for (const p of particles) {
    const c = Math.max(0, Math.min(nx - 1, Math.floor(p.x)));
    const r = Math.max(0, Math.min(ny - 1, Math.floor(p.y)));
    const i = idx(c, r, nx);
    const ux = spatial.uxField[i];
    const uy = spatial.uyField[i];

    // Box-Muller / uniform proxy random-walk step
    const jx = (Math.random() - 0.5) * 2.4 * sigma;
    const jy = (Math.random() - 0.5) * 2.4 * sigma;

    const nxPos = p.x + (ux * dt + jx) / dx;
    const nyPos = p.y + (uy * dt + jy) / dy;
    const age = p.age + 1;

    if (nxPos >= 0 && nxPos < nx && nyPos >= 0 && nyPos < ny && age < p.maxAge) {
      next.push({ x: nxPos, y: nyPos, age, maxAge: p.maxAge });
    }
  }

  // Replenish from active sources
  if (next.length < Math.max(80, params.sources.length * 60)) {
    next.push(...spawnParticlesFromSources(params, 4));
  }
  return next;
}
