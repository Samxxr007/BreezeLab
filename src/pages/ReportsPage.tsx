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
    <div className="space-y-4 w-full min-w-0">
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl font-semibold text-[#182B35]">Scientific Reports & Multi-Format Exports</h1>
          <p className="text-sm text-[#526570]">
            Export live simulation matrices, GeoJSON/KML GIS layers, and printable scientific reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadSimulationCSV(state)}
            className="px-3 py-1.5 bg-[#F0F4F5] border border-[#D4DDE1] hover:border-[#235E86] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#276B58]" /> CSV
          </button>
          <button
            onClick={handleExportGeoJSON}
            className="px-3 py-1.5 bg-[#F0F4F5] border border-[#D4DDE1] hover:border-[#235E86] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-[#235E86]" /> GeoJSON
          </button>
          <button
            onClick={handleExportKML}
            className="px-3 py-1.5 bg-[#F0F4F5] border border-[#D4DDE1] hover:border-[#235E86] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-[#A45217]" /> KML
          </button>
          <button
            onClick={handleExportJSON}
            className="px-3 py-1.5 bg-[#F0F4F5] border border-[#D4DDE1] hover:border-[#235E86] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-[#8A610B]" /> JSON
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-1.5 bg-[#276B58] text-[#FFFFFF] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Printable Report Summary */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-5 space-y-4 text-sm">
        <div className="border-b border-[#D4DDE1] pb-3 flex justify-between items-start">
          <div>
            <h2 className="text-base font-bold text-[#182B35]">
              BreezeLab 2.0 Dispersion & Monitoring Report
            </h2>
            <p className="text-[#526570]">
              Domain: {state.params.grid.bounds?.label ?? 'Custom'} ({state.params.grid.bounds?.centerLat.toFixed(4)},{' '}
              {state.params.grid.bounds?.centerLng.toFixed(4)}) · Generated {new Date().toLocaleString()}
            </p>
          </div>
          <span className="font-mono text-[#235E86]">t = {state.t.toFixed(1)} s</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1]">
            <div className="text-[#526570]">Peak Concentration</div>
            <div className="font-mono text-base font-bold text-[#A45217]">{hotspots.maxConcUgM2.toFixed(2)} µg/m²</div>
          </div>
          <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1]">
            <div className="text-[#526570]">Domain Mass</div>
            <div className="font-mono text-base font-bold text-[#276B58]">
              {((state.massBalance?.domainMassUg ?? 0) / 1e6).toFixed(3)} g
            </div>
          </div>
          <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1]">
            <div className="text-[#526570]">Wind Speed / Dir</div>
            <div className="font-mono text-base font-bold">
              {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
            </div>
          </div>
          <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1]">
            <div className="text-[#526570]">Recommended Stations</div>
            <div className="font-mono text-base font-bold text-[#235E86]">
              {optimizationResult?.recommendations.length ?? 0}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="h-60 bg-[#F0F4F5] p-3 rounded border border-[#D4DDE1]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D4DDE1" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#526570' }} />
                <YAxis tick={{ fontSize: 10, fill: '#526570' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D4DDE1', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="maxConc" name="Peak (µg/m²)" stroke="#A45217" dot={false} />
                <Line type="monotone" dataKey="avgConc" name="Avg (µg/m²)" stroke="#276B58" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="h-60 bg-[#F0F4F5] p-3 rounded border border-[#D4DDE1]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D4DDE1" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#526570' }} />
                <YAxis tick={{ fontSize: 10, fill: '#526570' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D4DDE1', fontSize: '11px' }} />
                <Line type="monotone" dataKey="totalMass" name="Integrated Mass (µg)" stroke="#235E86" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

