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
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl font-semibold text-[#17324D]">Scientific Reports & Multi-Format Exports</h1>
          <p className="text-sm text-[#516984]">
            Export live simulation matrices, GeoJSON/KML GIS layers, and printable scientific reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadSimulationCSV(state)}
            className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] hover:border-[#00658C] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#00658C]" /> CSV
          </button>
          <button
            onClick={handleExportGeoJSON}
            className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] hover:border-[#00658C] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-[#00658C]" /> GeoJSON
          </button>
          <button
            onClick={handleExportKML}
            className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] hover:border-[#00658C] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-[#A45217]" /> KML
          </button>
          <button
            onClick={handleExportJSON}
            className="px-3 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] hover:border-[#00658C] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-[#8A610B]" /> JSON
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-1.5 bg-[#00ABE4] text-[#102F49] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {state.massBalance && <section className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3"><h2 className="font-semibold">Simulation mass balance</h2><div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{[['Initial mass',state.massBalance.initialMassUg],['Injected',state.massBalance.cumulativeInjectedUg],['In domain',state.massBalance.domainMassUg],['Boundary outflow',state.massBalance.boundaryOutflowUg],['Removal',state.massBalance.decayedMassUg],['Residual',state.massBalance.residualUg]].map(([label,value])=><div key={String(label)} className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB]"><p className="text-xs text-[#516984]">{label}</p><p className="font-mono font-semibold">{Number(value).toExponential(2)} µg</p></div>)}</div><p className="text-xs text-[#516984]">Numerical mass accounting for the active model; residual indicates mass-balance discrepancy.</p></section>}
      {optimizationResult && <section className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3"><h2 className="font-semibold">Recommended monitoring locations</h2>{optimizationResult.recommendations.length ? <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr className="text-[#516984] border-b border-[#C9DAEB]"><th className="p-2">Station</th><th className="p-2">Coordinates</th><th className="p-2">Score</th><th className="p-2">Reason</th></tr></thead><tbody>{optimizationResult.recommendations.map(st=><tr key={st.id} className="border-b border-[#C9DAEB]"><td className="p-2 font-medium">{st.id}</td><td className="p-2 font-mono whitespace-nowrap">{st.lat.toFixed(5)}, {st.lng.toFixed(5)}</td><td className="p-2">{st.suitabilityScore}/100</td><td className="p-2">{st.reason}</td></tr>)}</tbody></table></div>:<p className="text-sm text-[#516984]">No candidate stations meet the current constraints.</p>}<p className="text-xs text-[#516984]">Model-based candidates requiring field verification.</p></section>}
      {/* Printable Report Summary */}
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-5 space-y-4 text-sm">
        <div className="border-b border-[#C9DAEB] pb-3 flex justify-between items-start">
          <div>
            <h2 className="text-base font-bold text-[#17324D]">
              BreezeLab 2.0 Dispersion & Monitoring Report
            </h2>
            <p className="text-[#516984]">
              Domain: {state.params.grid.bounds?.label ?? 'Custom'} ({state.params.grid.bounds?.centerLat.toFixed(4)},{' '}
              {state.params.grid.bounds?.centerLng.toFixed(4)}) · Generated {new Date().toLocaleString()}
            </p>
          </div>
          <span className="font-mono text-[#00658C]">t = {state.t.toFixed(1)} s</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB]">
            <div className="text-[#516984]">Peak Concentration</div>
            <div className="font-mono text-base font-bold text-[#A45217]">{hotspots.maxConcUgM2.toFixed(2)} µg/m²</div>
          </div>
          <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB]">
            <div className="text-[#516984]">Domain Mass</div>
            <div className="font-mono text-base font-bold text-[#00658C]">
              {((state.massBalance?.domainMassUg ?? 0) / 1e6).toFixed(3)} g
            </div>
          </div>
          <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB]">
            <div className="text-[#516984]">Wind Speed / Dir</div>
            <div className="font-mono text-base font-bold">
              {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
            </div>
          </div>
          <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB]">
            <div className="text-[#516984]">Recommended Stations</div>
            <div className="font-mono text-base font-bold text-[#00658C]">
              {optimizationResult?.recommendations.length ?? 0}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="h-60 bg-[#F1F7FD] p-3 rounded border border-[#C9DAEB]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#C9DAEB" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#516984' }} />
                <YAxis tick={{ fontSize: 10, fill: '#516984' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#C9DAEB', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="maxConc" name="Peak (µg/m²)" stroke="#A45217" dot={false} />
                <Line type="monotone" dataKey="avgConc" name="Avg (µg/m²)" stroke="#0086B3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="h-60 bg-[#F1F7FD] p-3 rounded border border-[#C9DAEB]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#C9DAEB" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#516984' }} />
                <YAxis tick={{ fontSize: 10, fill: '#516984' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#C9DAEB', fontSize: '11px' }} />
                <Line type="monotone" dataKey="totalMass" name="Integrated Mass (µg)" stroke="#00658C" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

