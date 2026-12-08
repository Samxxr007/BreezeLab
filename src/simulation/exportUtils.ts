// BreezeLab 2.0 – Multi-Format Scientific & GIS Export Utilities
// Supports CSV, GeoJSON, JSON, KML, and PNG map snapshot exports.

import type { RecommendedStation, SimulationState } from '../simulation/simulationTypes';
import { idx } from '../simulation/grid';
import { gridCoordsToLatLng } from '../geospatial/projection';

export function generateSimulationCSV(state: SimulationState): string {
  const { params, C, t } = state;
  const { nx, ny, dx, dy } = params.grid;

  const lines: string[] = [
    '# BreezeLab 2.0 Geospatial Dispersion Numerical Export',
    `# Export Timestamp,${new Date().toISOString()}`,
    `# Domain Center,${params.grid.bounds?.centerLat ?? 0},${params.grid.bounds?.centerLng ?? 0}`,
    `# Simulation Time (s),${t.toFixed(2)}`,
    `# Wind Speed (m/s),${params.wind.speed.toFixed(3)}`,
    `# Wind Direction (deg),${params.wind.directionDeg.toFixed(1)}`,
    `# Horizontal Wind ux (m/s),${params.wind.ux.toFixed(3)}`,
    `# Vertical Wind uy (m/s),${params.wind.uy.toFixed(3)}`,
    `# Diffusion Coefficient D (m2/s),${params.diffusion}`,
    `# Grid Dimensions,${nx}x${ny}`,
    `# Cell Spacing dx dy (m),${dx},${dy}`,
    `# Cell Area dA (m2),${(dx * dy).toFixed(2)}`,
    `# Active Sources Count,${params.sources.length}`,
    '# Active Sources Configuration:' +
      params.sources.map((s) => ` [${s.label}: pos=(${s.x.toFixed(1)},${s.y.toFixed(1)}) rate=${s.rate}ug/s]`).join(';'),
    'col,row,x_coord_m,y_coord_m,lat,lng,concentration_ug_per_m2',
  ];

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const val = C[idx(c, r, nx)];
      const ll = gridCoordsToLatLng(c, r, params.grid);
      lines.push(
        `${c},${r},${(c * dx).toFixed(2)},${(r * dy).toFixed(2)},${ll.lat.toFixed(6)},${ll.lng.toFixed(6)},${val.toFixed(5)}`
      );
    }
  }

  return lines.join('\n');
}

export function generateConcentrationGeoJSON(
  state: SimulationState,
  stations: RecommendedStation[] = []
): string {
  const { nx, ny } = state.params.grid;
  const features: Array<{
    type: 'Feature';
    properties: Record<string, unknown>;
    geometry: { type: 'Point'; coordinates: [number, number] };
  }> = [];

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const val = state.C[idx(c, r, nx)];
      if (val <= 1e-4) continue;
      const ll = gridCoordsToLatLng(c, r, state.params.grid);
      features.push({
        type: 'Feature',
        properties: {
          type: 'concentration_cell',
          col: c,
          row: r,
          concentration_ug_m2: Number(val.toFixed(4)),
          time_s: state.t,
        },
        geometry: {
          type: 'Point',
          coordinates: [ll.lng, ll.lat],
        },
      });
    }
  }

  for (const st of stations) {
    features.push({
      type: 'Feature',
      properties: {
        type: 'recommended_monitoring_station',
        id: st.id,
        category: st.category,
        suitability_score: st.suitabilityScore,
        reason: st.reason,
        predicted_conc_ug_m2: st.predictedConcUgM2,
        note: 'Model-based candidate location requiring field verification',
      },
      geometry: {
        type: 'Point',
        coordinates: [st.lng, st.lat],
      },
    });
  }

  return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
}

export function generateStationsKML(stations: RecommendedStation[], domainLabel = 'BreezeLab'): string {
  const placemarks = stations
    .map(
      (s) => `    <Placemark>
      <name>${s.id} (${s.category})</name>
      <description>Score: ${s.suitabilityScore}/100 | Predicted: ${s.predictedConcUgM2.toFixed(2)} ug/m2 | ${s.reason}</description>
      <Point>
        <coordinates>${s.lng.toFixed(6)},${s.lat.toFixed(6)},0</coordinates>
      </Point>
    </Placemark>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${domainLabel} Recommended Monitoring Stations</name>
${placemarks}
  </Document>
</kml>`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSimulationCSV(state: SimulationState): void {
  triggerFileDownload(
    generateSimulationCSV(state),
    `breezelab_export_t${state.t.toFixed(0)}s.csv`,
    'text/csv;charset=utf-8;'
  );
}
