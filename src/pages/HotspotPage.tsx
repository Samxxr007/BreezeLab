// BreezeLab 2.0 – Pollution Hotspot & Sensitive Receptor Intelligence

import React, { useState } from 'react';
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
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#182B35] flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#A45217]" /> Pollution Hotspot & Receptor Intelligence
          </h1>
          <p className="text-sm text-[#526570]">
            Identifies modelled concentration peaks, plume spread, threshold exceedance area, and nearby sensitive receptors.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-[#526570]">Exceedance Threshold (µg/m²):</span>
          <input
            type="number"
            min="1"
            value={threshold}
            onChange={(e) => setThreshold(Math.max(1, parseFloat(e.target.value) || 1))}
            className="w-24 bg-[#F0F4F5] border border-[#D4DDE1] rounded px-2 py-1 font-mono"
          />
        </div>
      </div>

      {/* Hotspot KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570]">Peak Modelled Conc.</div>
          <div className="text-xl font-mono font-bold text-[#B42332] mt-1">
            {summary.maxConcUgM2.toFixed(2)} <span className="text-[11px]">µg/m²</span>
          </div>
          <div className="text-[11px] text-[#526570] mt-0.5">
            At {summary.peakLat.toFixed(4)}, {summary.peakLng.toFixed(4)}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570]">Time of Peak</div>
          <div className="text-xl font-mono font-bold text-[#182B35] mt-1">{summary.timeOfPeakS.toFixed(1)} s</div>
          <div className="text-[11px] text-[#526570] mt-0.5">
            Travel bearing: {summary.plumeTravelBearingDeg.toFixed(0)}°
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570]">Plume Spread Radius</div>
          <div className="text-xl font-mono font-bold text-[#235E86] mt-1">
            {summary.plumeSpreadRadiusM.toFixed(0)} m
          </div>
          <div className="text-[11px] text-[#526570] mt-0.5">Mass-weighted std dev</div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570]">Exceedance Area</div>
          <div className="text-xl font-mono font-bold text-[#8A610B] mt-1">
            {(summary.exceedanceAreaM2 / 1e4).toFixed(2)} ha
          </div>
          <div className="text-[11px] text-[#526570] mt-0.5">
            {summary.exceedanceFractionPct.toFixed(1)}% of domain
          </div>
        </div>
      </div>

      {/* Sensitive Receptors Table */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#182B35] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#276B58]" /> Sensitive Receptors Inspector
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#D4DDE1] text-[#526570]">
              <tr>
                <th className="py-2">Receptor Name</th>
                <th className="py-2">Category</th>
                <th className="py-2">Coordinates</th>
                <th className="py-2">Current Modelled (µg/m²)</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DDE1]">
              {evaluatedReceptors.length === 0 && <tr><td colSpan={5} className="py-5 text-[#526570]">No receptors loaded. Discover nearby geographic features in the Simulation Lab.</td></tr>}
              {evaluatedReceptors.map((rec) => {
                const conc = rec.currentConc ?? 0;
                const exceeds = conc >= threshold;
                return (
                  <tr key={rec.id} className="hover:bg-[#F0F4F5]/50">
                    <td className="py-2.5 font-medium text-[#182B35]">{rec.name}</td>
                    <td className="py-2.5 uppercase text-[11px] text-[#235E86]">{rec.category}</td>
                    <td className="py-2.5 font-mono text-[11px] text-[#526570]">
                      {rec.lat.toFixed(4)}, {rec.lng.toFixed(4)}
                    </td>
                    <td className="py-2.5 font-mono font-bold text-[#182B35]">{conc.toFixed(2)}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          exceeds
                            ? 'bg-[#B42332]/20 text-[#B42332]'
                            : 'bg-[#276B58]/20 text-[#276B58]'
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
        <div className="p-2.5 bg-[#F0F4F5] border border-[#D4DDE1] rounded text-[11px] text-[#526570] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#8A610B] shrink-0" />
          <span>
            Disclaimer: Modelled receptor concentrations are exploratory mathematical estimates and do not constitute measured human exposure or health-risk predictions.
          </span>
        </div>
      </div>
    </div>
  );
};

