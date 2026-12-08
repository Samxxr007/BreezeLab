# BreezeLab 2.0

**Model the flow. Understand the impact. Monitor smarter.**

BreezeLab 2.0 is a **geospatial air pollution dispersion and monitoring intelligence workstation** built for Applied Mathematics (UBA0611) and environmental engineering workflows. It combines real geographic maps, locally projected metric grids, conservative finite-difference PDE solving, vector calculus diagnostics, and multi-criteria monitoring station placement optimization.

---

## Key Capabilities

### 1. Real Geographic Mapping & Metric Projection
- **Interactive Maps (`MapLibre GL JS`):** Vector street maps, dark scientific basemaps, satellite imagery, and optional 3-D concentration surface extrusion via **MapTiler** (with zero-key **OpenStreetMap** / **Esri** fallback).
- **Location Search & Feature Discovery:** Search any city, industrial belt, or highway via **Nominatim**, and scan surrounding factories, roads, schools, hospitals, and residential zones via **OpenStreetMap Overpass** (candidate features always require user confirmation before becoming emission sources).
- **UTM Metric Projection (`proj4`):** Automatically selects the local UTM zone and projects WGS84 coordinates into metres before any finite-difference derivative or distance calculation is performed.

### 2. Multi-Source & Weather-Driven Dispersion Modelling
- **Emission Source Geometries:** Configure **Point** (industrial stacks), **Line** (highways/traffic corridors), and **Area** (industrial zones/construction sites) emitters, or import/export sources as **GeoJSON**.
- **Live & Historical Meteorology (`Open-Meteo`):** Fetch real-time or ERA5 historical wind speed, wind direction, temperature, humidity, pressure, and ambient air quality—or run manual mathematical experiments.
- **Three Scientifically Differentiated Modes:**
  1. **Eulerian Advection–Diffusion–Decay PDE:**
     $$\frac{\partial C}{\partial t} + \nabla\cdot(\mathbf{u}C) = \nabla\cdot(D\nabla C) + S(x,y,t) - \lambda C$$
     with combined CFL + diffusion stability enforcement, auto-substepping, and live mass-balance accounting (`initial`, `injected`, `domain`, `outflow`, `decayed`, `residual`).
  2. **Steady-State Gaussian Plume:** Analytical point-source dispersion with Pasquill–Gifford stability classes (A–F) and explicit calm-wind ($|u| < 0.5\,\text{m/s}$) warnings.
  3. **Wind-Driven Tracer Particles:** Lagrangian flow tracers advected strictly by local numerical wind velocity and diffusion.

### 3. Vector Calculus Laboratory & Hotspot Intelligence
- **Field Diagnostics:** Real-time computation of Concentration Gradient ($\nabla C$), Wind Divergence ($\nabla\cdot\mathbf{u}$), Out-of-Plane Curl / Vorticity ($(\nabla\times\mathbf{u})_z$), and 2-D Double Integration ($M(t) = \iint_\Omega C\,dA$), including interactive regional sub-domain integration and synthetic rotational/divergent/convergent/shear wind experiments.
- **Hotspot & Receptor Analysis:** Identifies peak concentration coordinates, time-to-peak, plume travel bearing, spread radius, threshold exceedance area, and modelled concentrations at nearby schools, hospitals, and residential zones.

### 4. Intelligent Monitoring Station Placement Optimizer
- **Live Network Integration:** Proxies **CPCB Real-Time AQI** (`data.gov.in` resource `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`) and **OpenAQ v3** stations, plus user CSV station uploads, to map existing monitoring coverage.
- **Multi-Criteria Maximum-Coverage Optimization:** Scores candidate locations across normalized modelled concentration, $|\nabla C|$, sensitive receptor proximity, and existing coverage gaps, then selects stations via greedy maximum-coverage subject to minimum separation ($d_{\min}$), coverage radius ($R_{\text{cov}}$), and budget constraints.
- **Transparent Rationale:** Clicking any recommended station (`upwind_background`, `industrial_boundary`, `downwind_hotspot`, `high_gradient`, `sensitive_receptor`, `roadside_traffic`) explains exactly why it was selected.

### 5. Reporting & GIS Exports
- Export live simulation results and recommended station networks as **CSV**, **GeoJSON**, **KML**, **JSON**, and **Print / PDF** reports.

---

## Architecture

```text
BreezeLab/
├── src/
│   ├── components/map/        # MapLibre GL JS + ImageData heatmap + 3D extrusion + vector overlay
│   ├── geospatial/            # proj4 UTM projection, Nominatim & Overpass services
│   ├── simulation/            # Conservative PDE solver, Point/Line/Area sources, Gaussian Plume, Particles, Exports
│   ├── mathematics/           # Gradient, Divergence, Curl, Double Integration, 14-test validation suite
│   ├── analysis/              # Hotspot detection & sensitive receptor evaluation
│   ├── optimization/          # Multi-criteria maximum-coverage monitoring station optimizer
│   ├── services/              # Open-Meteo weather/AQ & CPCB/OpenAQ backend clients
│   ├── state/                 # SimulationContext, timeline scrubbing, LocalStorage persistence & 7 guided presets
│   ├── workers/               # Web Worker for off-thread PDE stepping
│   └── pages/                 # 11 pages (Overview, Geospatial Sim Lab, Sources, Weather, Vector Lab, Hotspots, Monitoring, Scenarios, Reports, Math, Settings)
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI server (CPCB/OpenAQ proxies, NumPy solver endpoint, SQLite persistence)
│   │   └── solver_engine.py   # Python NumPy PDE engine (unit & stability parity with TypeScript)
│   ├── tests/                 # Pytest solver parity suite
│   ├── Dockerfile
│   └── requirements.txt
├── docker-compose.yml         # PostgreSQL + PostGIS + FastAPI backend
└── .github/workflows/ci.yml   # Automated TypeScript, Vite build, 14 JS tests & 4 Python parity tests
```

---

## Quick Start

### 1. Local Zero-Setup Mode (Frontend + Web Worker)
Works immediately without Python or a database:
```bash
git clone https://github.com/Samxxr007/BreezeLab.git
cd BreezeLab
npm install
cp .env.example .env.local   # Optional: add VITE_MAPTILER_API_KEY
npm run dev
```
Open `http://127.0.0.1:5173/`.

### 2. Full-Stack Mode (FastAPI + CPCB / OpenAQ Proxies)
```bash
cd backend
cp .env.example .env         # Add DATA_GOV_API_KEY and OPENAQ_API_KEY
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://127.0.0.1:8000/docs`.

### 3. Docker + PostGIS Mode
```bash
docker compose up --build
```

---

## Verification & Automated Tests

```bash
# TypeScript strict check & Vite production build
npx tsc --noEmit
npm run build

# Python solver parity tests
cd backend && python -m pytest -v
```

- **Frontend Numerical, Geospatial & Optimization Suite (`T1`–`T14`):** 14 / 14 passing (also runnable in-app under **Settings & Validation**).
- **Python Backend Parity Suite:** 4 / 4 passing.

---

## Scientific Integrity & Limitations

BreezeLab 2.0 is an applied mathematics educational and exploratory environmental modelling workstation—**not** a certified regulatory 3-D atmospheric dispersion model (such as AERMOD or WRF-Chem). Modelled concentrations, hypothetical preset emission rates, and model-based candidate monitoring sites are explicitly distinguished from measured CPCB, OpenAQ, and Open-Meteo observations.
