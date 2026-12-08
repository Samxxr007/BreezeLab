"""BreezeLab 2.0 – FastAPI Backend Server

Provides:
  - /health
  - /api/v1/monitoring/cpcb   (Proxies data.gov.in resource 3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69)
  - /api/v1/monitoring/openaq (Proxies OpenAQ v3 locations)
  - /api/v1/simulations/run   (NumPy Eulerian PDE solver with validation limits)
  - /api/v1/scenarios         (SQLite lightweight persistence, PostGIS-ready)
"""

from __future__ import annotations
import os
import sqlite3
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
import numpy as np
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.solver_engine import PointSourcePy, step_eulerian

load_dotenv()

DATA_GOV_API_KEY = os.getenv("DATA_GOV_API_KEY", "").strip()
OPENAQ_API_KEY = os.getenv("OPENAQ_API_KEY", "").strip()
CPCB_RESOURCE_ID = "3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"
DB_PATH = os.getenv("BREEZELAB_SQLITE_PATH", "breezelab_local.db")

app = FastAPI(title="BreezeLab 2.0 API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scenarios (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                payload TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


init_db()


class SourceInput(BaseModel):
    x: float
    y: float
    rate: float = Field(ge=0)


class SimulationRunRequest(BaseModel):
    nx: int = Field(ge=3, le=120, default=40)
    ny: int = Field(ge=3, le=120, default=40)
    dx: float = Field(gt=0, default=40.0)
    dy: float = Field(gt=0, default=40.0)
    ux: float = 2.0
    uy: float = 1.0
    diffusion: float = Field(ge=0, default=15.0)
    decay_rate: float = Field(ge=0, default=0.0)
    dt: float = Field(gt=0, le=30.0, default=2.0)
    steps: int = Field(ge=1, le=200, default=10)
    boundary_type: str = "open"
    sources: List[SourceInput] = []


class ScenarioCreate(BaseModel):
    id: str
    name: str
    params: Dict[str, Any]


@app.get("/")
def root() -> Dict[str, Any]:
    return {
        "service": "BreezeLab 2.0 API",
        "status": "running",
        "docs": "/docs",
        "health": "/health",
        "endpoints": [
            "/api/v1/monitoring/cpcb",
            "/api/v1/monitoring/openaq",
            "/api/v1/simulations/run",
            "/api/v1/scenarios",
        ],
    }


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "cpcb_configured": bool(DATA_GOV_API_KEY),
        "openaq_configured": bool(OPENAQ_API_KEY),
    }


@app.get("/api/v1/monitoring/cpcb")
async def get_cpcb_stations(
    state: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> Dict[str, Any]:
    if not DATA_GOV_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="DATA_GOV_API_KEY is not configured in backend/.env",
        )

    params: Dict[str, Any] = {
        "api-key": DATA_GOV_API_KEY,
        "format": "json",
        "limit": limit,
    }
    if state:
        params["filters[state]"] = state
    if city:
        params["filters[city]"] = city

    url = f"https://api.data.gov.in/resource/{CPCB_RESOURCE_ID}"
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(url, params=params)
        if resp.status_code != 200:
            raise HTTPException(status_code=502, detail=f"data.gov.in HTTP {resp.status_code}")
        payload = resp.json()

    stations = []
    for idx_rec, rec in enumerate(payload.get("records", [])):
        try:
            lat = float(rec.get("latitude", "nan"))
            lng = float(rec.get("longitude", "nan"))
        except ValueError:
            continue
        if not (np.isfinite(lat) and np.isfinite(lng)):
            continue

        stations.append(
            {
                "id": f"cpcb-{idx_rec}-{rec.get('station', 'stn')[:12]}",
                "name": rec.get("station", "CPCB Station"),
                "provider": "CPCB",
                "state": rec.get("state"),
                "city": rec.get("city"),
                "lat": lat,
                "lng": lng,
                "pollutantId": rec.get("pollutant_id"),
                "minValue": _safe_float(rec.get("min_value")),
                "maxValue": _safe_float(rec.get("max_value")),
                "avgValue": _safe_float(rec.get("avg_value")),
                "lastUpdated": rec.get("last_update"),
            }
        )

    return {
        "resource_id": CPCB_RESOURCE_ID,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "count": len(stations),
        "stations": stations,
    }


@app.get("/api/v1/monitoring/openaq")
async def get_openaq_stations(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_m: int = Query(default=25000, ge=1000, le=25000),
) -> Dict[str, Any]:
    if not OPENAQ_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="OPENAQ_API_KEY is not configured in backend/.env",
        )

    url = "https://api.openaq.org/v3/locations"
    params = {"coordinates": f"{lat:.4f},{lng:.4f}", "radius": radius_m, "limit": 50}
    headers = {"X-API-Key": OPENAQ_API_KEY}

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(url, params=params, headers=headers)
        if resp.status_code != 200:
            raise HTTPException(status_code=502, detail=f"OpenAQ HTTP {resp.status_code}")
        payload = resp.json()

    stations = []
    for item in payload.get("results", []):
        coords = item.get("coordinates") or {}
        slat = coords.get("latitude")
        slng = coords.get("longitude")
        if slat is None or slng is None:
            continue
        stations.append(
            {
                "id": f"openaq-{item.get('id')}",
                "name": item.get("name") or f"OpenAQ #{item.get('id')}",
                "provider": "OpenAQ",
                "city": item.get("locality"),
                "lat": float(slat),
                "lng": float(slng),
                "lastUpdated": (item.get("datetimeLast") or {}).get("utc"),
            }
        )

    return {
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "count": len(stations),
        "stations": stations,
    }


@app.post("/api/v1/simulations/run")
def run_simulation(req: SimulationRunRequest) -> Dict[str, Any]:
    C = np.zeros((req.ny, req.nx), dtype=np.float64)
    sources = [PointSourcePy(x=s.x, y=s.y, rate=s.rate) for s in req.sources]
    total_injected = 0.0
    for _ in range(req.steps):
        C, inj = step_eulerian(
            C,
            ux=req.ux,
            uy=req.uy,
            dx=req.dx,
            dy=req.dy,
            diffusion=req.diffusion,
            dt=req.dt,
            sources=sources,
            decay=req.decay_rate,
            boundary_type=req.boundary_type,
        )
        total_injected += inj

    total_mass = float(np.sum(C) * req.dx * req.dy)
    return {
        "t_s": req.steps * req.dt,
        "total_injected_ug": total_injected,
        "domain_mass_ug": total_mass,
        "max_conc_ug_m2": float(np.max(C)),
        "mean_conc_ug_m2": float(np.mean(C)),
        "field": C.flatten().tolist(),
    }


@app.get("/api/v1/scenarios")
def list_scenarios() -> List[Dict[str, Any]]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute("SELECT id, name, payload, created_at FROM scenarios ORDER BY created_at DESC").fetchall()
    return [{"id": r[0], "name": r[1], "params": json.loads(r[2]), "created_at": r[3]} for r in rows]


@app.post("/api/v1/scenarios")
def save_scenario_db(item: ScenarioCreate) -> Dict[str, str]:
    now = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO scenarios (id, name, payload, created_at) VALUES (?, ?, ?, ?)",
            (item.id, item.name, json.dumps(item.params), now),
        )
    return {"status": "saved", "id": item.id}


def _safe_float(val: Any) -> Optional[float]:
    try:
        f = float(val)
        return f if np.isfinite(f) else None
    except (TypeError, ValueError):
        return None
