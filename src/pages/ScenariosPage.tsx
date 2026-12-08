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
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Guided Presets */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7]">Guided Demonstration Scenarios (Hypothetical)</h1>
          <p className="text-xs text-[#8292A6]">
            Pre-configured georeferenced scenarios with documented assumed emission rates for immediate exploration.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {GUIDED_PRESETS.map((p) => (
            <div key={p.id} className="bg-[#182536] border border-[#25364C] rounded p-3 flex flex-col justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-[#EAF1F7]">{p.label}</div>
                <div className="text-[11px] text-[#35C8CF] mt-0.5">{p.locationName}</div>
                <p className="text-[11px] text-[#8292A6] mt-1">{p.description}</p>
              </div>
              <button
                onClick={() => handlePreset(p.id)}
                className="w-full py-1.5 bg-[#17B897]/20 hover:bg-[#17B897]/30 border border-[#17B897]/40 text-[#17B897] rounded font-semibold flex items-center justify-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" /> Launch Preset
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#25364C]">
          <div className="font-semibold text-[#EAF1F7] flex items-center gap-1.5">
            <GitCompare className="w-4 h-4 text-[#35C8CF]" /> Scenario Comparison
          </div>
          <select
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
            className="bg-[#182536] border border-[#25364C] rounded px-2.5 py-1 text-[#EAF1F7]"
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
            <div className="p-3 bg-[#182536] rounded border border-[#25364C] space-y-1">
              <div className="font-bold text-[#17B897]">ACTIVE SIMULATION</div>
              <div className="font-mono">
                Wind: {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
              </div>
              <div className="font-mono">Diffusion D: {state.params.diffusion} m²/s</div>
              <div className="font-mono">Sources: {state.params.sources.length}</div>
              <div className="font-mono">
                Peak: {(state.history[state.history.length - 1]?.maxConc ?? 0).toFixed(2)} µg/m²
              </div>
            </div>
            <div className="p-3 bg-[#182536] rounded border border-[#25364C] space-y-1">
              <div className="font-bold text-[#35C8CF]">{compareTarget.name}</div>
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
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#EAF1F7]">Saved Scenarios ({scenarios.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {scenarios.map((scen) => (
            <div key={scen.id} className="bg-[#182536] border border-[#25364C] rounded p-3 flex flex-col justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-[#EAF1F7]">{scen.name}</div>
                <div className="text-[10px] text-[#8292A6] mt-0.5">
                  {new Date(scen.createdAt).toLocaleString()}
                </div>
                <div className="mt-2 font-mono text-[11px] text-[#8292A6]">
                  Wind {scen.params.wind.speed.toFixed(1)} m/s · D={scen.params.diffusion} · {scen.params.sources.length} src
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#25364C]">
                <div className="flex gap-2">
                  <button onClick={() => handleRename(scen.id, scen.name)} title="Rename" className="text-[#8292A6] hover:text-[#EAF1F7]">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDuplicate(scen.id)} title="Duplicate" className="text-[#8292A6] hover:text-[#EAF1F7]">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(scen.id)} title="Delete" className="text-[#D93434]">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  onClick={() => handleLoad(scen.id)}
                  className="px-2.5 py-1 bg-[#17B897] text-[#0B1220] rounded font-semibold flex items-center gap-1"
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
