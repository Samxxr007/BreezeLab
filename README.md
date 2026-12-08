# BreezeLab 2.0 — Geospatial Air Pollution Dispersion & Monitoring Intelligence Platform

[![Quality Gate](https://github.com/Samxxr007/BreezeLab/actions/workflows/ci.yml/badge.svg)](https://github.com/Samxxr007/BreezeLab/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/Node.js-v24.5-252D28?style=flat-square&logo=nodedotjs&logoColor=white)](.)
[![Python](https://img.shields.io/badge/Python-3.13-426B53?style=flat-square&logo=python&logoColor=white)](.)
[![React](https://img.shields.io/badge/React-19-506E86?style=flat-square&logo=react&logoColor=white)](.)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](.)
[![MapLibre](https://img.shields.io/badge/MapLibre-GL_JS-396CB2?style=flat-square&logo=maplibre&logoColor=white)](.)
[![Design System](https://img.shields.io/badge/Design%20System-Geospatial%20Command%20Console-0B1220?style=flat-square)](.)

**BreezeLab 2.0** is an applied mathematics (UBA0611) geospatial air pollution dispersion modelling and monitoring intelligence workstation. The platform transforms a 2-D advection–diffusion–decay partial differential equation solver onto real geographic maps with local UTM metric projection (`proj4`), live and historical **Open-Meteo** meteorology, **OpenStreetMap** facility and sensitive receptor discovery, **CPCB** and **OpenAQ v3** monitoring network integration, interactive vector calculus diagnostics, and multi-criteria maximum-coverage monitoring station placement optimization.

---

## 📑 Table of Contents

- [System Architecture](#-system-architecture)
- [Key Capabilities](#-key-capabilities)
  - [1. Geospatial Mapping & Metric Projection](#1-geospatial-mapping--metric-projection)
  - [2. Multi-Source & Weather-Driven Dispersion](#2-multi-source--weather-driven-dispersion)
  - [3. Vector Calculus Laboratory & Hotspot Intelligence](#3-vector-calculus-laboratory--hotspot-intelligence)
  - [4. Intelligent Monitoring Station Placement Optimizer](#4-intelligent-monitoring-station-placement-optimizer)
- [Quick Start & Installation](#-quick-start--installation)
- [Running Automated Tests](#-running-automated-tests)
- [Project Structure](#-project-structure)
- [Application Page Guide](#-application-page-guide)
- [Academic Module Mapping & Limitations](#-academic-module-mapping--limitations)

---

## 🏛 System Architecture

BreezeLab 2.0 separates presentation, geospatial projection, numerical PDE solving, external telemetry proxies, and persistence across a dual-mode architecture (zero-setup local Web Worker mode + optional FastAPI scientific backend):

```mermaid
flowchart TD
    subgraph UI["Presentation Tier (React 19 + MapLibre GL JS + Vite :5173)"]
        Console["Geospatial Command Console"]
        Map["MapLibre GL JS + ImageData Heatmap + 3D Extrusion"]
        Pages["11 Workspaces: Sim Lab / Vector Lab / Hotspots / Monitoring / Reports"]
    end

    subgraph Engine["Client Computational Tier (TypeScript + Web Worker)"]
        Proj["proj4 Local UTM Metric Projection"]
        Solver["Conservative Advection-Diffusion-Decay Solver"]
        Calc["Vector Calculus Lab: Grad / Div / Curl / Double Integral"]
        Opt["Greedy Max-Coverage Monitoring Optimizer"]
    end

    subgraph API["Backend & Proxy Tier (Python FastAPI :8000)"]
        PySolver["NumPy Solver Parity Engine"]
        CPCB["CPCB Proxy (data.gov.in 3b01bcb8)"]
        OpenAQ["OpenAQ v3 Proxy"]
    end

    subgraph DB["Persistence & External Feeds"]
        Local["LocalStorage / SQLite / PostGIS"]
        Ext["MapTiler / Nominatim / Overpass / Open-Meteo"]
    end

    UI --> Engine
    UI --> API
    UI --> Ext
    API --> Local
    API --> Ext
```

---

## ⚡ Key Capabilities

### 1. Geospatial Mapping & Metric Projection
- **Real Street, Dark & Satellite Maps (`MapLibre GL JS`):** Renders **MapTiler** (`streets-v2-dark`, `streets-v2`, `hybrid`) with automatic zero-key **OpenStreetMap** / **Esri World Imagery** fallback.
- **Location Search & Discovery:** Geocodes cities, industrial estates, and highways via **Nominatim** and scans surrounding factories, roads, schools, hospitals, and residential zones via **Overpass** (all discovered emitters require explicit user confirmation).
- **UTM Metric Projection (`proj4`):** Projects WGS84 coordinates into local UTM metres before computing any finite differences or distances.

### 2. Multi-Source & Weather-Driven Dispersion
- **Point, Line & Area Sources:** Supports industrial stacks, highway traffic corridors, and industrial/construction polygons with exact mass-conserving discretization and GeoJSON import/export.
- **Live & Historical Meteorology (`Open-Meteo`):** Integrates live forecast wind, ERA5 historical archives, and ambient air quality, with clean manual experimental override and cached offline fallback.
- **Three Dispersion Modes:**
  1. **Eulerian Advection–Diffusion–Decay PDE:** $\partial C/\partial t + \nabla\cdot(\mathbf{u}C) = \nabla\cdot(D\nabla C) + S - \lambda C$ with combined CFL + diffusion stability enforcement ($\nu \le 1$) and full mass-balance tracking.
  2. **Steady-State Gaussian Plume:** Pasquill–Gifford classes A–F with explicit calm-wind ($|u| < 0.5\,\text{m/s}$) applicability warnings.
  3. **Wind-Driven Tracer Particles:** Lagrangian particles advected strictly by the numerical velocity field and diffusion.

### 3. Vector Calculus Laboratory & Hotspot Intelligence
- **Field Diagnostics:** Computes Concentration Gradient ($\nabla C$), Wind Divergence ($\nabla\cdot\mathbf{u}$), Out-of-Plane Curl ($(\nabla\times\mathbf{u})_z$), and 2-D Double Integration ($M(t) = \iint_\Omega C\,dA$), including regional sub-domain integration and synthetic rotational/divergent/convergent/shear wind experiments.
- **Hotspot & Receptor Analysis:** Tracks peak location, time-to-peak, plume travel bearing, spread radius, threshold exceedance area, and modelled concentrations at sensitive receptors.

### 4. Intelligent Monitoring Station Placement Optimizer
- **Existing Network Integration:** Proxies **CPCB Real-Time AQI** (`resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`) and **OpenAQ v3** stations plus user CSV uploads.
- **Multi-Criteria Maximum-Coverage Selection:** Scores candidates across modelled concentration, $|\nabla C|$, receptor proximity, and existing coverage gaps, then selects stations subject to minimum separation ($d_{\min}$), coverage radius ($R_{\text{cov}}$), and budget limits, providing per-station rationale and **CSV / GeoJSON / KML / JSON / PDF** exports.

---

## 🚀 Quick Start & Installation

### 1. Local Zero-Setup Mode (Frontend + Web Worker)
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
Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Docker + PostGIS Mode
```bash
docker compose up --build
```

---

## 🧪 Running Automated Tests

```bash
# TypeScript strict check & Vite production build
npx tsc --noEmit
npm run build

# Python backend solver parity tests
cd backend && python -m pytest -v
```

- **Frontend Numerical, Geospatial & Optimization Suite (`T1`–`T14`):** **14 / 14 passing** (also runnable interactively in **Settings & Validation**).
- **Python Backend Parity Suite:** **4 / 4 passing**.

---

## 📁 Project Structure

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
│   └── pages/                 # 11 full-featured application pages
├── backend/
│   ├── app/                   # FastAPI app + NumPy solver parity engine
│   ├── tests/                 # Pytest solver parity suite
│   ├── Dockerfile
│   └── requirements.txt
├── docker-compose.yml         # PostgreSQL + PostGIS + FastAPI backend
└── .github/workflows/ci.yml   # Automated CI for TS, Vite build, 14 JS tests & 4 Python tests
```

---

## 🧭 Application Page Guide

| Page | Purpose |
| --- | --- |
| Overview | Live KPIs, georeferenced plume preview, time-series chart, and saved scenarios. |
| Geospatial Sim Lab | Flagship map-first workspace: location search, OSM scan, weather, PDE controls, and timeline scrubber. |
| Emission Sources | Point, Line, and Area source inventory with traffic estimator and GeoJSON import/export. |
| Atmospheric Data | Live/historical Open-Meteo weather, ambient AQ, and manual wind experimentation. |
| Vector Calculus Lab | $\nabla C$, $\nabla\cdot\mathbf{u}$, $(\nabla\times\mathbf{u})_z$, regional $\iint C\,dA$, and synthetic wind fields. |
| Hotspot Intelligence | Peak location, spread radius, exceedance area, and sensitive receptor concentration table. |
| Monitoring Planner | CPCB/OpenAQ network overlay, multi-criteria optimizer controls, station rationale, and KML export. |
| Scenario Comparison | 7 guided presets, LocalStorage scenario library, and side-by-side parameter/metric comparison. |
| Reports & Exports | Time-series charts and downloadable CSV, GeoJSON, KML, JSON, and printable PDF reports. |
| Math & Methodology | Governing PDE, combined stability criterion, UTM projection, and optimizer derivations. |
| Settings & Validation | Grid resolution, boundary condition, removal rate $\lambda$, and live 14-test validation runner. |

---

## 🎓 Academic Module Mapping & Limitations

- **Module 1:** Domain, geographic projection, weather integration, and Point/Line/Area source configuration.
- **Module 2:** Conservative 2-D Eulerian advection–diffusion–decay solver and steady-state Gaussian plume model.
- **Module 3:** Vector calculus field diagnostics, hotspot analysis, and monitoring station placement optimization.

BreezeLab 2.0 is an applied mathematics educational and exploratory environmental modelling workstation—**not** a certified regulatory 3-D dispersion model (such as AERMOD or WRF-Chem). Modelled concentrations, hypothetical preset emission rates, and model-based candidate monitoring sites are explicitly distinguished from measured CPCB, OpenAQ, and Open-Meteo observations.
