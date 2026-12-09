// BreezeLab 2.0 – Scenario Library & Side-by-Side Comparison

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSimulation } from '../state/simulationStore';
import {
  loadSavedScenarios,
  deleteScenario,
  duplicateScenario,
  renameScenario,
  GUIDED_PRESETS,
} from '../state/persistence';
import type { SavedScenario } from '../simulation/simulationTypes';
import { Play, Copy, Trash2, Edit2, GitCompare } from 'lucide-react';

export const ScenariosPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, loadScenarioById, loadPresetById, resetSimulation } = useSimulation();
  const [scenarios, setScenarios] = useState<SavedScenario[]>(loadSavedScenarios());
  const [compareId, setCompareId] = useState<string>(scenarios[0]?.id ?? '');
  const compareTarget = scenarios.find((s) => s.id === compareId);

  const handleLoad = (id: string) => {
    loadScenarioById(id);
    resetSimulation();
    navigate('/simulation');
  };

  const handlePreset = (id: string) => {
    loadPresetById(id);
    navigate('/simulation');
  };

  const handleRename = (id: string, currentName: string) => {
    const next = window.prompt('Rename scenario:', currentName);
    if (next && next.trim()) {
      setScenarios(renameScenario(id, next));
    }
  };

  const handleDuplicate = (id: string) => setScenarios(duplicateScenario(id));

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this saved scenario?')) {
      setScenarios(deleteScenario(id));
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Guided Presets */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-3">
        <div>
          <h1 className="text-xl font-semibold text-[#182B35]">Guided Demonstration Scenarios (Hypothetical)</h1>
          <p className="text-sm text-[#526570]">
            Pre-configured georeferenced scenarios with documented assumed emission rates for immediate exploration.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {GUIDED_PRESETS.map((p) => (
            <div key={p.id} className="bg-[#F0F4F5] border border-[#D4DDE1] rounded p-3 flex flex-col justify-between gap-2 text-sm">
              <div>
                <div className="font-semibold text-[#182B35]">{p.label}</div>
                <div className="text-[11px] text-[#235E86] mt-0.5">{p.locationName}</div>
                <p className="text-[11px] text-[#526570] mt-1">{p.description}</p>
              </div>
              <button
                onClick={() => handlePreset(p.id)}
                className="w-full py-1.5 bg-[#276B58]/20 hover:bg-[#276B58]/30 border border-[#276B58]/40 text-[#276B58] rounded font-semibold flex items-center justify-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" /> Launch Preset
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4DDE1]">
          <div className="font-semibold text-[#182B35] flex items-center gap-1.5">
            <GitCompare className="w-4 h-4 text-[#235E86]" /> Scenario Comparison
          </div>
          <select
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
            className="bg-[#F0F4F5] border border-[#D4DDE1] rounded px-2.5 py-1 text-[#182B35]"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {compareTarget && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1] space-y-1">
              <div className="font-bold text-[#276B58]">ACTIVE SIMULATION</div>
              <div className="font-mono">
                Wind: {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
              </div>
              <div className="font-mono">Diffusion D: {state.params.diffusion} m²/s</div>
              <div className="font-mono">Sources: {state.params.sources.length}</div>
              <div className="font-mono">
                Peak: {(state.history[state.history.length - 1]?.maxConc ?? 0).toFixed(2)} µg/m²
              </div>
            </div>
            <div className="p-3 bg-[#F0F4F5] rounded border border-[#D4DDE1] space-y-1">
              <div className="font-bold text-[#235E86]">{compareTarget.name}</div>
              <div className="font-mono">
                Wind: {compareTarget.params.wind.speed.toFixed(1)} m/s @ {compareTarget.params.wind.directionDeg.toFixed(0)}°
              </div>
              <div className="font-mono">Diffusion D: {compareTarget.params.diffusion} m²/s</div>
              <div className="font-mono">Sources: {compareTarget.params.sources.length}</div>
              <div className="font-mono">Recorded Peak: {compareTarget.peakConc.toFixed(2)} µg/m²</div>
            </div>
          </div>
        )}
      </div>

      {/* Saved Scenarios Library */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#182B35]">Saved Scenarios ({scenarios.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {scenarios.length === 0 && <p className="col-span-full text-[#526570] text-sm p-3">No saved experiments. Run a guided scenario and save it from the Simulation Lab.</p>}
          {scenarios.map((scen) => (
            <div key={scen.id} className="bg-[#F0F4F5] border border-[#D4DDE1] rounded p-3 flex flex-col justify-between gap-3 text-sm">
              <div>
                <div className="font-bold text-[#182B35]">{scen.name}</div>
                <div className="text-[11px] text-[#526570] mt-0.5">
                  {new Date(scen.createdAt).toLocaleString()}
                </div>
                <div className="mt-2 font-mono text-[11px] text-[#526570]">
                  Wind {scen.params.wind.speed.toFixed(1)} m/s · D={scen.params.diffusion} · {scen.params.sources.length} src
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#D4DDE1]">
                <div className="flex gap-2">
                  <button onClick={() => handleRename(scen.id, scen.name)} title="Rename" className="text-[#526570] hover:text-[#182B35]">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDuplicate(scen.id)} title="Duplicate" className="text-[#526570] hover:text-[#182B35]">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(scen.id)} title="Delete" className="text-[#B42332]">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  onClick={() => handleLoad(scen.id)}
                  className="px-2.5 py-1 bg-[#276B58] text-[#FFFFFF] rounded font-semibold flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" /> Load
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

