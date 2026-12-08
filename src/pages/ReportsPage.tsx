// BreezeLab 2.0 – Scientific Reports & GIS Exports

import React from 'react';
import { useSimulation } from '../state/simulationStore';
import {
  downloadSimulationCSV,
  generateConcentrationGeoJSON,
  generateStationsKML,
  triggerFileDownload,
} from '../simulation/exportUtils';
import { analyzeHotspots } from '../analysis/hotspotReceptor';
import { Printer, FileSpreadsheet, Globe, FileJson, MapPin } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';

export const ReportsPage: React.FC = () => {
  const { state, optimizationResult } = useSimulation();
  const hotspots = analyzeHotspots(state.C, state.params, state.history, 50);

  const handleExportGeoJSON = () => {
    const content = generateConcentrationGeoJSON(state, optimizationResult?.recommendations ?? []);
    triggerFileDownload(content, `breezelab_t${state.t.toFixed(0)}s.geojson`, 'application/geo+json');
  };

  const handleExportJSON = () => {
    const payload = {
      project: 'BreezeLab 2.0',
      exportedAt: new Date().toISOString(),
      params: state.params,
      massBalance: state.massBalance,
      hotspots,
      recommendedStations: optimizationResult?.recommendations ?? [],
      history: state.history,
    };
    triggerFileDownload(JSON.stringify(payload, null, 2), `breezelab_report_t${state.t.toFixed(0)}s.json`, 'application/json');
  };

  const handleExportKML = () => {
    const content = generateStationsKML(
      optimizationResult?.recommendations ?? [],
      state.params.grid.bounds?.label || 'BreezeLab'
    );
    triggerFileDownload(content, 'breezelab_stations.kml', 'application/vnd.google-earth.kml+xml');
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7]">Scientific Reports & Multi-Format Exports</h1>
          <p className="text-xs text-[#8292A6]">
            Export live simulation matrices, GeoJSON/KML GIS layers, and printable scientific reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadSimulationCSV(state)}
            className="px-3 py-1.5 bg-[#182536] border border-[#25364C] hover:border-[#35C8CF] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#17B897]" /> CSV
          </button>
          <button
            onClick={handleExportGeoJSON}
            className="px-3 py-1.5 bg-[#182536] border border-[#25364C] hover:border-[#35C8CF] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-[#35C8CF]" /> GeoJSON
          </button>
          <button
            onClick={handleExportKML}
            className="px-3 py-1.5 bg-[#182536] border border-[#25364C] hover:border-[#35C8CF] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-[#F59E35]" /> KML
          </button>
          <button
            onClick={handleExportJSON}
            className="px-3 py-1.5 bg-[#182536] border border-[#25364C] hover:border-[#35C8CF] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-[#F2DF54]" /> JSON
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-1.5 bg-[#17B897] text-[#0B1220] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Printable Report Summary */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-4 text-xs">
        <div className="border-b border-[#25364C] pb-3 flex justify-between items-start">
          <div>
            <h2 className="text-base font-bold text-[#EAF1F7]">
              BreezeLab 2.0 Dispersion & Monitoring Report
            </h2>
            <p className="text-[#8292A6]">
              Domain: {state.params.grid.bounds?.label ?? 'Custom'} ({state.params.grid.bounds?.centerLat.toFixed(4)},{' '}
              {state.params.grid.bounds?.centerLng.toFixed(4)}) · Generated {new Date().toLocaleString()}
            </p>
          </div>
          <span className="font-mono text-[#35C8CF]">t = {state.t.toFixed(1)} s</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
            <div className="text-[#8292A6]">Peak Concentration</div>
            <div className="font-mono text-base font-bold text-[#F59E35]">{hotspots.maxConcUgM2.toFixed(2)} µg/m²</div>
          </div>
          <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
            <div className="text-[#8292A6]">Domain Mass</div>
            <div className="font-mono text-base font-bold text-[#17B897]">
              {((state.massBalance?.domainMassUg ?? 0) / 1e6).toFixed(3)} g
            </div>
          </div>
          <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
            <div className="text-[#8292A6]">Wind Speed / Dir</div>
            <div className="font-mono text-base font-bold">
              {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
            </div>
          </div>
          <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
            <div className="text-[#8292A6]">Recommended Stations</div>
            <div className="font-mono text-base font-bold text-[#35C8CF]">
              {optimizationResult?.recommendations.length ?? 0}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="h-60 bg-[#182536] p-3 rounded border border-[#25364C]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#25364C" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#8292A6' }} />
                <YAxis tick={{ fontSize: 10, fill: '#8292A6' }} />
                <Tooltip contentStyle={{ backgroundColor: '#111C2C', borderColor: '#35C8CF', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="maxConc" name="Peak (µg/m²)" stroke="#F59E35" dot={false} />
                <Line type="monotone" dataKey="avgConc" name="Avg (µg/m²)" stroke="#17B897" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="h-60 bg-[#182536] p-3 rounded border border-[#25364C]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#25364C" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#8292A6' }} />
                <YAxis tick={{ fontSize: 10, fill: '#8292A6' }} />
                <Tooltip contentStyle={{ backgroundColor: '#111C2C', borderColor: '#35C8CF', fontSize: '11px' }} />
                <Line type="monotone" dataKey="totalMass" name="Integrated Mass (µg)" stroke="#35C8CF" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
