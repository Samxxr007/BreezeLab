// BreezeLab 2.0 – Vector Calculus Lab
// Computes ∇C, ∇·u, (∇×u)_z, and ∬ C dA directly on the active or synthetic
// velocity/concentration fields, including regional sub-domain integration.

import React, { useState } from 'react';
import { useSimulation } from '../state/simulationStore';
import { computeGradient, getGradientAt } from '../mathematics/gradient';
import { computeDivergence } from '../mathematics/divergence';
import { computeCurl } from '../mathematics/curl';
import { integrateConcentration } from '../mathematics/integration';
import { generateSpatialWindField } from '../simulation/windFields';
import type { WindFieldPreset } from '../simulation/simulationTypes';
import { idx } from '../simulation/grid';
import { Binary, Compass, RotateCcw, Sigma, Crosshair } from 'lucide-react';

export const VectorAnalysisPage: React.FC = () => {
  const { state, updateParams } = useSimulation();
  const [activeTab, setActiveTab] = useState<'gradient' | 'divergence' | 'curl' | 'integration'>('gradient');

  // Regional integration box (col/row bounds)
  const { nx, ny, dx, dy } = state.params.grid;
  const [regionBounds, setRegionBounds] = useState({
    cMin: Math.floor(nx * 0.25),
    cMax: Math.floor(nx * 0.75),
    rMin: Math.floor(ny * 0.25),
    rMax: Math.floor(ny * 0.75),
  });

  const spatialWind = generateSpatialWindField(state.params.grid, state.params.wind);
  const gradientField = computeGradient(state.C, nx, ny, dx, dy);
  const divergenceField = computeDivergence(spatialWind.uxField, spatialWind.uyField, nx, ny, dx, dy);
  const curlField = computeCurl(spatialWind.uxField, spatialWind.uyField, nx, ny, dx, dy);
  const integrationSummary = integrateConcentration(state.C, nx, ny, dx, dy);

  const inspectCol = state.selectedPoint?.col ?? Math.floor(nx / 2);
  const inspectRow = state.selectedPoint?.row ?? Math.floor(ny / 2);
  const ptGrad = getGradientAt(gradientField, inspectCol, inspectRow, nx);

  // Regional sub-domain integral ∬_sub C dA
  let regionalMass = 0;
  let regionalCells = 0;
  for (let r = Math.max(0, regionBounds.rMin); r <= Math.min(ny - 1, regionBounds.rMax); r++) {
    for (let c = Math.max(0, regionBounds.cMin); c <= Math.min(nx - 1, regionBounds.cMax); c++) {
      regionalMass += state.C[idx(c, r, nx)] * dx * dy;
      regionalCells++;
    }
  }

  const handleWindPresetChange = (preset: WindFieldPreset) => {
    updateParams({
      wind: {
        ...state.params.wind,
        preset,
      },
    });
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Header & Synthetic Wind Field Experiment Selector */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7]">Vector Calculus Laboratory (CO1)</h1>
          <p className="text-xs text-[#8292A6]">
            Finite-difference ∇C, ∇·u, (∇×u)_z, and 2-D quadrature ∬ C dA computed directly on the projected metric grid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#8292A6]">Wind Field Mode:</span>
          <select
            value={state.params.wind.preset ?? 'uniform'}
            onChange={(e) => handleWindPresetChange(e.target.value as WindFieldPreset)}
            className="bg-[#182536] border border-[#25364C] rounded px-2.5 py-1.5 text-xs text-[#35C8CF]"
          >
            <option value="uniform">Uniform (Real/Manual Wind)</option>
            <option value="rotational">Synthetic Rotational (∇×u ≠ 0)</option>
            <option value="divergent">Synthetic Divergent (∇·u &gt; 0)</option>
            <option value="convergent">Synthetic Convergent (∇·u &lt; 0)</option>
            <option value="shear">Synthetic Shear Flow</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-[#111C2C] p-1.5 rounded-lg border border-[#25364C]">
        {(
          [
            ['gradient', 'Gradient ∇C', Compass],
            ['divergence', 'Divergence ∇·u', Binary],
            ['curl', 'Curl (∇×u)_z', RotateCcw],
            ['integration', 'Double Integral ∬ C dA', Sigma],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeTab === id
                ? 'bg-[#17B897] text-[#0B1220]'
                : 'text-[#8292A6] hover:text-[#EAF1F7] hover:bg-[#182536]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'gradient' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#EAF1F7]">Concentration Gradient ∇C = (∂C/∂x, ∂C/∂y)</h2>
            <div className="p-3 bg-[#182536] border border-[#25364C] rounded font-mono text-[#35C8CF] text-center">
              ∂C/∂x ≈ [C(i+1,j) − C(i−1,j)] / (2Δx) · ∂C/∂y ≈ [C(i,j+1) − C(i,j−1)] / (2Δy) [µg/m³]
            </div>
            <p className="text-[#8292A6] leading-relaxed">
              Points toward the direction of steepest local increase in pollutant concentration. High-gradient zones mark active plume boundaries and inform monitoring station placement.
            </p>
            <div className="pt-3 border-t border-[#25364C] space-y-2">
              <div className="font-semibold text-[#EAF1F7] flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-[#35C8CF]" /> Selected Cell ({inspectCol}, {inspectRow})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2 bg-[#182536] rounded border border-[#25364C]">
                  <span className="text-[#8292A6] text-[10px] block">∂C/∂x</span>
                  <span className="font-mono font-bold">{ptGrad.gx.toFixed(4)}</span>
                </div>
                <div className="p-2 bg-[#182536] rounded border border-[#25364C]">
                  <span className="text-[#8292A6] text-[10px] block">∂C/∂y</span>
                  <span className="font-mono font-bold">{ptGrad.gy.toFixed(4)}</span>
                </div>
                <div className="p-2 bg-[#182536] rounded border border-[#25364C]">
                  <span className="text-[#8292A6] text-[10px] block">|∇C|</span>
                  <span className="font-mono font-bold text-[#17B897]">{ptGrad.magnitude.toFixed(4)}</span>
                </div>
                <div className="p-2 bg-[#182536] rounded border border-[#25364C]">
                  <span className="text-[#8292A6] text-[10px] block">Heading</span>
                  <span className="font-mono font-bold">{ptGrad.directionDeg.toFixed(1)}°</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#EAF1F7]">Domain Gradient Statistics</h3>
            <div className="flex justify-between py-2 border-b border-[#25364C]">
              <span className="text-[#8292A6]">Max |∇C|</span>
              <span className="font-mono text-[#F2DF54]">
                {Math.max(...Array.from(gradientField.magnitude)).toFixed(4)} µg/m³
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#25364C]">
              <span className="text-[#8292A6]">Metric Spacing</span>
              <span className="font-mono">
                {dx.toFixed(1)} m × {dy.toFixed(1)} m
              </span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'divergence' && (
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#EAF1F7]">Wind Field Divergence ∇ · u = ∂u_x/∂x + ∂u_y/∂y</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Min Divergence</span>
              <span className="font-mono text-base font-bold text-[#35C8CF]">{divergenceField.min.toExponential(3)} s⁻¹</span>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Max Divergence</span>
              <span className="font-mono text-base font-bold text-[#17B897]">{divergenceField.max.toExponential(3)} s⁻¹</span>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Mean Divergence</span>
              <span className="font-mono text-base font-bold text-[#EAF1F7]">{divergenceField.mean.toExponential(3)} s⁻¹</span>
            </div>
          </div>
          <p className="text-[#8292A6] leading-relaxed">
            Positive divergence indicates local expansion/outflow; negative divergence indicates convergence/accumulation; zero indicates incompressible flow (e.g., uniform or pure rotational wind).
          </p>
        </div>
      )}

      {activeTab === 'curl' && (
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#EAF1F7]">Wind Field Curl (Vorticity) (∇ × u)_z = ∂u_y/∂x − ∂u_x/∂y</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Min Curl ω_z</span>
              <span className="font-mono text-base font-bold text-[#35C8CF]">{curlField.min.toExponential(3)} s⁻¹</span>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Max Curl ω_z</span>
              <span className="font-mono text-base font-bold text-[#17B897]">{curlField.max.toExponential(3)} s⁻¹</span>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C]">
              <span className="text-[#8292A6] block text-[10px]">Mean Curl ω_z</span>
              <span className="font-mono text-base font-bold text-[#EAF1F7]">{curlField.mean.toExponential(3)} s⁻¹</span>
            </div>
          </div>
          <p className="text-[#8292A6] leading-relaxed">
            Measures local rotational tendency. Switch to "Synthetic Rotational" or "Synthetic Shear" above to observe nonzero vorticity computed directly from the spatial velocity grid.
          </p>
        </div>
      )}

      {activeTab === 'integration' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#EAF1F7]">Full Domain Double Integral M(t) = ∬_Ω C dA</h2>
            <div className="space-y-2">
              <div className="flex justify-between py-2 border-b border-[#25364C]">
                <span className="text-[#8292A6]">Total Integrated Mass</span>
                <span className="font-mono font-bold text-[#17B897]">{integrationSummary.totalMass.toFixed(1)} µg</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#25364C]">
                <span className="text-[#8292A6]">Domain Average Concentration</span>
                <span className="font-mono">{integrationSummary.averageConcentration.toFixed(3)} µg/m²</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#25364C]">
                <span className="text-[#8292A6]">Domain Area</span>
                <span className="font-mono">{(integrationSummary.domainArea / 1e6).toFixed(2)} km²</span>
              </div>
            </div>
          </div>

          <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#EAF1F7]">Regional Sub-Domain Integration ∬_R C dA</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[#8292A6] block">Col Range: {regionBounds.cMin}–{regionBounds.cMax}</label>
                <input
                  type="range"
                  min="0"
                  max={nx - 1}
                  value={regionBounds.cMin}
                  onChange={(e) => setRegionBounds({ ...regionBounds, cMin: Math.min(Number(e.target.value), regionBounds.cMax) })}
                  className="w-full accent-[#35C8CF]"
                />
                <input
                  type="range"
                  min="0"
                  max={nx - 1}
                  value={regionBounds.cMax}
                  onChange={(e) => setRegionBounds({ ...regionBounds, cMax: Math.max(Number(e.target.value), regionBounds.cMin) })}
                  className="w-full accent-[#35C8CF]"
                />
              </div>
              <div>
                <label className="text-[#8292A6] block">Row Range: {regionBounds.rMin}–{regionBounds.rMax}</label>
                <input
                  type="range"
                  min="0"
                  max={ny - 1}
                  value={regionBounds.rMin}
                  onChange={(e) => setRegionBounds({ ...regionBounds, rMin: Math.min(Number(e.target.value), regionBounds.rMax) })}
                  className="w-full accent-[#17B897]"
                />
                <input
                  type="range"
                  min="0"
                  max={ny - 1}
                  value={regionBounds.rMax}
                  onChange={(e) => setRegionBounds({ ...regionBounds, rMax: Math.max(Number(e.target.value), regionBounds.rMin) })}
                  className="w-full accent-[#17B897]"
                />
              </div>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C] flex justify-between items-center">
              <span className="text-[#8292A6]">Regional Mass ({regionalCells} cells)</span>
              <span className="font-mono text-base font-bold text-[#F2DF54]">{regionalMass.toFixed(1)} µg</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
