// BreezeLab 2.0 – Emission Source Inventory (Point, Line, Area)

import React, { useState } from 'react';
import { GeospatialMap } from '../components/map/GeospatialMap';
import { useSimulation } from '../state/simulationStore';
import type { PollutantType, SourceKind } from '../simulation/simulationTypes';
import { triggerFileDownload } from '../simulation/exportUtils';
import { Factory, Plus, Trash2, Upload, Download, Power } from 'lucide-react';

export const SourcesPage: React.FC = () => {
  const { state, addGeoSource, updateSource, removeSource } = useSimulation();
  const bounds = state.params.grid.bounds;

  const [label, setLabel] = useState('New Industrial Stack');
  const [kind, setKind] = useState<SourceKind>('point');
  const [pollutant, setPollutant] = useState<PollutantType>('PM2.5');
  const [lat, setLat] = useState(bounds?.centerLat ?? 13.165);
  const [lng, setLng] = useState(bounds?.centerLng ?? 80.265);
  const [rate, setRate] = useState(150000);
  const [stackHeightM, setStackHeightM] = useState(30);
  const [trafficVol, setTrafficVol] = useState(2500);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const computedRate = kind === 'line' ? Math.round(trafficVol * 55) : rate;
    const lineCoords =
      kind === 'line'
        ? [
            { lat: lat - 0.004, lng: lng - 0.003 },
            { lat: lat + 0.004, lng: lng + 0.003 },
          ]
        : undefined;
    const polygonCoords =
      kind === 'area'
        ? [
            { lat: lat - 0.002, lng: lng - 0.002 },
            { lat: lat - 0.002, lng: lng + 0.002 },
            { lat: lat + 0.002, lng: lng + 0.002 },
            { lat: lat + 0.002, lng: lng - 0.002 },
          ]
        : undefined;

    addGeoSource(lat, lng, computedRate, label, {
      kind,
      pollutant,
      stackHeightM: kind === 'point' ? stackHeightM : undefined,
      trafficVolumePerHr: kind === 'line' ? trafficVol : undefined,
      lineCoords,
      polygonCoords,
      dataOrigin: 'user',
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    try {
      const parsed = JSON.parse(txt);
      if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
        for (const f of parsed.features) {
          if (f.geometry?.type === 'Point') {
            const [fLng, fLat] = f.geometry.coordinates;
            addGeoSource(
              fLat,
              fLng,
              Number(f.properties?.rate ?? 100000),
              String(f.properties?.name ?? 'Imported Source'),
              { kind: 'point', dataOrigin: 'user' }
            );
          }
        }
      }
    } catch {
      alert('Invalid GeoJSON source file.');
    }
  };

  const handleExportGeoJSON = () => {
    const fc = {
      type: 'FeatureCollection',
      features: state.params.sources.map((s) => ({
        type: 'Feature',
        properties: {
          id: s.id,
          name: s.label,
          kind: s.kind ?? 'point',
          pollutant: s.pollutant ?? 'PM2.5',
          rate_ug_s: s.rate,
          data_origin: s.dataOrigin ?? 'assumed',
        },
        geometry: {
          type: 'Point',
          coordinates: [s.lng ?? bounds?.centerLng ?? 0, s.lat ?? bounds?.centerLat ?? 0],
        },
      })),
    };
    triggerFileDownload(JSON.stringify(fc, null, 2), 'breezelab_sources.geojson', 'application/geo+json');
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#17324D] flex items-center gap-2">
            <Factory className="w-5 h-5 text-[#A45217]" /> Emission Source Inventory
          </h1>
          <p className="text-sm text-[#516984]">
            Configure Point (chimneys), Line (highways), and Area (industrial zones) emitters. Rates are user-configured or hypothetical assumptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm cursor-pointer flex items-center gap-1.5 text-[#17324D]">
            <Upload className="w-3.5 h-3.5 text-[#00658C]" /> Import GeoJSON
            <input type="file" accept=".geojson,.json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            onClick={handleExportGeoJSON}
            className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm flex items-center gap-1.5 text-[#17324D]"
          >
            <Download className="w-3.5 h-3.5 text-[#00658C]" /> Export GeoJSON
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3 min-w-0"><h2 className="font-semibold">Source locations</h2><GeospatialMap heightClass="h-[290px]" showHeatmap={false} showParticles={false} showWindVectors={false} showExistingStations={false} showRecommendedStations={false} showReceptors={false}/></div>
        <div className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3">
          <h2 className="font-semibold">Configured emission rates</h2>
          <p className="text-xs text-[#516984]">Active source rates, including assumptions; not measured emissions.</p>
          {state.params.sources.filter(s=>s.enabled!==false).length === 0 && <p className="text-sm text-[#516984]">No active sources.</p>}
          {state.params.sources.filter(s=>s.enabled!==false).map(s=><div key={s.id} className="space-y-1"><div className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{s.label}</span><span className="font-mono shrink-0">{s.rate.toLocaleString()} µg/s</span></div><div className="h-2 rounded bg-[#E9F1FA]"><div className="h-full rounded bg-[#00ABE4]" style={{width:`${100*Math.max(0,s.rate)/Math.max(1,...state.params.sources.filter(s=>s.enabled!==false).map(s=>s.rate))}%`}}/></div></div>)}
        </div>
      </section>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Add Source Form */}
        <form
          onSubmit={handleAdd}
          className="xl:col-span-4 bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3 text-sm"
        >
          <h2 className="text-sm font-semibold text-[#17324D]">Add New Emission Source</h2>
          <div>
            <label className="text-[#516984] block mb-1">Source Name</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2.5 py-1.5 text-[#17324D]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[#516984] block mb-1">Source Geometry</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as SourceKind)}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5"
              >
                <option value="point">Point (Stack)</option>
                <option value="line">Line (Highway)</option>
                <option value="area">Area (Zone)</option>
              </select>
            </div>
            <div>
              <label className="text-[#516984] block mb-1">Pollutant</label>
              <select
                value={pollutant}
                onChange={(e) => setPollutant(e.target.value as PollutantType)}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5"
              >
                <option value="PM2.5">PM2.5</option>
                <option value="PM10">PM10</option>
                <option value="NO2">NO₂</option>
                <option value="SO2">SO₂</option>
                <option value="CO">CO</option>
                <option value="TRACER">Passive Tracer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[#516984] block mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value))}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="text-[#516984] block mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value))}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 font-mono"
              />
            </div>
          </div>

          {kind === 'line' ? (
            <div>
              <label className="text-[#516984] block mb-1">
                Traffic Volume (vehicles/hr) → Est. {Math.round(trafficVol * 55).toLocaleString()} µg/s
              </label>
              <input
                type="number"
                value={trafficVol}
                onChange={(e) => setTrafficVol(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 font-mono"
              />
              <p className="text-[11px] text-[#516984] mt-1">
                Estimated via assumed composite fleet factor (55 µg/s per veh/hr).
              </p>
            </div>
          ) : (
            <div>
              <label className="text-[#516984] block mb-1">Emission Rate (µg/s)</label>
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 font-mono"
              />
            </div>
          )}

          {kind === 'point' && (
            <div>
              <label className="text-[#516984] block mb-1">
                Stack Height (m) <span className="text-[11px]">(used in Gaussian Plume mode)</span>
              </label>
              <input
                type="number"
                value={stackHeightM}
                onChange={(e) => setStackHeightM(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 font-mono"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2 bg-[#00ABE4] text-[#102F49] font-semibold rounded flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Source to Domain
          </button>
        </form>

        {/* Source Table */}
        <div className="xl:col-span-8 bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4">
          <h2 className="text-sm font-semibold text-[#17324D] mb-3">
            Configured Sources ({state.params.sources.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#C9DAEB] text-[#516984]">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Pollutant</th>
                  <th className="py-2 pr-3">Rate (µg/s)</th>
                  <th className="py-2 pr-3">Origin</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C9DAEB]">
                {state.params.sources.length === 0 && <tr><td colSpan={6} className="py-5 text-[#516984]">No sources configured. Add an emission source using the form.</td></tr>}
                {state.params.sources.map((src) => (
                  <tr key={src.id} className="hover:bg-[#F1F7FD]/60">
                    <td className="py-2.5 pr-3 font-medium text-[#17324D]">{src.label}</td>
                    <td className="py-2.5 pr-3 uppercase font-mono text-[#00658C]">{src.kind ?? 'point'}</td>
                    <td className="py-2.5 pr-3">{src.pollutant ?? 'PM2.5'}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      <input
                        type="number"
                        value={src.rate}
                        min="0"
                        onChange={(e) => updateSource(src.id, { rate: Math.max(0, parseFloat(e.target.value) || 0) })}
                        className="w-24 bg-[#F1F7FD] border border-[#C9DAEB] rounded px-1.5 py-0.5"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-1.5 py-0.5 rounded bg-[#F1F7FD] text-[11px] text-[#516984]">
                        {src.dataOrigin ?? 'assumed'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        onClick={() => updateSource(src.id, { enabled: src.enabled === false })}
                        className={src.enabled === false ? 'text-[#516984]' : 'text-[#00658C]'}
                        title={src.enabled === false ? "Enable source" : "Disable source"}
                        aria-label={src.enabled === false ? "Enable source" : "Disable source"}
                      >
                        <Power className="w-3.5 h-3.5 inline" />
                      </button>
                      <button onClick={() => removeSource(src.id)} title="Remove source" aria-label="Remove source" className="text-[#B42332]">
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

