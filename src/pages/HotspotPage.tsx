// BreezeLab 2.0 – Pollution Hotspot & Sensitive Receptor Intelligence

import React, { useState } from 'react';
import { GeospatialMap } from '../components/map/GeospatialMap';
import { Link } from 'react-router-dom';
import { useSimulation } from '../state/simulationStore';
import { analyzeHotspots, evaluateReceptors } from '../analysis/hotspotReceptor';
import { Flame, ShieldAlert, MapPin } from 'lucide-react';

export const HotspotPage: React.FC = () => {
  const { state, receptors } = useSimulation();
  const [threshold, setThreshold] = useState(50);

  const summary = analyzeHotspots(state.C, state.params, state.history, threshold);
  const evaluatedReceptors = evaluateReceptors(state.C, state.params.grid, receptors);

  return (
    <div className="space-y-4 w-full min-w-0">
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#17324D] flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#A45217]" /> Pollution Hotspot & Receptor Intelligence
          </h1>
          <p className="text-sm text-[#516984]">
            Identifies modelled concentration peaks, plume spread, threshold exceedance area, and nearby sensitive receptors.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-[#516984]">Exceedance Threshold (µg/m²):</span>
          <input
            type="number"
            min="1"
            value={threshold}
            onChange={(e) => setThreshold(Math.max(1, parseFloat(e.target.value) || 1))}
            className="w-24 bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 font-mono"
          />
        </div>
      </div>

      {/* Hotspot KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#516984]">Peak Modelled Conc.</div>
          <div className="text-xl font-mono font-bold text-[#B42332] mt-1">
            {summary.maxConcUgM2.toFixed(2)} <span className="text-[11px]">µg/m²</span>
          </div>
          <div className="text-[11px] text-[#516984] mt-0.5">
            At {summary.peakLat.toFixed(4)}, {summary.peakLng.toFixed(4)}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#516984]">Time of Peak</div>
          <div className="text-xl font-mono font-bold text-[#17324D] mt-1">{summary.timeOfPeakS.toFixed(1)} s</div>
          <div className="text-[11px] text-[#516984] mt-0.5">
            Travel bearing: {summary.plumeTravelBearingDeg.toFixed(0)}°
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#516984]">Plume Spread Radius</div>
          <div className="text-xl font-mono font-bold text-[#00658C] mt-1">
            {summary.plumeSpreadRadiusM.toFixed(0)} m
          </div>
          <div className="text-[11px] text-[#516984] mt-0.5">Mass-weighted std dev</div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#516984]">Exceedance Area</div>
          <div className="text-xl font-mono font-bold text-[#8A610B] mt-1">
            {(summary.exceedanceAreaM2 / 1e4).toFixed(2)} ha
          </div>
          <div className="text-[11px] text-[#516984] mt-0.5">
            {summary.exceedanceFractionPct.toFixed(1)}% of domain
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3 min-w-0">
          <h2 className="font-semibold">Current concentration map</h2>
          <GeospatialMap heightClass="h-[340px]" showParticles={false} showWindVectors={false}/>
        </div>
        <div className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3">
          <h2 className="font-semibold">Highest threshold exceedances</h2>
          <p className="text-xs text-[#516984]">Highest modelled cells at the selected time, ranked by concentration.</p>
          {summary.hotspotCells.length ? summary.hotspotCells.slice(0,6).map((cell,i)=><div key={`${cell.col}-${cell.row}`} className="flex justify-between gap-2 p-2 border-b border-[#C9DAEB] text-sm"><div><span className="font-medium">#{i+1} Cell ({cell.col}, {cell.row})</span><p className="text-xs text-[#516984]">{cell.lat.toFixed(5)}, {cell.lng.toFixed(5)}</p></div><span className="font-mono font-semibold text-[#A45217]">{cell.conc.toFixed(2)} µg/m²</span></div>) : <div className="bg-[#F1F7FD] rounded p-4 text-sm text-[#516984]">No cells exceed the configured threshold. <Link className="text-[#00658C] underline" to="/simulation">Run a simulation</Link> or adjust the threshold above.</div>}
        </div>
      </section>
      {/* Sensitive Receptors Table */}
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#17324D] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#00658C]" /> Sensitive Receptors Inspector
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#C9DAEB] text-[#516984]">
              <tr>
                <th className="py-2">Receptor Name</th>
                <th className="py-2">Category</th>
                <th className="py-2">Coordinates</th>
                <th className="py-2">Current Modelled (µg/m²)</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C9DAEB]">
              {evaluatedReceptors.length === 0 && <tr><td colSpan={5} className="py-5 text-[#516984]">No receptors loaded. Discover nearby geographic features in the Simulation Lab.</td></tr>}
              {evaluatedReceptors.map((rec) => {
                const conc = rec.currentConc ?? 0;
                const exceeds = conc >= threshold;
                return (
                  <tr key={rec.id} className="hover:bg-[#F1F7FD]/50">
                    <td className="py-2.5 font-medium text-[#17324D]">{rec.name}</td>
                    <td className="py-2.5 uppercase text-[11px] text-[#00658C]">{rec.category}</td>
                    <td className="py-2.5 font-mono text-[11px] text-[#516984]">
                      {rec.lat.toFixed(4)}, {rec.lng.toFixed(4)}
                    </td>
                    <td className="py-2.5 font-mono font-bold text-[#17324D]">{conc.toFixed(2)}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          exceeds
                            ? 'bg-[#B42332]/20 text-[#B42332]'
                            : 'bg-[#00ABE4]/20 text-[#00658C]'
                        }`}
                      >
                        {exceeds ? 'Above Model Threshold' : 'Below Threshold'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="p-2.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-[11px] text-[#516984] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#8A610B] shrink-0" />
          <span>
            Disclaimer: Modelled receptor concentrations are exploratory mathematical estimates and do not constitute measured human exposure or health-risk predictions.
          </span>
        </div>
      </div>
    </div>
  );
};

