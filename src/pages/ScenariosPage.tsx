// BreezeLab 2.0 – Scenario Library & Side-by-Side Comparison

import React, { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts';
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
  const comparisonData = [...new Set([...state.history.map(p=>p.t), ...(compareTarget?.snapshot??[]).map(p=>p.t)])].sort((a,b)=>a-b).map(t=>({t,active:state.history.find(p=>p.t===t)?.maxConc,saved:compareTarget?.snapshot.find(p=>p.t===t)?.maxConc}));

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
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3">
        <div>
          <h1 className="text-xl font-semibold text-[#17324D]">Guided Demonstration Scenarios (Hypothetical)</h1>
          <p className="text-sm text-[#516984]">
            Pre-configured georeferenced scenarios with documented assumed emission rates for immediate exploration.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {GUIDED_PRESETS.map((p) => (
            <div key={p.id} className="bg-[#F1F7FD] border border-[#C9DAEB] rounded p-3 flex flex-col justify-between gap-2 text-sm">
              <div>
                <div className="font-semibold text-[#17324D]">{p.label}</div>
                <div className="text-[11px] text-[#00658C] mt-0.5">{p.locationName}</div>
                <p className="text-[11px] text-[#516984] mt-1">{p.description}</p>
              </div>
              <button
                onClick={() => handlePreset(p.id)}
                className="w-full py-1.5 bg-[#00ABE4]/20 hover:bg-[#00ABE4]/30 border border-[#00658C]/40 text-[#00658C] rounded font-semibold flex items-center justify-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" /> Launch Preset
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C9DAEB]">
          <div className="font-semibold text-[#17324D] flex items-center gap-1.5">
            <GitCompare className="w-4 h-4 text-[#00658C]" /> Scenario Comparison
          </div>
          <select
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
            aria-label="Select saved scenario to compare"
            className="bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2.5 py-1 text-[#17324D]"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {!compareTarget && <p className="text-[#516984]">Save a simulation in the Geospatial Lab to compare its recorded results here.</p>}
        {compareTarget && <div className="h-64 min-w-0"><ResponsiveContainer width="100%" height="100%"><LineChart data={comparisonData}><XAxis dataKey="t" type="number" domain={['dataMin','dataMax']} tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip/><Legend/><Line dataKey="active" name="Active peak (µg/m²)" stroke="#00658C" connectNulls dot={false}/><Line dataKey="saved" name="Saved peak (µg/m²)" stroke="#A45217" connectNulls dot={false}/></LineChart></ResponsiveContainer></div>}
        {compareTarget && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB] space-y-1">
              <div className="font-bold text-[#00658C]">ACTIVE SIMULATION</div>
              <div className="font-mono">
                Wind: {state.params.wind.speed.toFixed(1)} m/s @ {state.params.wind.directionDeg.toFixed(0)}°
              </div>
              <div className="font-mono">Diffusion D: {state.params.diffusion} m²/s</div>
              <div className="font-mono">Sources: {state.params.sources.length}</div>
              <div className="font-mono">
                Peak: {(state.history[state.history.length - 1]?.maxConc ?? 0).toFixed(2)} µg/m²
              </div>
            </div>
            <div className="p-3 bg-[#F1F7FD] rounded border border-[#C9DAEB] space-y-1">
              <div className="font-bold text-[#00658C]">{compareTarget.name}</div>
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
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#17324D]">Saved Scenarios ({scenarios.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {scenarios.length === 0 && <p className="col-span-full text-[#516984] text-sm p-3">No saved experiments. Run a guided scenario and save it from the Simulation Lab.</p>}
          {scenarios.map((scen) => (
            <div key={scen.id} className="bg-[#F1F7FD] border border-[#C9DAEB] rounded p-3 flex flex-col justify-between gap-3 text-sm">
              <div>
                <div className="font-bold text-[#17324D]">{scen.name}</div>
                <div className="text-[11px] text-[#516984] mt-0.5">
                  {new Date(scen.createdAt).toLocaleString()}
                </div>
                <div className="mt-2 font-mono text-[11px] text-[#516984]">
                  Wind {scen.params.wind.speed.toFixed(1)} m/s · D={scen.params.diffusion} · {scen.params.sources.length} src
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#C9DAEB]">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleRename(scen.id, scen.name)}
                    aria-label={`Rename ${scen.name}`}
                    title="Rename"
                    className="p-1 text-[#516984] hover:text-[#17324D]"
                  >
                    <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => handleDuplicate(scen.id)}
                    aria-label={`Duplicate ${scen.name}`}
                    title="Duplicate"
                    className="p-1 text-[#516984] hover:text-[#17324D]"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => handleDelete(scen.id)}
                    aria-label={`Delete ${scen.name}`}
                    title="Delete"
                    className="p-1 text-[#B42332]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <button
                  onClick={() => handleLoad(scen.id)}
                  className="px-2.5 py-1 bg-[#00ABE4] text-[#102F49] rounded font-semibold flex items-center gap-1"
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

