"""Cross-engine mathematical verification tests for BreezeLab 2.0 Python solver."""

import numpy as np
from app.solver_engine import PointSourcePy, check_stability, step_eulerian


def test_zero_source_stays_zero():
    C = np.zeros((20, 20), dtype=np.float64)
    for _ in range(10):
        C, _ = step_eulerian(C, ux=2.0, uy=1.0, dx=10.0, dy=10.0, diffusion=1.5, dt=0.1, sources=[])
    assert np.max(np.abs(C)) < 1e-12


def test_diffusion_mass_conservation_no_flux():
    C = np.zeros((25, 25), dtype=np.float64)
    C[8:16, 8:16] = 50.0
    dx = dy = 2.0
    init_mass = float(np.sum(C) * dx * dy)
    for _ in range(30):
        C, _ = step_eulerian(
            C, ux=0.0, uy=0.0, dx=dx, dy=dy, diffusion=1.5, dt=0.1, sources=[], boundary_type="no-flux"
        )
    final_mass = float(np.sum(C) * dx * dy)
    assert abs(final_mass - init_mass) / init_mass < 1e-10


def test_source_injection_conservation():
    C = np.zeros((20, 20), dtype=np.float64)
    dx = dy = 5.0
    C, inj = step_eulerian(
        C,
        ux=0.0,
        uy=0.0,
        dx=dx,
        dy=dy,
        diffusion=0.0,
        dt=2.0,
        sources=[PointSourcePy(x=10.0, y=10.0, rate=1500.0)],
        boundary_type="no-flux",
    )
    domain_mass = float(np.sum(C) * dx * dy)
    assert abs(inj - 3000.0) < 1e-9
    assert abs(domain_mass - 3000.0) < 1e-9


def test_combined_stability_detection():
    stable, nu, max_dt = check_stability(ux=10.0, uy=10.0, dx=1.0, dy=1.0, diffusion=5.0, dt=1.0)
    assert not stable
    assert nu > 1.0
    assert max_dt < 0.05
