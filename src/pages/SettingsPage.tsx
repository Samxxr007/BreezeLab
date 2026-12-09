// BreezeLab 2.0 – Settings & Automated Mathematical Validation Suite

import React, { useState } from 'react';
import { checkStability } from '../simulation/solver';
import { runAllTests, type TestResult } from '../mathematics/numericalValidation';
import { useSimulation } from '../state/simulationStore';
import { Sliders, ShieldCheck, Play, CheckCircle2, XCircle } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { state, updateParams, resetSimulation } = useSimulation();
  const [testResults, setTestResults] = useState<TestResult[] | null>(null);
  const [isRunningTests, setIsRunningTests] = useState(false);

  const handleRunValidation = async () => {
    setIsRunningTests(true);
    try {
      const results = await runAllTests();
      setTestResults(results);
    } finally {
      setIsRunningTests(false);
    }
  };

  const handleGridResolutionChange = (newNx: number) => {
    updateParams({
      grid: {
        ...state.params.grid,
        nx: newNx,
        ny: newNx,
        dx: state.params.grid.width / newNx,
        dy: state.params.grid.height / newNx,
      },
    });
    resetSimulation();
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4">
        <h1 className="text-xl font-semibold text-[#17324D]">Computational Settings & Validation</h1>
        <p className="text-sm text-[#516984]">
          Configure grid resolution, removal rate λ, boundary conditions, and run the automated numerical validation suite.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-4 text-sm">
        <div className="font-semibold text-[#00658C] flex items-center gap-1.5">
          <Sliders className="w-4 h-4" /> Numerical Grid & PDE Parameters
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#516984]">Grid Resolution</span>
              <span className="font-mono">{state.params.grid.nx} × {state.params.grid.ny}</span>
            </div>
            <input
              type="range"
              min="30"
              max="100"
              step="10"
              value={state.params.grid.nx}
              onChange={(e) => handleGridResolutionChange(parseInt(e.target.value))}
              className="w-full accent-[#00658C]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#516984]">Boundary Condition</span>
            </div>
            <select
              value={state.params.boundaryType ?? 'open'}
              onChange={(e) =>
                updateParams({ boundaryType: e.target.value as 'open' | 'zero-gradient' | 'fixed' | 'no-flux' })
              }
              className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5"
            >
              <option value="open">Open Inflow/Outflow</option>
              <option value="zero-gradient">Zero-Gradient (∂C/∂n = 0)</option>
              <option value="no-flux">Closed No-Flux</option>
              <option value="fixed">Fixed Concentration (C = 0)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#516984]">First-Order Removal λ (s⁻¹)</span>
              <span className="font-mono">{(state.params.decayRate ?? 0).toFixed(4)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.02"
              step="0.0005"
              value={state.params.decayRate ?? 0}
              onChange={(e) => updateParams({ decayRate: parseFloat(e.target.value) })}
              className="w-full accent-[#00658C]"
            />
          </div>
        </div>
      </div>

      <section className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3"><h2 className="font-semibold">Current system configuration</h2><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Grid',`${state.params.grid.nx} × ${state.params.grid.ny}`],['Cell size',`${state.params.grid.dx.toFixed(1)} × ${state.params.grid.dy.toFixed(1)} m`],['Time step',`${state.params.dt} s`],['Stability',checkStability(state.params).stable?'Stable':'Auto-substepping']].map(([label,value])=><div key={label} className="p-3 rounded border border-[#C9DAEB] bg-[#F1F7FD]"><p className="text-xs text-[#516984]">{label}</p><p className="font-medium">{value}</p></div>)}</div><p className="text-xs text-[#516984]">Map and external weather or monitoring connections are independent of the local numerical solver.</p></section>
      {/* Automated Test Suite */}
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C9DAEB]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00658C]" />
            <div>
              <h2 className="text-sm font-bold text-[#17324D]">Automated Numerical & Geospatial Validation Suite</h2>
              <p className="text-[11px] text-[#516984]">Executes all 14 core mathematical, projection, and optimization tests.</p>
            </div>
          </div>
          <button
            onClick={handleRunValidation}
            disabled={isRunningTests}
            className="px-4 py-2 bg-[#00ABE4] text-[#102F49] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunningTests ? 'Running...' : 'Run All Tests'}
          </button>
        </div>

        {!testResults && <p className="text-sm text-[#516984]">No validation results in this session. Run the tests to inspect numerical, geographic and optimization checks.</p>}
        {testResults && (
          <div className="space-y-2 text-sm">
            <div className="font-mono text-[#00658C] font-semibold">
              {testResults.filter((t) => t.passed).length} / {testResults.length} PASSED
            </div>
            <div className="divide-y divide-[#C9DAEB] border border-[#C9DAEB] rounded overflow-hidden">
              {testResults.map((t) => (
                <div key={t.id} className="p-3 bg-[#F1F7FD]/60 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-[#17324D]">
                      {t.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#00658C]" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#B42332]" />
                      )}
                      <span>{t.id}: {t.name}</span>
                    </div>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                        t.passed ? 'bg-[#00ABE4]/20 text-[#00658C]' : 'bg-[#B42332]/20 text-[#B42332]'
                      }`}
                    >
                      {t.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#516984]">
                    Expected: {t.expected} · Actual: <span className="text-[#17324D]">{t.actual}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

