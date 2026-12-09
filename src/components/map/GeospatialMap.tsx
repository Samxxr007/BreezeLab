// BreezeLab 2.0 – Interactive Georeferenced Map & Scientific Overlay
//
// Uses MapLibre GL JS with MapTiler (when VITE_MAPTILER_API_KEY is set) or
// Carto/OSM raster fallback. Binds the numerical PDE concentration grid to
// exact WGS84 geographic bounds so the plume remains locked during zoom, pan,
// rotation, and 3-D pitch.

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useSimulation } from '../../state/simulationStore';
import { idx } from '../../simulation/grid';
import { getInterpolatedColor } from '../simulation/canvasRenderer';
import { gridCoordsToLatLng, latLngToGridCoords } from '../../geospatial/projection';
import { generateSpatialWindField } from '../../simulation/windFields';
import { advectParticles, spawnParticlesFromSources, type TracerParticle } from '../../simulation/particleModel';
import type { CandidateOsmEmitter } from '../../geospatial/osmService';
import { Crosshair, Compass } from 'lucide-react';

export type BasemapStyle = 'dark' | 'streets' | 'satellite';

interface GeospatialMapProps {
  interactive?: boolean;
  heightClass?: string;
  basemap?: BasemapStyle;
  opacity?: number;
  fixedMaxScale?: number;
  showHeatmap?: boolean;
  showWindVectors?: boolean;
  showParticles?: boolean;
  showGridBounds?: boolean;
  showReceptors?: boolean;
  showExistingStations?: boolean;
  showRecommendedStations?: boolean;
  show3dSurface?: boolean;
  osmCandidates?: CandidateOsmEmitter[];
  onSelectOsmCandidate?: (cand: CandidateOsmEmitter) => void;
  placeSourceMode?: 'none' | 'point' | 'line' | 'area';
  onPlaceComplete?: () => void;
}

function getFallbackMapStyle(basemap: BasemapStyle): maplibregl.StyleSpecification {
  const tileUrl =
    basemap === 'satellite'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  const attribution =
    basemap === 'satellite'
      ? '© Esri, Maxar, Earthstar Geographics'
      : '© OpenStreetMap contributors';

  const paint: Record<string, number> =
    basemap === 'dark'
      ? {
          'raster-brightness-max': 0.42,
          'raster-contrast': 0.35,
          'raster-saturation': -0.75,
        }
      : {};

  return {
    version: 8,
    sources: {
      'base-raster': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        attribution,
      },
    },
    layers: [
      {
        id: 'base-raster-layer',
        type: 'raster',
        source: 'base-raster',
        paint,
      },
    ],
  };
}

function getMapStyle(basemap: BasemapStyle): maplibregl.StyleSpecification | string {
  const maptilerKey = (import.meta.env.VITE_MAPTILER_API_KEY as string | undefined)?.trim();

  if (maptilerKey) {
    if (basemap === 'satellite') {
      return `https://api.maptiler.com/maps/hybrid/style.json?key=${maptilerKey}`;
    }
    if (basemap === 'streets') {
      return `https://api.maptiler.com/maps/streets-v2/style.json?key=${maptilerKey}`;
    }
    return `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${maptilerKey}`;
  }

  return getFallbackMapStyle(basemap);
}

export const GeospatialMap: React.FC<GeospatialMapProps> = ({
  interactive = true,
  heightClass = 'h-full min-h-[520px]',
  basemap = 'streets',
  opacity = 0.72,
  fixedMaxScale,
  showHeatmap = true,
  showWindVectors = true,
  showParticles = true,
  showGridBounds = true,
  showReceptors = true,
  showExistingStations = true,
  showRecommendedStations = true,
  show3dSurface = false,
  osmCandidates = [],
  onSelectOsmCandidate,
  placeSourceMode = 'none',
  onPlaceComplete,
}) => {
  const {
    state,
    receptors,
    existingStations,
    optimizationResult,
    selectedStation,
    setSelectedStation,
    setSelectedPoint,
    addGeoSource,
  } = useSimulation();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heatmapOffscreenRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<TracerParticle[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ lat: number; lng: number; conc?: number } | null>(null);

  const bounds = state.params.grid.bounds;
  const centerLat = bounds?.centerLat ?? 13.165;
  const centerLng = bounds?.centerLng ?? 80.265;

  // Initialize MapLibre instance
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: getMapStyle(basemap),
      center: [centerLng, centerLat],
      zoom: 13.2,
      pitch: show3dSurface ? 45 : 0,
      bearing: 0,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');

    let fallbackApplied = false;
    setMapError(false);
    map.on('style.load', () => {
      setMapReady(true);
    });
    map.on('load', () => {
      setMapReady(true);
    });
    map.on('error', (ev) => {
      setMapError(true);
      const status = (ev?.error as { status?: number } | undefined)?.status;
      if (!fallbackApplied && (status === 401 || status === 403 || !map.isStyleLoaded())) {
        fallbackApplied = true;
        setMapReady(false);
        map.setStyle(getFallbackMapStyle(basemap));
      }
    });

    mapRef.current = map;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(mapContainerRef.current);
    return () => {
      observer.disconnect();
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [basemap]);

  // Recenter when domain changes significantly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !bounds) return;
    map.easeTo({
      center: [bounds.centerLng, bounds.centerLat],
      pitch: show3dSurface ? 45 : 0,
      duration: 650,
    });
  }, [bounds?.centerLat, bounds?.centerLng, bounds?.north, show3dSurface]);

  // Update georeferenced concentration heatmap & 3D extrusion layer on MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !bounds) return;

    const { nx, ny } = state.params.grid;
    const { C } = state;

    // 1. Render concentration field to offscreen canvas
    if (!heatmapOffscreenRef.current) {
      heatmapOffscreenRef.current = document.createElement('canvas');
    }
    const offscreen = heatmapOffscreenRef.current;
    offscreen.width = nx;
    offscreen.height = ny;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    let maxConc = fixedMaxScale ?? 0;
    if (!fixedMaxScale) {
      for (let i = 0; i < C.length; i++) {
        if (C[i] > maxConc) maxConc = C[i];
      }
    }
    const normBase = maxConc > 1e-4 ? maxConc : 10.0;

    const imgData = ctx.createImageData(nx, ny);
    const pixels = imgData.data;
    const STOPS = [
      [0x16, 0x3b, 0x70],
      [0x16, 0x77, 0xa7],
      [0x29, 0xb9, 0xb7],
      [0xf2, 0xdf, 0x54],
      [0xf5, 0x9e, 0x35],
      [0xd9, 0x34, 0x34],
    ];

    for (let r = 0; r < ny; r++) {
      const yCanvas = ny - 1 - r;
      for (let c = 0; c < nx; c++) {
        const val = C[idx(c, r, nx)];
        if (val > 1e-4) {
          const norm = Math.min(1, val / normBase);
          const seg = norm * (STOPS.length - 1);
          const lo = Math.floor(seg);
          const hi = Math.min(STOPS.length - 1, lo + 1);
          const f = seg - lo;
          const pIdx = (yCanvas * nx + c) * 4;
          pixels[pIdx] = Math.round(STOPS[lo][0] + (STOPS[hi][0] - STOPS[lo][0]) * f);
          pixels[pIdx + 1] = Math.round(STOPS[lo][1] + (STOPS[hi][1] - STOPS[lo][1]) * f);
          pixels[pIdx + 2] = Math.round(STOPS[lo][2] + (STOPS[hi][2] - STOPS[lo][2]) * f);
          pixels[pIdx + 3] = Math.round(Math.min(0.95, 0.2 + 0.8 * Math.pow(norm, 0.55)) * 255);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const dataUrl = offscreen.toDataURL('image/png');
    const coords: [[number, number], [number, number], [number, number], [number, number]] = [
      [bounds.west, bounds.north],
      [bounds.east, bounds.north],
      [bounds.east, bounds.south],
      [bounds.west, bounds.south],
    ];

    const imgSource = map.getSource('breezelab-heatmap') as maplibregl.ImageSource | undefined;
    if (imgSource) {
      imgSource.updateImage({ url: dataUrl, coordinates: coords });
    } else {
      map.addSource('breezelab-heatmap', {
        type: 'image',
        url: dataUrl,
        coordinates: coords,
      });
      map.addLayer({
        id: 'breezelab-heatmap-layer',
        type: 'raster',
        source: 'breezelab-heatmap',
        paint: {
          'raster-opacity': showHeatmap ? opacity : 0,
          'raster-resampling': 'linear',
        },
      });
    }

    if (map.getLayer('breezelab-heatmap-layer')) {
      map.setPaintProperty('breezelab-heatmap-layer', 'raster-opacity', showHeatmap ? opacity : 0);
    }

    // 2. Domain boundary box GeoJSON
    const boxGeoJson = {
      type: 'FeatureCollection' as const,
      features: showGridBounds
        ? [
            {
              type: 'Feature' as const,
              properties: {},
              geometry: {
                type: 'Polygon' as const,
                coordinates: [
                  [
                    [bounds.west, bounds.south],
                    [bounds.east, bounds.south],
                    [bounds.east, bounds.north],
                    [bounds.west, bounds.north],
                    [bounds.west, bounds.south],
                  ],
                ],
              },
            },
          ]
        : [],
    };

    const boxSrc = map.getSource('breezelab-bounds') as maplibregl.GeoJSONSource | undefined;
    if (boxSrc) {
      boxSrc.setData(boxGeoJson);
    } else {
      map.addSource('breezelab-bounds', { type: 'geojson', data: boxGeoJson });
      map.addLayer({
        id: 'breezelab-bounds-line',
        type: 'line',
        source: 'breezelab-bounds',
        paint: {
          'line-color': '#35C8CF',
          'line-width': 2,
          'line-dasharray': [4, 3],
        },
      });
    }

    // 3. Optional 3D concentration surface (fill-extrusion)
    const extrudeFeatures: Array<{
      type: 'Feature';
      properties: { height: number; color: string };
      geometry: { type: 'Polygon'; coordinates: number[][][] };
    }> = [];
    if (show3dSurface) {
      const stride = Math.max(1, Math.floor(nx / 24));
      for (let r = 0; r < ny - stride; r += stride) {
        for (let c = 0; c < nx - stride; c += stride) {
          const val = C[idx(c, r, nx)];
          if (val <= 1e-3) continue;
          const sw = gridCoordsToLatLng(c, r, state.params.grid);
          const ne = gridCoordsToLatLng(c + stride, r + stride, state.params.grid);
          const norm = Math.min(1, val / normBase);
          extrudeFeatures.push({
            type: 'Feature',
            properties: {
              height: norm * 280,
              color: getInterpolatedColor(norm),
            },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [sw.lng, sw.lat],
                  [ne.lng, sw.lat],
                  [ne.lng, ne.lat],
                  [sw.lng, ne.lat],
                  [sw.lng, sw.lat],
                ],
              ],
            },
          });
        }
      }
    }

    const extSrc = map.getSource('breezelab-3d') as maplibregl.GeoJSONSource | undefined;
    const extData = { type: 'FeatureCollection' as const, features: extrudeFeatures };
    if (extSrc) {
      extSrc.setData(extData);
    } else {
      map.addSource('breezelab-3d', { type: 'geojson', data: extData });
      map.addLayer({
        id: 'breezelab-3d-layer',
        type: 'fill-extrusion',
        source: 'breezelab-3d',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-opacity': 0.78,
        },
      });
    }
  }, [state.C, state.params.grid, mapReady, bounds, showHeatmap, opacity, fixedMaxScale, showGridBounds, show3dSurface]);

  // Synchronized Canvas Overlay for Wind Arrows, Animated Plume Tracers, Sources, Receptors & Stations
  useEffect(() => {
    const map = mapRef.current;
    const canvas = overlayCanvasRef.current;
    if (!map || !canvas || !mapReady || !bounds) return;

    if (particlesRef.current.length === 0 && state.params.sources.length > 0) {
      particlesRef.current = spawnParticlesFromSources(state.params, 14);
    }

    let rafId = 0;
    const fastGridLngLat = (col: number, row: number): [number, number] => {
      const { nx, ny } = state.params.grid;
      const lng = bounds.west + ((col + 0.5) / nx) * (bounds.east - bounds.west);
      const lat = bounds.south + ((row + 0.5) / ny) * (bounds.north - bounds.south);
      return [lng, lat];
    };

    const drawOverlay = () => {
      const parent = mapContainerRef.current;
      if (!parent) return;
      if (canvas.width !== parent.clientWidth || canvas.height !== parent.clientHeight) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // A. Wind Vector Arrows across domain
      if (showWindVectors) {
        const { nx, ny } = state.params.grid;
        const spatial = generateSpatialWindField(state.params.grid, state.params.wind);
        const step = Math.max(4, Math.floor(nx / 7));

        ctx.strokeStyle = 'rgba(215, 245, 233, 0.72)';
        ctx.fillStyle = 'rgba(53, 200, 207, 0.9)';
        ctx.lineWidth = 1.4;

        for (let r = Math.floor(step / 2); r < ny; r += step) {
          for (let c = Math.floor(step / 2); c < nx; c += step) {
            const i = idx(c, r, nx);
            const ux = spatial.uxField[i];
            const uy = spatial.uyField[i];
            const spd = Math.hypot(ux, uy);
            if (spd < 0.05) continue;

            const [lng, lat] = fastGridLngLat(c, r);
            const p = map.project([lng, lat]);
            const angle = Math.atan2(-uy, ux);
            const len = Math.min(26, 10 + spd * 2.5);

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(-len / 2, 0);
            ctx.lineTo(len / 2, 0);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(len / 2, 0);
            ctx.lineTo(len / 2 - 5, -3);
            ctx.lineTo(len / 2 - 5, 3);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // B. Animated Plume Tracer Particles (advected by numerical wind + diffusion)
      if (showParticles && state.params.sources.length > 0) {
        if (state.isRunning || state.params.modelMode === 'particles') {
          particlesRef.current = advectParticles(particlesRef.current, state.params, 0.6);
        }
        for (const pt of particlesRef.current) {
          const [lng, lat] = fastGridLngLat(pt.x, pt.y);
          const px = map.project([lng, lat]);
          const alpha = Math.max(0.08, 1 - pt.age / pt.maxAge) * 0.65;
          ctx.beginPath();
          ctx.arc(px.x, px.y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(234, 241, 247, ${alpha.toFixed(2)})`;
          ctx.fill();
        }
      }

      // C. OSM Candidate Facilities (unconfirmed)
      for (const cand of osmCandidates) {
        const px = map.project([cand.lng, cand.lat]);
        ctx.beginPath();
        ctx.arc(px.x, px.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(130, 146, 166, 0.45)';
        ctx.fill();
        ctx.strokeStyle = '#8292A6';
        ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // D. Active Emission Sources (Point, Line, Area)
      for (const src of state.params.sources) {
        if (src.enabled === false) continue;
        if (src.kind === 'line' && src.lineCoords && src.lineCoords.length >= 2) {
          ctx.beginPath();
          src.lineCoords.forEach((pt, idxPt) => {
            const p = map.project([pt.lng, pt.lat]);
            if (idxPt === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.strokeStyle = '#F59E35';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
        if (src.kind === 'area' && src.polygonCoords && src.polygonCoords.length >= 3) {
          ctx.beginPath();
          src.polygonCoords.forEach((pt, idxPt) => {
            const p = map.project([pt.lng, pt.lat]);
            if (idxPt === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.fillStyle = 'rgba(245, 158, 53, 0.22)';
          ctx.fill();
          ctx.strokeStyle = '#F59E35';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        const lat = src.lat ?? gridCoordsToLatLng(src.x, src.y, state.params.grid).lat;
        const lng = src.lng ?? gridCoordsToLatLng(src.x, src.y, state.params.grid).lng;
        const p = map.project([lng, lat]);

        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#D93434';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#EAF1F7';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = "#182B35";
        ctx.lineWidth = 3;
        ctx.strokeText(src.label, p.x, p.y - 13);
        ctx.fillText(src.label, p.x, p.y - 13);
      }

      // E. Sensitive Receptors (Schools, Hospitals, Residential)
      if (showReceptors) {
        for (const rec of receptors) {
          const p = map.project([rec.lng, rec.lat]);
          ctx.beginPath();
          ctx.rect(p.x - 4, p.y - 4, 8, 8);
          ctx.fillStyle = rec.category === 'hospital' ? '#D93434' : rec.category === 'school' ? '#F2DF54' : '#35C8CF';
          ctx.fill();
          ctx.strokeStyle = '#0B1220';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // F. Existing Monitoring Stations (CPCB / OpenAQ / CSV)
      if (showExistingStations) {
        for (const st of existingStations) {
          const p = map.project([st.lng, st.lat]);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 7);
          ctx.lineTo(p.x + 6, p.y + 5);
          ctx.lineTo(p.x - 6, p.y + 5);
          ctx.closePath();
          ctx.fillStyle = '#8292A6';
          ctx.fill();
          ctx.strokeStyle = '#EAF1F7';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // G. Recommended Monitoring Stations (Optimizer Output)
      if (showRecommendedStations && optimizationResult) {
        for (const recSt of optimizationResult.recommendations) {
          const p = map.project([recSt.lng, recSt.lat]);
          const isSel = selectedStation?.id === recSt.id;

          ctx.beginPath();
          ctx.arc(p.x, p.y, isSel ? 13 : 9, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? 'rgba(23, 184, 151, 0.35)' : 'rgba(53, 200, 207, 0.25)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#17B897';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = isSel ? 2.5 : 1.5;
          ctx.stroke();

          ctx.fillStyle = '#EAF1F7';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(recSt.id, p.x, p.y - 12);
        }
      }

      // H. Selected Inspection Point
      if (state.selectedPoint) {
        const ll = gridCoordsToLatLng(state.selectedPoint.col, state.selectedPoint.row, state.params.grid);
        const p = map.project([ll.lng, ll.lat]);
        ctx.strokeStyle = '#235E86';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - 12, p.y);
        ctx.lineTo(p.x + 12, p.y);
        ctx.moveTo(p.x, p.y - 12);
        ctx.lineTo(p.x, p.y + 12);
        ctx.stroke();
      }

      if (state.isRunning || state.params.modelMode === 'particles') {
        rafId = requestAnimationFrame(drawOverlay);
      }
    };

    drawOverlay();
    map.on('move', drawOverlay);
    map.on('resize', drawOverlay);

    return () => {
      cancelAnimationFrame(rafId);
      map.off('move', drawOverlay);
      map.off('resize', drawOverlay);
    };
  }, [
    mapReady,
    bounds,
    state.params,
    state.isRunning,
    state.selectedPoint,
    showWindVectors,
    showParticles,
    showReceptors,
    showExistingStations,
    showRecommendedStations,
    receptors,
    existingStations,
    optimizationResult,
    selectedStation,
    osmCandidates,
  ]);

  // Handle Map Clicks (inspect cell, select recommended station, or place source)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !interactive) return;

    const handleClick = (e: maplibregl.MapMouseEvent) => {
      const { lng, lat } = e.lngLat;

      // 1. Check if clicked near a recommended monitoring station
      if (optimizationResult && showRecommendedStations) {
        for (const st of optimizationResult.recommendations) {
          const p1 = map.project([st.lng, st.lat]);
          const p2 = map.project([lng, lat]);
          if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < 16) {
            setSelectedStation(st);
            return;
          }
        }
      }

      // 2. Check if clicked near an OSM candidate emitter
      for (const cand of osmCandidates) {
        const p1 = map.project([cand.lng, cand.lat]);
        const p2 = map.project([lng, lat]);
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < 14 && onSelectOsmCandidate) {
          onSelectOsmCandidate(cand);
          return;
        }
      }

      // 3. Place new emission source if active
      if (placeSourceMode !== 'none') {
        addGeoSource(lat, lng, 150000, `User ${placeSourceMode.toUpperCase()} Source`, {
          kind: placeSourceMode,
          dataOrigin: 'user',
        });
        onPlaceComplete?.();
        return;
      }

      // 4. Inspect grid concentration cell
      const gc = latLngToGridCoords(lat, lng, state.params.grid);
      if (gc.inside) {
        const col = Math.max(0, Math.min(state.params.grid.nx - 1, Math.round(gc.x)));
        const row = Math.max(0, Math.min(state.params.grid.ny - 1, Math.round(gc.y)));
        setSelectedPoint({ col, row });
      }
    };

    const handleMove = (e: maplibregl.MapMouseEvent) => {
      const { lng, lat } = e.lngLat;
      const gc = latLngToGridCoords(lat, lng, state.params.grid);
      let conc: number | undefined;
      if (gc.inside) {
        const col = Math.max(0, Math.min(state.params.grid.nx - 1, Math.round(gc.x)));
        const row = Math.max(0, Math.min(state.params.grid.ny - 1, Math.round(gc.y)));
        conc = state.C[idx(col, row, state.params.grid.nx)];
      }
      setHoverInfo({ lat, lng, conc });
    };

    map.on('click', handleClick);
    map.on('mousemove', handleMove);
    return () => {
      map.off('click', handleClick);
      map.off('mousemove', handleMove);
    };
  }, [
    mapReady,
    interactive,
    state.params.grid,
    state.C,
    placeSourceMode,
    optimizationResult,
    showRecommendedStations,
    osmCandidates,
  ]);

  const maxDisp =
    fixedMaxScale ?? Math.max(10, ...state.history.slice(-1).map((h) => h.maxConc));

  return (
    <div className={`relative w-full ${heightClass} bg-[#E9F1FA] rounded-lg border border-[#DCEBFA] overflow-hidden`}>
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />
      {mapError && <div role="status" className="absolute top-20 left-3 right-12 bg-white/95 border border-[#C9DAEB] rounded p-2 text-xs text-[#8A610B] pointer-events-none">Some map tiles are unavailable. Check your internet connection or switch basemap. Model overlays remain available.</div>}
      {!mapReady && <div role="status" className="absolute inset-0 flex items-center justify-center pointer-events-none text-sm text-[#516984]">Loading geographic map…</div>}
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 pointer-events-none w-full h-full"
      />

      {/* Coordinate & Concentration HUD */}
      {hoverInfo && (
        <div className="absolute top-12 left-3 bg-[#FFFFFF]/90 border border-[#C9DAEB] rounded px-3 py-1.5 text-[11px] font-mono text-[#17324D] pointer-events-none flex items-center gap-3">
          <span className="flex items-center gap-1 text-[#00658C]">
            <Crosshair className="w-3.5 h-3.5" />
            {hoverInfo.lat.toFixed(5)}, {hoverInfo.lng.toFixed(5)}
          </span>
          {hoverInfo.conc !== undefined && (
            <span className="text-[#8A610B] font-semibold">
              C = {hoverInfo.conc.toFixed(2)} µg/m²
            </span>
          )}
        </div>
      )}

      {/* Mode Badge */}
      <div className="absolute top-3 left-3 bg-[#FFFFFF]/90 border border-[#C9DAEB] rounded px-3 py-1 text-[10px] font-mono text-[#516984] pointer-events-none flex items-center gap-2">
        <Compass className="w-3 h-3 text-[#00658C]" />
        <span>
          UTM Zone {state.params.grid.origin?.utmZone ?? 44}
          {state.params.grid.origin?.hemisphere ?? 'N'} · Δx={state.params.grid.dx.toFixed(1)}m · t={state.t.toFixed(1)}s
        </span>
      </div>

      {/* Concentration Color Scale Legend */}
      {showHeatmap && <div className="absolute bottom-10 right-3 bg-[#FFFFFF]/92 border border-[#C9DAEB] rounded p-2.5 text-[10px] text-[#17324D] pointer-events-none w-48">
        <div className="flex justify-between font-mono mb-1">
          <span className="text-[#516984]">MODELLED CONC.</span>
          <span className="text-[#00658C]">µg/m²</span>
        </div>
        <div
          className="h-2.5 w-full rounded"
          style={{
            background:
              'linear-gradient(to right, #163B70 0%, #1677A7 20%, #29B9B7 40%, #F2DF54 60%, #F59E35 80%, #D93434 100%)',
          }}
        />
        <div className="flex justify-between font-mono text-[9px] text-[#516984] mt-1">
          <span>0</span>
          <span>{(maxDisp * 0.5).toFixed(0)}</span>
          <span>{maxDisp.toFixed(0)}</span>
        </div>
        {show3dSurface && (
          <div className="mt-1.5 pt-1 border-t border-[#C9DAEB] text-[9px] text-[#8A610B]">
            3D height = concentration magnitude, not plume altitude.
          </div>
        )}
      </div>}

      {/* Map Legend Key */}
      <div className="absolute bottom-20 left-3 hidden lg:flex bg-[#FFFFFF]/90 border border-[#C9DAEB] rounded px-2.5 py-1.5 text-[10px] text-[#17324D] pointer-events-none flex-wrap gap-3">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-white border border-[#B42332] inline-block" /> Source
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00ABE4] border border-white inline-block" /> Proposed Stn
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 bg-[#8A610B] inline-block" /> Receptor
        </span>
        <span className="flex items-center gap-1">
          <span className="text-[#516984]">▲</span> Existing Stn
        </span>
      </div>
    </div>
  );
};

