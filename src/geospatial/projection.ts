// BreezeLab 2.0 – Geospatial Coordinate Projection Engine (proj4)
//
// Converts geographic WGS84 (latitude, longitude) coordinates into a locally
// projected metric UTM coordinate system (metres) before any finite-difference
// or distance calculation is performed.

import proj4 from 'proj4';
import type { GeoBounds, GeoOrigin, GridConfig } from '../simulation/simulationTypes';

export function getUtmZone(lng: number): number {
  return Math.floor((lng + 180) / 6) + 1;
}

export function createGeoOrigin(centerLat: number, centerLng: number): GeoOrigin {
  const utmZone = getUtmZone(centerLng);
  const hemisphere: 'N' | 'S' = centerLat >= 0 ? 'N' : 'S';
  const southFlag = hemisphere === 'S' ? '+south ' : '';
  const projString = `+proj=utm +zone=${utmZone} ${southFlag}+datum=WGS84 +units=m +no_defs`;
  return {
    lat: centerLat,
    lng: centerLng,
    utmZone,
    hemisphere,
    projString,
  };
}

export function latLngToUtmMeters(lat: number, lng: number, origin: GeoOrigin): { x: number; y: number } {
  const [x, y] = proj4('EPSG:4326', origin.projString, [lng, lat]);
  return { x, y };
}

export function utmMetersToLatLng(x: number, y: number, origin: GeoOrigin): { lat: number; lng: number } {
  const [lng, lat] = proj4(origin.projString, 'EPSG:4326', [x, y]);
  return { lat, lng };
}

/**
 * Build a metric GridConfig centered at (centerLat, centerLng) with domain width/height in metres.
 */
export function buildGeoreferencedGrid(
  centerLat: number,
  centerLng: number,
  domainWidthM: number,
  domainHeightM: number,
  nx: number,
  ny: number,
  label?: string
): GridConfig {
  const origin = createGeoOrigin(centerLat, centerLng);
  const centerUtm = latLngToUtmMeters(centerLat, centerLng, origin);

  const halfW = domainWidthM / 2;
  const halfH = domainHeightM / 2;

  const sw = utmMetersToLatLng(centerUtm.x - halfW, centerUtm.y - halfH, origin);
  const ne = utmMetersToLatLng(centerUtm.x + halfW, centerUtm.y + halfH, origin);

  const bounds: GeoBounds = {
    south: sw.lat,
    west: sw.lng,
    north: ne.lat,
    east: ne.lng,
    centerLat,
    centerLng,
    label,
  };

  return {
    nx,
    ny,
    dx: domainWidthM / nx,
    dy: domainHeightM / ny,
    width: domainWidthM,
    height: domainHeightM,
    origin,
    bounds,
  };
}

/**
 * Convert geographic (lat, lng) into fractional grid coordinates (col, row).
 * col ∈ [0, nx], row ∈ [0, ny] (row 0 = south edge).
 */
export function latLngToGridCoords(
  lat: number,
  lng: number,
  grid: GridConfig
): { x: number; y: number; inside: boolean } {
  if (!grid.origin || !grid.bounds) {
    return { x: grid.nx / 2, y: grid.ny / 2, inside: false };
  }
  const centerUtm = latLngToUtmMeters(grid.bounds.centerLat, grid.bounds.centerLng, grid.origin);
  const ptUtm = latLngToUtmMeters(lat, lng, grid.origin);

  const localX = ptUtm.x - (centerUtm.x - grid.width / 2);
  const localY = ptUtm.y - (centerUtm.y - grid.height / 2);

  const col = localX / grid.dx - 0.5;
  const row = localY / grid.dy - 0.5;
  const inside = col >= 0 && col <= grid.nx - 1 && row >= 0 && row <= grid.ny - 1;
  return { x: col, y: row, inside };
}

/**
 * Convert grid coordinates (col, row) back into WGS84 (lat, lng).
 */
export function gridCoordsToLatLng(
  col: number,
  row: number,
  grid: GridConfig
): { lat: number; lng: number } {
  if (!grid.origin || !grid.bounds) {
    return { lat: 13.0827, lng: 80.2707 };
  }
  const centerUtm = latLngToUtmMeters(grid.bounds.centerLat, grid.bounds.centerLng, grid.origin);
  const localX = (col + 0.5) * grid.dx;
  const localY = (row + 0.5) * grid.dy;
  const utmX = centerUtm.x - grid.width / 2 + localX;
  const utmY = centerUtm.y - grid.height / 2 + localY;
  return utmMetersToLatLng(utmX, utmY, grid.origin);
}

/**
 * Fast Haversine distance in metres between two WGS84 points (avoids proj4 overhead in hot loops).
 */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
