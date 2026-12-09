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
    <div className="space-y-4 w-full min-w-0">
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4">
        <h1 className="text-xl font-semibold text-[#182B35]">Computational Settings & Validation</h1>
        <p className="text-sm text-[#526570]">
          Configure grid resolution, removal rate λ, boundary conditions, and run the automated numerical validation suite.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-4 text-sm">
        <div className="font-semibold text-[#235E86] flex items-center gap-1.5">
          <Sliders className="w-4 h-4" /> Numerical Grid & PDE Parameters
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#526570]">Grid Resolution</span>
              <span className="font-mono">{state.params.grid.nx} × {state.params.grid.ny}</span>
            </div>
            <input
              type="range"
              min="30"
              max="100"
              step="10"
              value={state.params.grid.nx}
              onChange={(e) => handleGridResolutionChange(parseInt(e.target.value))}
              className="w-full accent-[#276B58]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#526570]">Boundary Condition</span>
            </div>
            <select
              value={state.params.boundaryType ?? 'open'}
              onChange={(e) =>
                updateParams({ boundaryType: e.target.value as 'open' | 'zero-gradient' | 'fixed' | 'no-flux' })
              }
              className="w-full bg-[#F0F4F5] border border-[#D4DDE1] rounded px-2 py-1.5"
            >
              <option value="open">Open Inflow/Outflow</option>
              <option value="zero-gradient">Zero-Gradient (∂C/∂n = 0)</option>
              <option value="no-flux">Closed No-Flux</option>
              <option value="fixed">Fixed Concentration (C = 0)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#526570]">First-Order Removal λ (s⁻¹)</span>
              <span className="font-mono">{(state.params.decayRate ?? 0).toFixed(4)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.02"
              step="0.0005"
              value={state.params.decayRate ?? 0}
              onChange={(e) => updateParams({ decayRate: parseFloat(e.target.value) })}
              className="w-full accent-[#235E86]"
            />
          </div>
        </div>
      </div>

      {/* Automated Test Suite */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4DDE1]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#276B58]" />
            <div>
              <h2 className="text-sm font-bold text-[#182B35]">Automated Numerical & Geospatial Validation Suite</h2>
              <p className="text-[11px] text-[#526570]">Executes all 14 core mathematical, projection, and optimization tests.</p>
            </div>
          </div>
          <button
            onClick={handleRunValidation}
            disabled={isRunningTests}
            className="px-4 py-2 bg-[#276B58] text-[#FFFFFF] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunningTests ? 'Running...' : 'Run All Tests'}
          </button>
        </div>

        {testResults && (
          <div className="space-y-2 text-sm">
            <div className="font-mono text-[#276B58] font-semibold">
              {testResults.filter((t) => t.passed).length} / {testResults.length} PASSED
            </div>
            <div className="divide-y divide-[#D4DDE1] border border-[#D4DDE1] rounded overflow-hidden">
              {testResults.map((t) => (
                <div key={t.id} className="p-3 bg-[#F0F4F5]/60 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-[#182B35]">
                      {t.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#276B58]" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#B42332]" />
                      )}
                      <span>{t.id}: {t.name}</span>
                    </div>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                        t.passed ? 'bg-[#276B58]/20 text-[#276B58]' : 'bg-[#B42332]/20 text-[#B42332]'
                      }`}
                    >
                      {t.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#526570]">
                    Expected: {t.expected} · Actual: <span className="text-[#182B35]">{t.actual}</span>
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

