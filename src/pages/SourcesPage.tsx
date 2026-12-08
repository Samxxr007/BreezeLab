// BreezeLab 2.0 – Emission Source Inventory (Point, Line, Area)

import React, { useState } from 'react';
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
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7] flex items-center gap-2">
            <Factory className="w-5 h-5 text-[#F59E35]" /> Emission Source Inventory
          </h1>
          <p className="text-xs text-[#8292A6]">
            Configure Point (chimneys), Line (highways), and Area (industrial zones) emitters. Rates are user-configured or hypothetical assumptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="px-3 py-1.5 bg-[#182536] border border-[#25364C] rounded text-xs cursor-pointer flex items-center gap-1.5 text-[#EAF1F7]">
            <Upload className="w-3.5 h-3.5 text-[#35C8CF]" /> Import GeoJSON
            <input type="file" accept=".geojson,.json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            onClick={handleExportGeoJSON}
            className="px-3 py-1.5 bg-[#182536] border border-[#25364C] rounded text-xs flex items-center gap-1.5 text-[#EAF1F7]"
          >
            <Download className="w-3.5 h-3.5 text-[#17B897]" /> Export GeoJSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Add Source Form */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-4 bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3 text-xs"
        >
          <h2 className="text-sm font-semibold text-[#EAF1F7]">Add New Emission Source</h2>
          <div>
            <label className="text-[#8292A6] block mb-1">Source Name</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full bg-[#182536] border border-[#25364C] rounded px-2.5 py-1.5 text-[#EAF1F7]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[#8292A6] block mb-1">Source Geometry</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as SourceKind)}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5"
              >
                <option value="point">Point (Stack)</option>
                <option value="line">Line (Highway)</option>
                <option value="area">Area (Zone)</option>
              </select>
            </div>
            <div>
              <label className="text-[#8292A6] block mb-1">Pollutant</label>
              <select
                value={pollutant}
                onChange={(e) => setPollutant(e.target.value as PollutantType)}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5"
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
              <label className="text-[#8292A6] block mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value))}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="text-[#8292A6] block mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value))}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 font-mono"
              />
            </div>
          </div>

          {kind === 'line' ? (
            <div>
              <label className="text-[#8292A6] block mb-1">
                Traffic Volume (vehicles/hr) → Est. {Math.round(trafficVol * 55).toLocaleString()} µg/s
              </label>
              <input
                type="number"
                value={trafficVol}
                onChange={(e) => setTrafficVol(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 font-mono"
              />
              <p className="text-[10px] text-[#8292A6] mt-1">
                Estimated via assumed composite fleet factor (55 µg/s per veh/hr).
              </p>
            </div>
          ) : (
            <div>
              <label className="text-[#8292A6] block mb-1">Emission Rate (µg/s)</label>
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 font-mono"
              />
            </div>
          )}

          {kind === 'point' && (
            <div>
              <label className="text-[#8292A6] block mb-1">
                Stack Height (m) <span className="text-[10px]">(used in Gaussian Plume mode)</span>
              </label>
              <input
                type="number"
                value={stackHeightM}
                onChange={(e) => setStackHeightM(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 font-mono"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2 bg-[#17B897] text-[#0B1220] font-semibold rounded flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Source to Domain
          </button>
        </form>

        {/* Source Table */}
        <div className="lg:col-span-8 bg-[#111C2C] border border-[#25364C] rounded-lg p-4">
          <h2 className="text-sm font-semibold text-[#EAF1F7] mb-3">
            Configured Sources ({state.params.sources.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#25364C] text-[#8292A6]">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Pollutant</th>
                  <th className="py-2 pr-3">Rate (µg/s)</th>
                  <th className="py-2 pr-3">Origin</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#25364C]">
                {state.params.sources.map((src) => (
                  <tr key={src.id} className="hover:bg-[#182536]/60">
                    <td className="py-2.5 pr-3 font-medium text-[#EAF1F7]">{src.label}</td>
                    <td className="py-2.5 pr-3 uppercase font-mono text-[#35C8CF]">{src.kind ?? 'point'}</td>
                    <td className="py-2.5 pr-3">{src.pollutant ?? 'PM2.5'}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      <input
                        type="number"
                        value={src.rate}
                        onChange={(e) => updateSource(src.id, { rate: parseFloat(e.target.value) || 0 })}
                        className="w-24 bg-[#182536] border border-[#25364C] rounded px-1.5 py-0.5"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-1.5 py-0.5 rounded bg-[#182536] text-[10px] text-[#8292A6]">
                        {src.dataOrigin ?? 'assumed'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        onClick={() => updateSource(src.id, { enabled: src.enabled === false })}
                        className={src.enabled === false ? 'text-[#8292A6]' : 'text-[#17B897]'}
                        title="Toggle Enabled"
                      >
                        <Power className="w-3.5 h-3.5 inline" />
                      </button>
                      <button onClick={() => removeSource(src.id)} className="text-[#D93434]">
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
