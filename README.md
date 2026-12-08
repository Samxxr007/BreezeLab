# BreezeLab 2.0 — Geospatial Air Pollution Dispersion & Monitoring Intelligence Platform

**Tagline:** Model the flow. Understand the impact. Monitor smarter.  
**Course:** Applied Mathematics (UBA0611) — Vector Calculus on PDEs  
**Repository:** [https://github.com/Samxxr007/BreezeLab](https://github.com/Samxxr007/BreezeLab)

---

## 1. Platform Overview

**BreezeLab 2.0** transforms the 2-D advection–diffusion solver into a georeferenced environmental intelligence workstation:

- **Real Geographic Maps (MapLibre GL JS + MapTiler / OSM):** Search locations via Nominatim, discover candidate factories/highways/schools/hospitals via Overpass, and project all finite-difference grids into metric UTM coordinates via `proj4` (never computing derivatives in lat/lng degrees).
- **Live & Historical Meteorology (Open-Meteo):** Fetch live or ERA5 historical wind speed/direction and ambient air quality, or override manually for mathematical experiments.
- **Point, Line & Area Emission Sources:** Configure stacks, highway corridors, and industrial/construction polygons with exact mass-conserving source discretization.
- **Three Dispersion Modes:**
  1. **Eulerian Advection–Diffusion–Decay PDE** ($\partial C/\partial t + \nabla\cdot(\mathbf{u}C) = \nabla\cdot(D\nabla C) + S - \lambda C$) with mass-balance accounting and Web Worker offloading.
  2. **Steady-State Gaussian Plume** (Pasquill–Gifford classes A–F, with explicit calm-wind singularity warnings).
  3. **Illustrative Wind-Driven Tracer Particles** (advected strictly by numerical wind velocity and diffusion).
- **Vector Calculus Lab:** Compute $\nabla C$, $\nabla\cdot\mathbf{u}$, $(\nabla\times\mathbf{u})_z$, and regional $\iint C\,dA$, including synthetic rotational/divergent/convergent/shear wind experiments.
- **Intelligent Monitoring Station Placement Optimizer:** Multi-criteria + greedy maximum-coverage algorithm integrating modelled concentration, $|\nabla C|$, sensitive receptors, existing **CPCB (`data.gov.in` resource `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`)** and **OpenAQ v3** stations, minimum separation ($d_{\min}$), and budget constraints.
- **Multi-Format Exports:** CSV, GeoJSON, KML, JSON, and printable PDF reports.

---

## 2. Quick Start (Dual-Mode Architecture)

### Option A: Zero-Setup Local Frontend Mode (React + MapLibre + Web Workers)
```bash
npm install
cp .env.example .env.local   # Optional: add VITE_MAPTILER_API_KEY
npm run dev
```
Open `http://127.0.0.1:5173/`. All numerical simulation, UTM projection, Open-Meteo weather, OSM discovery, and station optimization work out of the box without a database.

### Option B: Full-Stack Mode (FastAPI + NumPy/SciPy + CPCB/OpenAQ Proxy)
```bash
cd backend
cp .env.example .env         # Add DATA_GOV_API_KEY and OPENAQ_API_KEY
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Option C: Docker + PostgreSQL/PostGIS
```bash
docker compose up --build
```

---

## 3. Verification & Automated Tests

```bash
# TypeScript strict check & Vite production build
npx tsc --noEmit
npm run build

# Python solver parity tests
cd backend && python -m pytest -v
```
All **14 frontend mathematical/geospatial/optimization tests** (also runnable live in the UI under **Settings & Validation**) and **4 Python solver parity tests** pass.

---

## 4. Academic Integrity & Limitations

BreezeLab 2.0 is an applied mathematics educational and exploratory modelling workstation—**not** a certified regulatory 3-D dispersion model. Modelled concentrations, hypothetical emission presets, and model-based candidate monitoring sites are strictly distinguished from measured CPCB/OpenAQ/Open-Meteo observations.
