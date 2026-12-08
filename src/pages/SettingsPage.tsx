// BreezeLab 2.0 – Settings & Automated Mathematical Validation Suite

import React, { useState } from 'react';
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
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4">
        <h1 className="text-lg font-bold text-[#EAF1F7]">Computational Settings & Validation</h1>
        <p className="text-xs text-[#8292A6]">
          Configure grid resolution, removal rate λ, boundary conditions, and run the automated numerical validation suite.
        </p>
      </div>

      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-4 text-xs">
        <div className="font-semibold text-[#35C8CF] flex items-center gap-1.5">
          <Sliders className="w-4 h-4" /> Numerical Grid & PDE Parameters
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#8292A6]">Grid Resolution</span>
              <span className="font-mono">{state.params.grid.nx} × {state.params.grid.ny}</span>
            </div>
            <input
              type="range"
              min="30"
              max="100"
              step="10"
              value={state.params.grid.nx}
              onChange={(e) => handleGridResolutionChange(parseInt(e.target.value))}
              className="w-full accent-[#17B897]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#8292A6]">Boundary Condition</span>
            </div>
            <select
              value={state.params.boundaryType ?? 'open'}
              onChange={(e) =>
                updateParams({ boundaryType: e.target.value as 'open' | 'zero-gradient' | 'fixed' | 'no-flux' })
              }
              className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5"
            >
              <option value="open">Open Inflow/Outflow</option>
              <option value="zero-gradient">Zero-Gradient (∂C/∂n = 0)</option>
              <option value="no-flux">Closed No-Flux</option>
              <option value="fixed">Fixed Concentration (C = 0)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#8292A6]">First-Order Removal λ (s⁻¹)</span>
              <span className="font-mono">{(state.params.decayRate ?? 0).toFixed(4)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.02"
              step="0.0005"
              value={state.params.decayRate ?? 0}
              onChange={(e) => updateParams({ decayRate: parseFloat(e.target.value) })}
              className="w-full accent-[#35C8CF]"
            />
          </div>
        </div>
      </div>

      {/* Automated Test Suite */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#25364C]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#17B897]" />
            <div>
              <h2 className="text-sm font-bold text-[#EAF1F7]">Automated Numerical & Geospatial Validation Suite</h2>
              <p className="text-[11px] text-[#8292A6]">Executes all 14 core mathematical, projection, and optimization tests.</p>
            </div>
          </div>
          <button
            onClick={handleRunValidation}
            disabled={isRunningTests}
            className="px-4 py-2 bg-[#17B897] text-[#0B1220] rounded text-xs font-semibold flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunningTests ? 'Running...' : 'Run All Tests'}
          </button>
        </div>

        {testResults && (
          <div className="space-y-2 text-xs">
            <div className="font-mono text-[#17B897] font-semibold">
              {testResults.filter((t) => t.passed).length} / {testResults.length} PASSED
            </div>
            <div className="divide-y divide-[#25364C] border border-[#25364C] rounded overflow-hidden">
              {testResults.map((t) => (
                <div key={t.id} className="p-3 bg-[#182536]/60 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-[#EAF1F7]">
                      {t.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#17B897]" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#D93434]" />
                      )}
                      <span>{t.id}: {t.name}</span>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        t.passed ? 'bg-[#17B897]/20 text-[#17B897]' : 'bg-[#D93434]/20 text-[#D93434]'
                      }`}
                    >
                      {t.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#8292A6]">
                    Expected: {t.expected} · Actual: <span className="text-[#EAF1F7]">{t.actual}</span>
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
