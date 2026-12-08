"""BreezeLab 2.0 – Python NumPy Conservative Advection-Diffusion-Decay Solver

Mirrors the TypeScript solver (`src/simulation/solver.ts`) with identical:
  - Physical units: C in µg/m², rate in µg/s, dx/dy in m, dt in s, D in m²/s, λ in s⁻¹
  - Combined CFL + diffusion stability criterion:
      dt * (|ux|/dx + |uy|/dy + 2*D*(1/dx² + 1/dy²) + λ) <= 1.0
  - Conservative upwind advection + central diffusion + zero-diffusive-flux boundaries
"""

from __future__ import annotations
import math
from dataclasses import dataclass
from typing import List, Tuple
import numpy as np


@dataclass
class PointSourcePy:
    x: float
    y: float
    rate: float


def check_stability(
    ux: float,
    uy: float,
    dx: float,
    dy: float,
    diffusion: float,
    dt: float,
    decay: float = 0.0,
) -> Tuple[bool, float, float]:
    adv_term = abs(ux) / dx + abs(uy) / dy
    diff_term = 2.0 * diffusion * (1.0 / (dx * dx) + 1.0 / (dy * dy))
    rhs = adv_term + diff_term + max(0.0, decay)
    max_safe_dt = (1.0 / rhs) if rhs > 0 else float("inf")
    combined = dt * rhs
    return (combined <= 1.0 + 1e-10), combined, max_safe_dt


def apply_point_sources(
    C: np.ndarray,
    sources: List[PointSourcePy],
    dt: float,
    nx: int,
    ny: int,
    dx: float,
    dy: float,
) -> float:
    cell_area = dx * dy
    injected = 0.0
    for src in sources:
        if src.rate <= 0:
            continue
        fx = max(0.0, min(nx - 1.0, src.x))
        fy = max(0.0, min(ny - 1.0, src.y))
        col = int(math.floor(fx))
        row = int(math.floor(fy))
        tx = fx - col
        ty = fy - row

        candidates = [
            (col, row, (1.0 - tx) * (1.0 - ty)),
            (col + 1, row, tx * (1.0 - ty)),
            (col, row + 1, (1.0 - tx) * ty),
            (col + 1, row + 1, tx * ty),
        ]
        valid = [(c, r, w) for c, r, w in candidates if 0 <= c < nx and 0 <= r < ny and w > 0]
        w_sum = sum(w for _, _, w in valid)
        if w_sum > 0:
            delta_conc = (src.rate * dt) / cell_area
            for c, r, w in valid:
                C[r, c] += (w / w_sum) * delta_conc
            injected += src.rate * dt
    return injected


def step_eulerian(
    C: np.ndarray,
    ux: float,
    uy: float,
    dx: float,
    dy: float,
    diffusion: float,
    dt: float,
    sources: List[PointSourcePy],
    decay: float = 0.0,
    boundary_type: str = "open",
) -> Tuple[np.ndarray, float]:
    ny, nx = C.shape
    if nx < 3 or ny < 3:
        raise ValueError("Grid must be at least 3x3")
    if dx <= 0 or dy <= 0 or dt <= 0 or diffusion < 0 or decay < 0:
        raise ValueError("Invalid physical parameter")

    stable, _, max_safe_dt = check_stability(ux, uy, dx, dy, diffusion, dt, decay)
    n_sub = 1 if stable else max(1, math.ceil(dt / (max_safe_dt * 0.9)))
    dt_sub = dt / n_sub

    curr = C.astype(np.float64, copy=True)
    total_injected = 0.0
    inv_dx = 1.0 / dx
    inv_dy = 1.0 / dy
    inv_dx2 = 1.0 / (dx * dx)
    inv_dy2 = 1.0 / (dy * dy)

    for _ in range(n_sub):
        nxt = np.zeros_like(curr)
        for r in range(ny):
            for c in range(nx):
                val = curr[r, c]
                cE = curr[r, c + 1] if c < nx - 1 else val
                cW = curr[r, c - 1] if c > 0 else val
                cN = curr[r + 1, c] if r < ny - 1 else val
                cS = curr[r - 1, c] if r > 0 else val

                upW = cW if c > 0 else (val if boundary_type == "zero-gradient" else 0.0)
                upE = cE if c < nx - 1 else (val if boundary_type == "zero-gradient" else 0.0)
                upS = cS if r > 0 else (val if boundary_type == "zero-gradient" else 0.0)
                upN = cN if r < ny - 1 else (val if boundary_type == "zero-gradient" else 0.0)

                if boundary_type == "no-flux":
                    fluxE = ux * (val if ux >= 0 else cE) if c < nx - 1 else 0.0
                    fluxW = ux * (cW if ux >= 0 else val) if c > 0 else 0.0
                    fluxN = uy * (val if uy >= 0 else cN) if r < ny - 1 else 0.0
                    fluxS = uy * (cS if uy >= 0 else val) if r > 0 else 0.0
                else:
                    fluxE = ux * (val if ux >= 0 else upE)
                    fluxW = ux * (upW if ux >= 0 else val)
                    fluxN = uy * (val if uy >= 0 else upN)
                    fluxS = uy * (upS if uy >= 0 else val)

                div_adv = (fluxE - fluxW) * inv_dx + (fluxN - fluxS) * inv_dy
                dE = (cE - val) if c < nx - 1 else 0.0
                dW = (val - cW) if c > 0 else 0.0
                dN = (cN - val) if r < ny - 1 else 0.0
                dS = (val - cS) if r > 0 else 0.0
                lap = (dE - dW) * inv_dx2 + (dN - dS) * inv_dy2

                nxt[r, c] = max(0.0, val - dt_sub * div_adv + dt_sub * diffusion * lap - dt_sub * decay * val)

        total_injected += apply_point_sources(nxt, sources, dt_sub, nx, ny, dx, dy)
        curr = nxt

    return curr, total_injected
